# Human Judgment

*Owner: R5.*

**Principle: the agent prepares, the human decides.** The manager is the CEO of Bullman Equipment. He works from a private Telegram bot. Only his `chat_id` **and** his Telegram user ID are accepted. Any other sender is silently ignored.

## What the agent does alone, and why it is safe

The agent answers **read-only factual questions** about a customer's own order: status, carrier, tracking number, delay, items.

- The customer must give **both** the order number and the e-mail used for the order (two-factor lookup). A wrong pair gets the same neutral answer as an unknown order.
- The model receives only the Odoo row and has **no tools**: it cannot search, act or send.
- **Code extracts every fact** from the drafted answer and checks it against the Odoo row: dates, times, order and tracking numbers, links, amounts, carriers, states, delay causes, locations. **A single untraceable fact blocks the answer.** The customer then gets a fixed "an advisor is checking" message, and the manager gets a case showing the blocked text and the failed checks.
- Each answer carries its evidence: *fact → Odoo field → value*, for example "13 of 13 OK".

## What the human decides, and when

| Situation | When the human steps in | What he can do | If he refuses or does nothing |
|---|---|---|---|
| **Unhappy customer** (says "No" to "Are you satisfied?" and gives a reason, or uses angry words) | Right after the customer's reason. The customer gets a fixed apology and the manager gets case `#E…` with the conversation, the bot's last answer and an **AI DRAFT** | ✅ send the draft as is · ✏️ reply with **his own text** (the draft is discarded) · ❌ refuse | **Refuse: nothing is sent.** The bot asks for his own reply and the case stays open. **Silence: nothing is sent**, and one reminder comes after 2 h |
| **Refund, return, dispute, damaged or missing item, quote, cancelled order** | Immediately. No model is called and the customer gets a fixed message | Replies with his own text, or closes the case | Nothing is ever sent automatically |
| **Maintenance** | After fixed triage questions (product, order, description; photos refused) | Diagnoses and answers. **The AI never diagnoses or promises an intervention** | Nothing is sent |
| **Prompt-injection, unclear request, blocked AI answer, model unavailable** | Immediately | Replies or closes | Nothing is sent |
| **Validation mode** (`AUTO_SEND=false`, e.g. during the first weeks) | Before **every** AI answer | ✅ / ✏️ / ❌ on the verified answer | Nothing is sent |

**Structural guarantee**: the node that sends a draft to a customer exists **only** in the workflow "2. Manager decisions", after the manager's decision node. No other path in the system can reach it. A second click on an already-handled case sends nothing.

## Why this split

The CEO's first priority is **accuracy, never an invented date**. Order status is a factual lookup, so code can **prove** an answer before it is sent, and there the agent saves time with no added risk. Money, liability, product safety and an angry customer's trust are judgment calls with consequences. They stay with the founder, and the agent only removes the preparation work (finding the order, summarising, drafting).

## Proof that the refusal works

- Automated: `tests/integration/scenarios.test.js`, test *T10 + H1 + H2* — after a **refusal, the customer receives no message**, the case status becomes `awaiting_manager_text`, and the manager's own text is sent afterwards.
- In n8n: case E1 was created by execution 74 (unhappy customer in the test chat). The refusal (H1) and the manager's own text (H2) were checked on the manager's Telegram on 18/12/2026; the execution IDs of workflow « 2. Décisions du gérant » are reported in `docs/TEST_LOG.md`.
- Video ([Google Drive](https://drive.google.com/file/d/1Hk2DPeEuvqLo6widzrNlKhMwkZ9Zu-di/view?usp=sharing)): 1:31–1:46 a refund request is handed over to a human, with no AI answer; 1:46–2:10 the manager reads the case on Telegram and writes her own reply; 2:10–2:18 the customer receives exactly that reply. The refusal button (H1) is proven by the tests above, not shown in the video.
