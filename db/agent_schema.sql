-- =====================================================================
--  Base « agent » : limiteur, mémoire courte, cas ouverts, journal.
--  Propriétaire : R3 (toute modification passe par une PR relue par R1).
--
--  Convention : chaque fonction appelée par n8n prend UN argument jsonb et
--  renvoie UN jsonb. Le champ "ctx" reçu est renvoyé tel quel, ce qui permet
--  au workflow de garder son contexte après le nœud PostgreSQL.
--  n8n passe l'argument encodé en base64 (aucune concaténation de texte
--  client dans le SQL : pas d'injection possible).
--
--  Rétention (voir agent.purge) :
--    conversation_memory   7 jours   (texte des 8 derniers messages)
--    processed_msg         2 jours   (anti-doublon des webhooks)
--    conversation_state   30 jours d'inactivité
--    cases                90 jours après clôture
--    exec_log             90 jours   (AUCUN texte de conversation)
--    outbox                7 jours
-- =====================================================================

CREATE SCHEMA IF NOT EXISTS agent;
SET search_path = agent, public;

-- ---------- Tables ----------
CREATE TABLE IF NOT EXISTS agent.processed_msg (
    msg_id       text PRIMARY KEY,
    received_at  timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent.rate_limit (
    user_key        text PRIMARY KEY,
    window_start    timestamptz NOT NULL,
    msg_count       integer NOT NULL DEFAULT 0,
    strikes         integer NOT NULL DEFAULT 0,
    last_strike_at  timestamptz,
    blocked_until   timestamptz
);

CREATE TABLE IF NOT EXISTS agent.lookup_failure (
    user_key      text NOT NULL,
    order_ref     text NOT NULL,
    fail_count    integer NOT NULL DEFAULT 0,
    first_fail_at timestamptz NOT NULL DEFAULT now(),
    locked_until  timestamptz,
    PRIMARY KEY (user_key, order_ref)
);

CREATE TABLE IF NOT EXISTS agent.conversation_state (
    user_key           text PRIMARY KEY,
    state              text NOT NULL DEFAULT 'idle'
        CHECK (state IN ('idle','awaiting_ids','awaiting_satisfaction','awaiting_reason','triage','handed_over')),
    pending_order_ref  text,
    pending_email      text,
    last_order_ref     text,
    triage             jsonb,
    last_bot_reply     text,
    ai_disclosed       boolean NOT NULL DEFAULT false,
    updated_at         timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS agent.conversation_memory (
    id          bigserial PRIMARY KEY,
    user_key    text NOT NULL,
    role        text NOT NULL CHECK (role IN ('client','bot')),
    text        text NOT NULL,
    created_at  timestamptz NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS conversation_memory_user_idx ON agent.conversation_memory (user_key, id DESC);

CREATE SEQUENCE IF NOT EXISTS agent.case_seq_e;
CREATE SEQUENCE IF NOT EXISTS agent.case_seq_h;
CREATE SEQUENCE IF NOT EXISTS agent.case_seq_v;

CREATE TABLE IF NOT EXISTS agent.cases (
    case_id              text PRIMARY KEY,
    case_type            char(1) NOT NULL CHECK (case_type IN ('E','H','V')),
    reason               text NOT NULL,
    status               text NOT NULL DEFAULT 'open'
        CHECK (status IN ('open','awaiting_manager_text','sent','closed','info')),
    channel              text NOT NULL,
    reply_to             text,
    user_key             text,
    customer_first_name  text,
    order_ref            text,
    customer_message     text,
    last_bot_reply       text,
    draft                text,
    evidence             jsonb,
    triage               jsonb,
    manager_reply        text,
    reminded_at          timestamptz,
    created_at           timestamptz NOT NULL DEFAULT now(),
    updated_at           timestamptz NOT NULL DEFAULT now(),
    closed_at            timestamptz
);

-- Messages du gérant à remettre au client du chat de test n8n
-- (ce canal ne permet pas d'envoyer un message spontané : on le remet au tour suivant)
CREATE TABLE IF NOT EXISTS agent.outbox (
    id            bigserial PRIMARY KEY,
    user_key      text NOT NULL,
    text          text NOT NULL,
    created_at    timestamptz NOT NULL DEFAULT now(),
    delivered_at  timestamptz
);

CREATE TABLE IF NOT EXISTS agent.exec_log (
    id             bigserial PRIMARY KEY,
    ts             timestamptz NOT NULL DEFAULT now(),
    execution_id   text,
    workflow       text,
    channel        text,
    intent         text,
    outcome        text,
    checks_passed  integer,
    checks_total   integer,
    evidence_fields text[],
    model          text,
    llm_calls      integer,
    tokens_in      integer,
    tokens_out     integer,
    duration_ms    integer
);

-- ---------- Fonctions ----------

-- Début de tour : anti-doublon, limiteur, état, historique, messages en attente
CREATE OR REPLACE FUNCTION agent.begin_turn(p jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_user        text := p->>'user_key';
    v_msg         text := p->>'msg_id';
    v_allow       boolean := coalesce((p->>'allowlisted')::boolean, false);
    v_max         integer := coalesce((p->>'max_per_minute')::integer, 6);
    v_now         timestamptz := coalesce((p->>'now')::timestamptz, now());
    v_inserted    integer;
    rl            agent.rate_limit%ROWTYPE;
    v_blocked     boolean := false;
    v_new_block   boolean := false;
    v_minutes     integer := 0;
    st            agent.conversation_state%ROWTYPE;
    v_history     jsonb;
    v_locked      jsonb;
    v_outbox      jsonb;
BEGIN
    IF v_user IS NULL OR v_msg IS NULL THEN
        RAISE EXCEPTION 'begin_turn: user_key et msg_id obligatoires';
    END IF;

    INSERT INTO agent.processed_msg (msg_id, received_at) VALUES (v_msg, v_now)
    ON CONFLICT (msg_id) DO NOTHING;
    GET DIAGNOSTICS v_inserted = ROW_COUNT;
    IF v_inserted = 0 THEN
        RETURN jsonb_build_object('duplicate', true, 'blocked', false, 'ctx', p->'ctx');
    END IF;

    IF NOT v_allow THEN
        INSERT INTO agent.rate_limit (user_key, window_start, msg_count)
        VALUES (v_user, v_now, 0)
        ON CONFLICT (user_key) DO NOTHING;
        SELECT * INTO rl FROM agent.rate_limit WHERE user_key = v_user FOR UPDATE;

        -- les sanctions s'effacent après 24 h sans incident
        IF rl.last_strike_at IS NOT NULL AND rl.last_strike_at < v_now - interval '24 hours' THEN
            rl.strikes := 0;
        END IF;

        IF rl.blocked_until IS NOT NULL AND rl.blocked_until > v_now THEN
            v_blocked := true;
        ELSE
            IF rl.window_start < v_now - interval '60 seconds' THEN
                rl.window_start := v_now;
                rl.msg_count := 0;
            END IF;
            rl.msg_count := rl.msg_count + 1;
            IF rl.msg_count > v_max THEN
                rl.strikes := rl.strikes + 1;
                rl.last_strike_at := v_now;
                v_minutes := CASE WHEN rl.strikes = 1 THEN 5 WHEN rl.strikes = 2 THEN 30 ELSE 1440 END;
                rl.blocked_until := v_now + make_interval(mins => v_minutes);
                rl.msg_count := 0;
                rl.window_start := v_now;
                v_blocked := true;
                v_new_block := true;
            END IF;
        END IF;

        UPDATE agent.rate_limit
           SET window_start = rl.window_start, msg_count = rl.msg_count, strikes = rl.strikes,
               last_strike_at = rl.last_strike_at, blocked_until = rl.blocked_until
         WHERE user_key = v_user;
    END IF;

    INSERT INTO agent.conversation_state (user_key) VALUES (v_user) ON CONFLICT (user_key) DO NOTHING;
    SELECT * INTO st FROM agent.conversation_state WHERE user_key = v_user;

    SELECT coalesce(jsonb_agg(jsonb_build_object('role', role, 'text', text) ORDER BY id), '[]'::jsonb)
      INTO v_history
      FROM (SELECT id, role, text FROM agent.conversation_memory
             WHERE user_key = v_user ORDER BY id DESC LIMIT 8) h;

    SELECT coalesce(jsonb_agg(order_ref), '[]'::jsonb) INTO v_locked
      FROM agent.lookup_failure WHERE user_key = v_user AND locked_until > v_now;

    WITH taken AS (
        UPDATE agent.outbox SET delivered_at = v_now
         WHERE user_key = v_user AND delivered_at IS NULL
        RETURNING id, text
    )
    SELECT coalesce(jsonb_agg(text ORDER BY id), '[]'::jsonb) INTO v_outbox FROM taken;

    RETURN jsonb_build_object(
        'duplicate', false,
        'blocked', v_blocked,
        'new_block', v_new_block,
        'block_minutes', v_minutes,
        'strikes', coalesce(rl.strikes, 0),
        'state', jsonb_build_object(
            'state', st.state,
            'pending_order_ref', st.pending_order_ref,
            'pending_email', st.pending_email,
            'last_order_ref', st.last_order_ref,
            'triage', st.triage,
            'last_bot_reply', st.last_bot_reply,
            'ai_disclosed', st.ai_disclosed),
        'history', v_history,
        'locked_orders', v_locked,
        'outbox', v_outbox,
        'ctx', p->'ctx');
END $$;

-- Résultat d'une recherche Odoo : compte les échecs, verrouille après N
CREATE OR REPLACE FUNCTION agent.record_lookup(p jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_user   text := p->>'user_key';
    v_ref    text := upper(p->>'order_ref');
    v_found  boolean := coalesce((p->>'found')::boolean, false);
    v_max    integer := coalesce((p->>'max_failures')::integer, 3);
    v_now    timestamptz := coalesce((p->>'now')::timestamptz, now());
    lf       agent.lookup_failure%ROWTYPE;
    v_new_lock boolean := false;
BEGIN
    -- found absent/null (ex. Odoo indisponible) : on ne compte rien
    IF NOT (p ? 'found') OR jsonb_typeof(p->'found') = 'null' THEN
        RETURN jsonb_build_object('locked', false, 'new_lock', false, 'fail_count', null, 'ctx', p->'ctx');
    END IF;
    IF v_found THEN
        DELETE FROM agent.lookup_failure WHERE user_key = v_user AND order_ref = v_ref;
        RETURN jsonb_build_object('locked', false, 'new_lock', false, 'fail_count', 0, 'ctx', p->'ctx');
    END IF;

    INSERT INTO agent.lookup_failure (user_key, order_ref, fail_count, first_fail_at)
    VALUES (v_user, v_ref, 0, v_now)
    ON CONFLICT (user_key, order_ref) DO NOTHING;
    SELECT * INTO lf FROM agent.lookup_failure WHERE user_key = v_user AND order_ref = v_ref FOR UPDATE;

    IF lf.first_fail_at < v_now - interval '24 hours' THEN
        lf.fail_count := 0;
        lf.first_fail_at := v_now;
    END IF;
    lf.fail_count := lf.fail_count + 1;
    IF lf.fail_count >= v_max AND (lf.locked_until IS NULL OR lf.locked_until <= v_now) THEN
        lf.locked_until := v_now + interval '24 hours';
        v_new_lock := true;
    END IF;
    UPDATE agent.lookup_failure
       SET fail_count = lf.fail_count, first_fail_at = lf.first_fail_at, locked_until = lf.locked_until
     WHERE user_key = v_user AND order_ref = v_ref;

    RETURN jsonb_build_object(
        'locked', lf.locked_until IS NOT NULL AND lf.locked_until > v_now,
        'new_lock', v_new_lock,
        'fail_count', lf.fail_count,
        'ctx', p->'ctx');
END $$;

-- Fin de tour : mémoire (8 messages max), état, journal SANS texte
CREATE OR REPLACE FUNCTION agent.end_turn(p jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_user  text := p->>'user_key';
    s       jsonb := coalesce(p->'state', '{}'::jsonb);
    l       jsonb := coalesce(p->'log', '{}'::jsonb);
BEGIN
    IF coalesce(p->>'user_text', '') <> '' THEN
        INSERT INTO agent.conversation_memory (user_key, role, text) VALUES (v_user, 'client', left(p->>'user_text', 2000));
    END IF;
    IF coalesce(p->>'bot_text', '') <> '' THEN
        INSERT INTO agent.conversation_memory (user_key, role, text) VALUES (v_user, 'bot', left(p->>'bot_text', 2000));
    END IF;
    DELETE FROM agent.conversation_memory
     WHERE user_key = v_user
       AND id NOT IN (SELECT id FROM agent.conversation_memory WHERE user_key = v_user ORDER BY id DESC LIMIT 8);

    IF s <> '{}'::jsonb THEN
        INSERT INTO agent.conversation_state AS cs
            (user_key, state, pending_order_ref, pending_email, last_order_ref, triage, last_bot_reply, ai_disclosed, updated_at)
        VALUES (v_user,
                coalesce(s->>'state', 'idle'),
                s->>'pending_order_ref', s->>'pending_email', s->>'last_order_ref',
                s->'triage', s->>'last_bot_reply',
                coalesce((s->>'ai_disclosed')::boolean, false), now())
        ON CONFLICT (user_key) DO UPDATE SET
            state = EXCLUDED.state,
            pending_order_ref = EXCLUDED.pending_order_ref,
            pending_email = EXCLUDED.pending_email,
            last_order_ref = coalesce(EXCLUDED.last_order_ref, cs.last_order_ref),
            triage = EXCLUDED.triage,
            last_bot_reply = coalesce(EXCLUDED.last_bot_reply, cs.last_bot_reply),
            ai_disclosed = cs.ai_disclosed OR EXCLUDED.ai_disclosed,
            updated_at = now();
    END IF;

    INSERT INTO agent.exec_log (execution_id, workflow, channel, intent, outcome, checks_passed, checks_total,
                                evidence_fields, model, llm_calls, tokens_in, tokens_out, duration_ms)
    VALUES (l->>'execution_id', coalesce(l->>'workflow', 'main'), l->>'channel', l->>'intent', l->>'outcome',
            (l->>'checks_passed')::integer, (l->>'checks_total')::integer,
            CASE WHEN jsonb_typeof(l->'evidence_fields') = 'array'
                 THEN ARRAY(SELECT jsonb_array_elements_text(l->'evidence_fields')) END,
            l->>'model', (l->>'llm_calls')::integer, (l->>'tokens_in')::integer, (l->>'tokens_out')::integer,
            (l->>'duration_ms')::integer);

    RETURN jsonb_build_object('ok', true, 'ctx', p->'ctx');
END $$;

-- Création d'un cas pour le gérant : E = client mécontent, H = transfert humain,
-- V = réponse à valider (mode AUTO_SEND=false)
CREATE OR REPLACE FUNCTION agent.create_case(p jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_type  text := upper(coalesce(p->>'case_type', 'H'));
    v_id    text;
    v_status text := coalesce(p->>'status', 'open');
BEGIN
    v_id := v_type || CASE v_type
        WHEN 'E' THEN nextval('agent.case_seq_e')
        WHEN 'V' THEN nextval('agent.case_seq_v')
        ELSE nextval('agent.case_seq_h') END;
    INSERT INTO agent.cases (case_id, case_type, reason, status, channel, reply_to, user_key, customer_first_name,
                             order_ref, customer_message, last_bot_reply, draft, evidence, triage)
    VALUES (v_id, v_type, coalesce(p->>'reason', 'doubt'), v_status, p->>'channel', p->>'reply_to', p->>'user_key',
            p->>'customer_first_name', p->>'order_ref', left(p->>'customer_message', 2000),
            left(p->>'last_bot_reply', 2000), left(p->>'draft', 2000), p->'evidence', p->'triage');
    RETURN jsonb_build_object('case_id', v_id, 'ctx', p->'ctx');
END $$;

CREATE OR REPLACE FUNCTION agent.get_case(p jsonb) RETURNS jsonb
LANGUAGE sql AS $$
    SELECT jsonb_build_object(
        'case', (SELECT to_jsonb(c) FROM agent.cases c WHERE c.case_id = upper(p->>'case_id')),
        'ctx', p->'ctx');
$$;

CREATE OR REPLACE FUNCTION agent.update_case(p jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
BEGIN
    UPDATE agent.cases
       SET status = coalesce(p->>'status', status),
           manager_reply = coalesce(p->>'manager_reply', manager_reply),
           updated_at = now(),
           closed_at = CASE WHEN p->>'status' IN ('sent', 'closed') THEN now() ELSE closed_at END
     WHERE case_id = upper(p->>'case_id');
    -- une fois le cas traité, la conversation du client repart de zéro
    IF p->>'status' IN ('sent', 'closed') THEN
        UPDATE agent.conversation_state SET state = 'idle', updated_at = now()
         WHERE user_key = (SELECT user_key FROM agent.cases WHERE case_id = upper(p->>'case_id'));
    END IF;
    IF p ? 'outbox_text' AND coalesce(p->>'outbox_text', '') <> '' THEN
        INSERT INTO agent.outbox (user_key, text)
        SELECT user_key, p->>'outbox_text' FROM agent.cases WHERE case_id = upper(p->>'case_id');
    END IF;
    IF p ? 'log' THEN
        INSERT INTO agent.exec_log (execution_id, workflow, channel, intent, outcome)
        VALUES (p->'log'->>'execution_id', 'manager', p->'log'->>'channel', p->'log'->>'intent', p->'log'->>'outcome');
    END IF;
    RETURN jsonb_build_object('ok', FOUND, 'ctx', p->'ctx');
END $$;

-- Cas ouverts depuis plus de N minutes et jamais relancés (rappel au gérant)
CREATE OR REPLACE FUNCTION agent.due_reminders(p jsonb DEFAULT '{}'::jsonb) RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE
    v_minutes integer := coalesce((p->>'after_minutes')::integer, 120);
    v_rows jsonb;
BEGIN
    WITH due AS (
        UPDATE agent.cases SET reminded_at = now()
         WHERE status IN ('open', 'awaiting_manager_text')
           AND reminded_at IS NULL
           AND created_at < now() - make_interval(mins => v_minutes)
        RETURNING case_id, case_type, reason, order_ref, created_at
    )
    SELECT coalesce(jsonb_agg(to_jsonb(due) ORDER BY created_at), '[]'::jsonb) INTO v_rows FROM due;
    RETURN jsonb_build_object('due', v_rows);
END $$;

-- Purge selon la politique de rétention (appelée chaque heure par wf_housekeeping)
CREATE OR REPLACE FUNCTION agent.purge() RETURNS jsonb
LANGUAGE plpgsql AS $$
DECLARE r jsonb := '{}'::jsonb; n integer;
BEGIN
    DELETE FROM agent.conversation_memory WHERE created_at < now() - interval '7 days';
    GET DIAGNOSTICS n = ROW_COUNT; r := r || jsonb_build_object('conversation_memory', n);
    DELETE FROM agent.processed_msg WHERE received_at < now() - interval '2 days';
    GET DIAGNOSTICS n = ROW_COUNT; r := r || jsonb_build_object('processed_msg', n);
    DELETE FROM agent.conversation_state WHERE updated_at < now() - interval '30 days';
    GET DIAGNOSTICS n = ROW_COUNT; r := r || jsonb_build_object('conversation_state', n);
    DELETE FROM agent.cases WHERE closed_at < now() - interval '90 days'
                               OR (status = 'info' AND created_at < now() - interval '90 days');
    GET DIAGNOSTICS n = ROW_COUNT; r := r || jsonb_build_object('cases', n);
    DELETE FROM agent.exec_log WHERE ts < now() - interval '90 days';
    GET DIAGNOSTICS n = ROW_COUNT; r := r || jsonb_build_object('exec_log', n);
    DELETE FROM agent.outbox WHERE created_at < now() - interval '7 days';
    GET DIAGNOSTICS n = ROW_COUNT; r := r || jsonb_build_object('outbox', n);
    DELETE FROM agent.lookup_failure WHERE coalesce(locked_until, first_fail_at) < now() - interval '2 days';
    DELETE FROM agent.rate_limit WHERE coalesce(blocked_until, window_start) < now() - interval '2 days';
    RETURN r;
END $$;

-- Vue d'aide pour le Time-Saved Report et l'AI Disclosure (aucun texte client)
CREATE OR REPLACE VIEW agent.daily_stats AS
SELECT date_trunc('day', ts) AS day, channel, intent, outcome, count(*) AS n,
       sum(llm_calls) AS llm_calls, sum(tokens_in) AS tokens_in, sum(tokens_out) AS tokens_out,
       round(avg(duration_ms)) AS avg_duration_ms
  FROM agent.exec_log
 GROUP BY 1, 2, 3, 4;
