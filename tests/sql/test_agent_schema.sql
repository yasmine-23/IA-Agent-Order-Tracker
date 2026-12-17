-- Propriétaire : R3. Lancer : make test-sql  (base jetable agent_test)
-- Chaque ASSERT qui échoue arrête le script avec un message explicite.
\set ON_ERROR_STOP on
SET client_min_messages = notice;

DO $$
DECLARE r jsonb; i int; t0 timestamptz := '2026-12-16 10:00:00+01';
BEGIN
  -- 1. anti-doublon
  r := agent.begin_turn(jsonb_build_object('user_key','u1','msg_id','m1','now',t0,'ctx',jsonb_build_object('a',1)));
  ASSERT (r->>'duplicate')::boolean = false, 'premier message non doublon';
  ASSERT r->'ctx'->>'a' = '1', 'ctx renvoyé tel quel';
  ASSERT r->'state'->>'state' = 'idle', 'état initial idle';
  r := agent.begin_turn(jsonb_build_object('user_key','u1','msg_id','m1','now',t0));
  ASSERT (r->>'duplicate')::boolean = true, 'webhook rejoué = doublon';

  -- 2. limiteur : 6 messages OK, le 7e bloque 5 min
  FOR i IN 2..6 LOOP
    r := agent.begin_turn(jsonb_build_object('user_key','u1','msg_id','m'||i,'now',t0 + (i||' seconds')::interval));
    ASSERT (r->>'blocked')::boolean = false, 'message '||i||' accepté';
  END LOOP;
  r := agent.begin_turn(jsonb_build_object('user_key','u1','msg_id','m7','now',t0 + interval '7 seconds'));
  ASSERT (r->>'blocked')::boolean AND (r->>'new_block')::boolean AND (r->>'block_minutes')::int = 5, '7e message : blocage 5 min';
  r := agent.begin_turn(jsonb_build_object('user_key','u1','msg_id','m8','now',t0 + interval '2 minutes'));
  ASSERT (r->>'blocked')::boolean AND NOT (r->>'new_block')::boolean, 'toujours bloqué, pas de nouvelle alerte';
  -- après 6 min : débloqué ; nouvelle rafale => 30 min
  FOR i IN 1..7 LOOP
    r := agent.begin_turn(jsonb_build_object('user_key','u1','msg_id','n'||i,'now',t0 + interval '6 minutes' + (i||' seconds')::interval));
  END LOOP;
  ASSERT (r->>'block_minutes')::int = 30, '2e sanction : 30 min';
  FOR i IN 1..7 LOOP
    r := agent.begin_turn(jsonb_build_object('user_key','u1','msg_id','o'||i,'now',t0 + interval '40 minutes' + (i||' seconds')::interval));
  END LOOP;
  ASSERT (r->>'block_minutes')::int = 1440, '3e sanction : 24 h';

  -- 3. liste blanche : jamais bloqué
  FOR i IN 1..20 LOOP
    r := agent.begin_turn(jsonb_build_object('user_key','dev','msg_id','d'||i,'allowlisted',true,'now',t0));
  END LOOP;
  ASSERT (r->>'blocked')::boolean = false, 'liste blanche jamais bloquée';

  -- 4. échecs de recherche : verrou au 3e échec, levé si trouvé
  r := agent.record_lookup('{"user_key":"u2","order_ref":"s00001","found":false}');
  ASSERT (r->>'fail_count')::int = 1 AND NOT (r->>'locked')::boolean, '1er échec';
  r := agent.record_lookup('{"user_key":"u2","order_ref":"S00001","found":false}');
  r := agent.record_lookup('{"user_key":"u2","order_ref":"S00001","found":false}');
  ASSERT (r->>'locked')::boolean AND (r->>'new_lock')::boolean, '3e échec : verrou';
  r := agent.begin_turn(jsonb_build_object('user_key','u2','msg_id','x1'));
  ASSERT r->'locked_orders' ? 'S00001', 'commande verrouillée signalée au tour suivant';

  -- 5. mémoire limitée à 8 messages + état + journal sans texte
  FOR i IN 1..6 LOOP
    PERFORM agent.end_turn(jsonb_build_object('user_key','u3','user_text','question '||i,'bot_text','réponse '||i,
      'state', jsonb_build_object('state','awaiting_satisfaction','last_order_ref','S00001','ai_disclosed',true),
      'log', jsonb_build_object('execution_id','e'||i,'channel','n8n_chat','intent','wismo','outcome','answered',
                                'checks_passed',6,'checks_total',6,'evidence_fields',jsonb_build_array('order_ref','shipments[0].eta'))));
  END LOOP;
  ASSERT (SELECT count(*) FROM agent.conversation_memory WHERE user_key='u3') = 8, 'mémoire = 8 messages';
  r := agent.begin_turn(jsonb_build_object('user_key','u3','msg_id','y1'));
  ASSERT jsonb_array_length(r->'history') = 8 AND r->'history'->7->>'text' = 'réponse 6', 'historique chronologique';
  ASSERT r->'state'->>'state' = 'awaiting_satisfaction' AND (r->'state'->>'ai_disclosed')::boolean, 'état conservé';
  ASSERT (SELECT evidence_fields FROM agent.exec_log WHERE execution_id='e1') = ARRAY['order_ref','shipments[0].eta'], 'champs de preuve journalisés';

  -- 6. cas : numérotation, lecture, mise à jour, outbox pour le chat
  r := agent.create_case('{"case_type":"E","reason":"unhappy","channel":"n8n_chat","reply_to":"sess1","user_key":"u3","draft":"Brouillon"}');
  ASSERT r->>'case_id' = 'E1', 'premier cas E1';
  r := agent.create_case('{"case_type":"H","reason":"refund","channel":"whatsapp","reply_to":"33600000000","user_key":"u4"}');
  ASSERT r->>'case_id' = 'H1', 'premier cas H1';
  r := agent.get_case('{"case_id":"e1"}');
  ASSERT r->'case'->>'draft' = 'Brouillon', 'lecture du cas (insensible à la casse)';
  r := agent.get_case('{"case_id":"E99"}');
  ASSERT r->'case' = 'null'::jsonb, 'cas inconnu = null';
  r := agent.update_case('{"case_id":"E1","status":"sent","manager_reply":"Merci","outbox_text":"Message du responsable : Merci"}');
  ASSERT (r->>'ok')::boolean, 'mise à jour du cas';
  ASSERT (SELECT state FROM agent.conversation_state WHERE user_key='u3') = 'idle', 'cas traité : conversation remise à idle';
  r := agent.begin_turn(jsonb_build_object('user_key','u3','msg_id','y2'));
  ASSERT r->'outbox'->>0 = 'Message du responsable : Merci', 'message du gérant remis au tour suivant';
  r := agent.begin_turn(jsonb_build_object('user_key','u3','msg_id','y3'));
  ASSERT jsonb_array_length(r->'outbox') = 0, 'outbox remise une seule fois';

  -- 7. rappels et purge
  UPDATE agent.cases SET created_at = now() - interval '3 hours' WHERE case_id = 'H1';
  r := agent.due_reminders('{"after_minutes":120}');
  ASSERT jsonb_array_length(r->'due') = 1 AND r->'due'->0->>'case_id' = 'H1', 'rappel du cas H1';
  r := agent.due_reminders('{"after_minutes":120}');
  ASSERT jsonb_array_length(r->'due') = 0, 'un seul rappel par cas';
  UPDATE agent.conversation_memory SET created_at = now() - interval '8 days' WHERE user_key = 'u3';
  r := agent.purge();
  ASSERT (r->>'conversation_memory')::int = 8, 'purge mémoire > 7 jours';

  RAISE NOTICE 'OK : tous les tests SQL passent';
END $$;
