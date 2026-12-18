# Time-Saved Report

*Owners: Marketing team + R5. Fill the measured columns with the protocol in `docs/STEP0_PROTOCOLE_CHRONO.md`.*

## The task

Answering "Where is my order?" and similar order-information requests on WhatsApp for Bullman Equipment.

**Before**: the CEO reads the message, opens Odoo, searches the order (Sales, then Deliveries), reads the status, carrier and tracking, then writes and sends the answer. He spends about 20 h per week on support overall, and customers wait **a few hours** because he is busy.

**After**: the agent answers verified order-status requests by itself within seconds. The CEO only spends time on cases that need judgment: sensitive requests, unhappy customers, blocked answers. Those cases arrive pre-sorted, with the order context and a draft.

## Method

1. **Measured**: 20 simulated requests, timed with the same person playing the manager, first without the agent, then with it. See the protocol.
2. **Logged**: `agent.exec_log` records the time from message to answer (`duration_ms`) and the outcome of every request (answered automatically or escalated), without any message text.
3. **Extrapolated** to a week with explicit, conservative assumptions (below), never from the 20 h total.

## Results

**"After" measured on 18 Dec 2026** with the 20 simulated requests of the protocol (12 order-status requests, including 2 without e-mail and 2 with a wrong e-mail; 3 sensitive; 2 maintenance; 2 unhappy customers; 1 manipulation attempt), sent to the real workflow "1. Messages clients" (n8n 2.50.14, Odoo 20 test database, Groq `gpt-oss-120b` free tier), then read from `agent.exec_log` with the queries in `docs/TEST_LOG.md`. 22 executions in total, no error.

| Indicator | Before (measured) | After (measured) |
|---|---|---|
| Human time per order-status request | [ ] min (timing with the Marketing team) | **0 min**: 12 of 12 handled without a human |
| Share of order-status requests answered without a human | 0 % | **100 %** (12 of 12): 10 verified answers (including the 2 where the bot first asked for the missing e-mail) and 2 neutral "order not found" answers for a wrong e-mail |
| Share of all requests handled without a human | 0 % | **65 %** (13 of 20). The other 7 go to the manager by design: refund, damaged item, return, 2 maintenance, 1 unhappy customer, 1 manipulation attempt |
| Response delay to the customer (median) | a few hours (CEO estimate) / [ ] min in the test | **1.3 s** for verified answers (max 3.6 s); 0.9 s over all 22 executions |
| Wrong facts sent to customers | [ ] | **0**: 144 facts checked against Odoo, all traced |

## Weekly estimate

Weekly time saved = **V × t × a**, where:
- **V** is the number of order-status requests per week;
- **t** is the CEO's time per request without the agent;
- **a** is the share answered automatically.

| Scenario | V (requests/week) | t (min) | a | Saved per week |
|---|---|---|---|---|
| Low | 20 | 4 | 75 % | **1.0 h** |
| High | 45 | 7 | 85 % | **4.5 h** |

These assumptions are the team's estimate: [replace V with the CEO's real volume if available; t and a with the measured values above].

**Why not 20 h**: the agent only takes over the factual lookup part of support. Refunds, disputes, maintenance and unhappy customers stay with the CEO by design, and they get faster through pre-sorting and drafts, but they are not counted here.

**The main gain is the response delay**: from a few hours to seconds for verified order-status answers, 24/7. Escalated cases reach the CEO immediately, already summarised.
