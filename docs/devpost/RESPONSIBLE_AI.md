# Responsible AI

*Owner: R5, with R3 (data retention) and R4 (model limits). Replace bracketed figures with measured values.*

## Data used

- **All data is fictitious.** 10 orders and 10 customers are created by `scripts/seed_odoo.py`, with `@example.com` e-mails and tracking links on `tracking.example.com`. No access to Bullman Equipment's real Odoo, WhatsApp or Telegram was used.
- **Data minimisation, enforced by code.** A single Odoo method (`bullman_order_lookup`) returns a fixed contract. It never returns e-mails, phone numbers, addresses or unit prices. The Odoo technical user is a *portal* user with no direct read access, and its API key is **read-only** (`ro_` key, read-only database cursor).
- The model never receives the customer's e-mail or phone number. Customer identifiers are stored **hashed** (salted SHA-256) in the agent database.

## Privacy (GDPR-oriented)

| Item | Choice |
|---|---|
| Legal basis (real deployment) | Performance of the sales contract and legitimate interest (customer support). The customer is told **in the first message** that they are talking to an AI assistant. |
| Hosting | Odoo, n8n and PostgreSQL are self-hosted (Docker). In production: an EU server. |
| Sub-processors | **Groq** (USA): inference, with Zero Data Retention enabled in Data Controls; Groq states it does not train on API data. **Meta** or **360dialog** (WhatsApp) and **Telegram**: message transport. **ngrok**: tunnel. A real deployment needs data processing agreements and an EU–US transfer mechanism (DPF or SCCs). |
| Retention | Conversation memory: 8 messages, **7 days**. Execution log **without any message text**: 90 days. Cases: 90 days after closure. n8n executions (which contain message text): 7 days. Hourly automatic purge (`agent.purge()`). |
| Rights | Access and erasure: delete the `user_key` rows (procedure in `db/agent_schema.sql`). Odoo remains the system of record. |
| Security | Secrets only in n8n encrypted credentials and `.env` (git-ignored). gitleaks plus a custom scan in CI. WhatsApp webhook authenticated: HMAC-SHA256 signature with Meta, or a long random secret in the webhook URL compared in constant time with the 360dialog sandbox. Odoo is never exposed to the Internet. Manager bot restricted to one chat and one user. |

## Known limitations

- **Free-tier quota**: 100 requests per day per model on Groq since 14 Dec 2026. Beyond that, the fallback model is used, then a fixed message is sent and a case is created. The no-model mode with verified templates is the safe degraded mode.
- **WhatsApp sandbox**: Meta restricted our test account until business verification (error 131031), so the demo uses the 360dialog WhatsApp sandbox. It works with **a single phone number** (the one that requested the key) and allows at most 25 outgoing messages; interactive buttons are replaced by a text "Oui / Non" reply. The jury tests through the public test chat or the Telegram bot. A production number needs a verified Meta Business account.
- **Keyword classification** misses unusual phrasing. Precision is favoured: ambiguous messages go to a human. Measured on 60 real-style phrases (FR/EN, typos, SMS style) before tuning: 20 misrouted (33 %). 16 (27 %) were asked to rephrase or sent to a human, which is the safe direction; 4 (6.7 %) would have been answered automatically when they should not have been (damaged item, missing item, return, cancellation). After adding keywords, all 60 phrases pass (`tests/js/guard.test.js`). Because the keywords were tuned on these phrases, the final rate must be measured on a new held-out set of phrases.
- **The verifier is strict**: a correct but unusual sentence (for example a relative date such as "tomorrow") is blocked and goes to a human. This is a deliberate trade-off: some automation is given up so that nothing wrong is sent.
- **Odoo knows only what is entered.** Delays, causes, last location and delivery confirmation are custom fields filled manually (or by a future carrier integration). If they are stale, the agent repeats stale but *traceable* facts, with Odoo as the reference.
- Text only. Voice notes and photos are refused with a fixed message.
- French replies. English requests are understood by the keyword classifier, but the fixed messages are in French.

## Bias and failure cases

- **Language and style bias**: customers who write informally, with typos or in another language are more often routed to a human (slower answer). This is mitigated by enriching the test phrase set with the Marketing team (`tests/js/guard.test.js`).
- **Over-escalation** of angry but legitimate status questions: they reach the manager instead of an instant answer. This is acceptable given the CEO's accuracy priority.
- **Failure modes covered by tests**: invented date or tracking number, wrong status, past estimated date, invented delay cause, invented location, phone or e-mail in the answer, refund promise, prompt injection, quota exhaustion, wrong customer e-mail, brute-forcing order numbers (lock after 3 failures), webhook replay, forged webhook, unknown Telegram user writing to the manager bot.
- **Residual risk**: a fact that is true in Odoo but wrong in reality (data entry error). Mitigation: the evidence shows the Odoo field, and the manager can correct Odoo.
