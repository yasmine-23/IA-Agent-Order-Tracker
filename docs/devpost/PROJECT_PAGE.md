# Bullman Support Agent: "Where is my order?" answered in seconds, never with an invented date

## Inspiration

Bullman Equipment's CEO spends about **20 hours a week** on customer support, and customers wait **hours** for a reply. One of the most frequent questions is "Where is my order?", which forces him to search Odoo every time. His first rule: **accuracy. Never send an invented date.**

## What it does

A WhatsApp assistant (with Telegram and a web chat as fallback channels) that:

1. **Reads the customer's real order in Odoo**, but only when the customer gives **both** the order number and the e-mail used for the order;
2. drafts the answer with an open-weight model (**gpt-oss-120b on Groq's free tier**) from that single Odoo row;
3. **verifies every fact by code before sending**: dates, tracking numbers, carrier, status, delay cause, location, amount. One untraceable fact blocks the answer, and the customer gets a fixed "an advisor is checking" message instead;
4. shows its **evidence** (fact → Odoo field → value, e.g. "13 of 13 OK");
5. **hands everything sensitive to the human**: refunds, returns, disputes, damaged items, quotes, cancelled orders, maintenance and manipulation attempts go to the CEO's Telegram, without calling any AI;
6. for an **unhappy customer**, writes a labelled **AI draft**. The CEO **accepts it, rewrites it or refuses it** from Telegram. If he refuses, **nothing is sent**.

**Task in one sentence**: an AI agent that answers Bullman Equipment's customer-service questions on WhatsApp from their Odoo order, verifies every fact by code before sending, and lets a human decide everything sensitive.

## How we built it

- **Odoo Community 20** (Docker) with a small module adding the tracking fields Odoo lacks (delay, delay cause from a closed list, last location, pickup point, delivery confirmation). It exposes **one read-only, two-factor lookup method** through Odoo's JSON-2 API, with a read-only API key and a portal technical user that cannot list orders or customers.
- **n8n Community** orchestrates three workflows: customer messages, manager decisions, purge and reminders. All logic lives in versioned JavaScript files, unit-tested outside n8n, and is assembled into importable workflows by a generator script.
- **Code-first guardrails**: rate limiter (5 min → 30 min → 24 h), regex extraction, FR/EN keyword intent routing, lock after 3 failed lookups, signed WhatsApp webhooks, hashed customer identifiers, logs without any message text.
- **The model has no tools** and never sends anything. Code does the lookup, the verification and the sending.
- **Degraded modes**: fallback model on quota errors; a no-model mode with verified templates; a validation mode where the CEO approves every answer.

## Human checkpoint

The CEO intervenes **before any external action that needs judgment**: every sensitive request, every unhappy customer, every blocked answer, and (in validation mode) every answer. He can **accept, rewrite or refuse**. A refusal sends nothing and keeps the case open. The only node that can send a draft is reachable **only** through his decision. Details in [Human Judgment](HUMAN_JUDGMENT.md).

## Results

- Response time for verified order-status answers: **from hours to seconds**.
- Estimated time saved: **1 to 4.5 hours per week** for the CEO. The method and measurements are in the [Time-Saved Report](TIME_SAVED_REPORT.md); we do not claim the full 20 h.
- **0 invented facts sent** in our tests: the verifier blocks invented dates and tracking numbers, wrong statuses, past estimated dates, invented delay causes and refund promises.
- 124 unit tests, SQL tests, 7 Odoo tests and 20 end-to-end scenarios replaying the exported workflows.

## Challenges

- Odoo 20 changed its access-rights format and deprecated the RPC endpoints used by n8n's Odoo node, so we use the JSON-2 API.
- Groq's free tier dropped to 100 requests per day per model during the hackathon, so we call the model at most once per message and route everything else by code.
- WhatsApp's test number allows only 5 recipients, so the jury uses the public web chat or the Telegram bot.

## Free and reproducible

Everything runs on free tools with **fictitious data** (customers `@example.com`). See the README and the [Reproducible Example](REPRODUCIBLE_EXAMPLE.md). No paid AI, no paid API plan. AI coding assistance is declared in the [AI Disclosure](AI_DISCLOSURE.md).

## What's next

A carrier tracking integration to fill delays and positions automatically, approved WhatsApp templates for messages outside the 24 h window, and reminders escalating to a second manager.

---
*Documentation détaillée en français : README.md, TEAM.md, docs/.*
