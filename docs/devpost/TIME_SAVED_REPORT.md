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

## Results (fill in)

| Indicator | Before (measured) | After (measured) |
|---|---|---|
| Human time per order-status request | [ ] min | [ ] min (0 when answered automatically) |
| Share of order-status requests answered without a human | 0 % | [ ] % |
| Response delay to the customer (median) | a few hours (CEO estimate) / [ ] min in the test | [ ] s |
| Wrong facts sent to customers | [ ] | [ ] (target 0: blocked by the verifier) |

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
