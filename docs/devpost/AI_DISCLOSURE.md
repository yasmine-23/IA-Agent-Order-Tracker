# AI Disclosure Statement

*Owner: R4 (models and token figures) + R5 (development tools). Update the bracketed values with your measured numbers before submission.*

## 1. AI used to RUN the agent

| Model / tool | Provider | Role in the agent | Offer used | License | Calls per execution |
|---|---|---|---|---|---|
| `openai/gpt-oss-120b` | Groq Cloud (API) | Writes the customer-facing order-status answer, **only** from the Odoo row already read by code. Temperature 0, JSON output, **no tools**. | **Free tier** (no credit card). Limits checked on 16 Dec 2026: 10 req/min, **100 req/day per model**, 8K tokens/min, 200K tokens/day | Apache 2.0 (open-weight) | 1 per order-status message |
| `openai/gpt-oss-20b` | Groq Cloud (API) | Fallback model, used only if the primary returns 429, 5xx or empty output | Free tier (separate per-model quota) | Apache 2.0 (open-weight) | 0, or 1 on fallback |
| `openai/gpt-oss-120b` | Groq Cloud (API) | Writes a **draft** reply for an unhappy customer. The draft is labelled "AI DRAFT" and is never sent without the manager's decision. Temperature 0.3. | Free tier | Apache 2.0 | 1 per escalation |
| Deterministic code (no AI) | n8n Code nodes (JavaScript) | Rate limiting, regex extraction, keyword intent classification, Odoo lookup, **fact verifier**, templates (no-model mode), sending | — | MIT (this repo) | — |

**Never sent to the model**: customer e-mail, phone number, address, unit prices, other customers' data. The model receives the customer's message, at most 6 short history lines and the order contract (see `contracts/order_lookup.schema.json`).

**Never handled by the model**: refunds, returns, disputes, damaged or missing items, quotes, cancelled orders, maintenance diagnosis, prompt-injection attempts. These go to a human, and no model is called.

### Estimated tokens per execution

Estimated from the real prompt sizes in this repo. The system prompt is about 2,300 characters and the order payload 1,300 to 1,700 characters. Ratio used: about 3 characters per token for French JSON. **Replace with your measured averages** from `agent.exec_log` (query in `docs/TEST_LOG.md`).

| Scenario | LLM calls | Input tokens | Output tokens | Total |
|---|---|---|---|---|
| Order status (found, verified) | 1 | ~1,200–1,500 | ~200–500 (incl. low-effort reasoning) | **~1.5–2K** |
| Order status with fallback (429 on primary) | 2 | ~2,500–3,000 | ~200–500 | ~3–3.5K |
| Unhappy customer (extra draft for the manager) | +1 | ~500–600 | ~150–300 | +~0.7–0.9K |
| Not found / missing ID / sensitive / injection / voice | **0** | 0 | 0 | 0 |
| No-model mode (`USE_MODEL=false`) | **0** | 0 | 0 | 0 |

Measured on 18 Dec 2026: average 1,014 input and 267 output tokens per answered order-status message (1 LLM call each, 1,180 to 1,391 tokens in total), over 11 executions in n8n with the real Groq API. The unhappy-customer draft used 383 input and 87 output tokens. Method: the 20 simulated requests of the Time-Saved Report, then the query in `docs/TEST_LOG.md`.

**Capacity on the free tier**: about 100 AI answers per day on the primary model, plus about 100 more on the fallback. The no-model mode keeps the agent working at zero cost when both quotas are exhausted.

## 2. Free infrastructure (no AI)

| Tool | Role | Offer | License |
|---|---|---|---|
| Odoo Community 20.0 (Docker) | ERP, source of truth (fictitious data) | self-hosted, free | LGPL-3 |
| n8n Community 2.50 (Docker) | Orchestration | self-hosted, free | Sustainable Use License (source-available) |
| PostgreSQL 17 | Odoo, n8n and agent databases | free | PostgreSQL License |
| WhatsApp Cloud API (Meta) or 360dialog | Customer channel (provider set by `WHATSAPP_PROVIDER`) | Meta **test phone number** (free, 5 allowed recipients) or 360dialog **test sandbox** | Meta / 360dialog terms |
| Telegram Bot API | Manager channel and fallback customer channel | free | Telegram terms |
| ngrok | HTTPS tunnel for webhooks | free plan (fixed dev domain, 1 GB/month) | ngrok terms |

**No paid credits, paid API plans or premium subscriptions are used to run the agent.**

## 3. AI used to DESIGN and BUILD the project (declared as required)

| Tool | Used for | Plan |
|---|---|---|
| Claude (Anthropic), model Claude Opus 5.5, in the Claude app | Architecture design, code generation (n8n Code nodes, Odoo module, SQL, tests, workflow generator), documentation drafts. All code was reviewed, tested and run by the team. | [state the plan used by the team member, e.g. Free / Pro] |
| [any other tool: Copilot, ChatGPT, Cursor…] | [what for] | [plan] |

Every AI-generated artifact is versioned in Git and covered by tests. The team can explain and modify every file (see `TEAM.md` for ownership).
