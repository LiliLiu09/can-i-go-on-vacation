# 🏝️ Can I Go On Vacation?

**A fire drill for the knowledge only you have.**
If you disappeared for two weeks, would your team survive?

Before you go on vacation, an AI stand-in replays your real past Jira tickets using **only your handover doc**.
Whenever it gets stuck, your phone rings on the beach. An interview turns what you know into handover sections in
Confluence, and the next drill shows how far your readiness has improved.

## How it works

1. **Pick a person.** Choose anyone on the site who has resolved tickets, or the built-in demo persona *Alex Chen*.
2. **Start Vacation.** The app picks the person's past resolved tickets. For each one, the AI stand-in sees only the
   ticket description and the handover doc. It either solves the ticket, gets blocked and has to ask (📞), or
   confidently does the wrong thing (💥).
3. **Judge.** A second model compares the stand-in's attempt with what the person actually did (their comments on
   the ticket). The stand-in never sees those comments.
4. **Teach AI.** Failures are grouped into a short interview. You answer in plain words, and the AI drafts a handover
   section. After you approve it, the section is appended to the Confluence handover page. You can also do the
   interview conversationally with the **Handover Interviewer** Rovo agent.
5. **Run again**, then run on **unseen tickets** to check that the new knowledge generalises.

## Atlassian platform usage

| Piece | Forge module or API |
|---|---|
| Game UI | `jira:globalPage` (Custom UI, React) |
| Past work | Jira REST: JQL search, issues, comments |
| Handover doc | Confluence REST v2: read pages, append sections, restore on reset |
| Reasoning | Forge LLMs (`llm` module, Claude): solve, judge, interview and draft calls |
| Interview agent | `rovo:agent` **Handover Interviewer** + reusable `action`s `get-handover-gaps`, `save-handover-knowledge` |
| State | Forge Key-Value Store (`@forge/kvs`) |

Everything runs on Atlassian, with no external egress.

## Install & try it (judges)

1. Open the installation link and install the app on your site for **Jira** and for **Confluence** (same site).
   Without Confluence the app still works and keeps the handover doc inside the app.
2. In Jira, open **Apps → Can I Go On Vacation?**
3. Select **Alex Chen (DEMO)** and click **🎬 Load demo data**. This creates a project `VACSIM` with 15 resolved
   tickets and a Confluence space `VACSIM` with Alex's handover page.
4. Click **✈️ Start Vacation** and watch the phone ring.
5. Click **🎓 Teach AI** and answer the questions as Alex. Example answers:
   - *Address change after label:* "If the carrier hasn't picked it up (pickup is 4pm, cut-off 3:30pm), ask Lin in the
     warehouse to void and regenerate the label. If it's already picked up, ask Priya (logistics) to file a carrier
     intercept – $15 fee, waived for VIPs."
   - *Discounts:* "Up to 10% anyone can approve, Gold VIPs up to 15%. Above 15% post in #pricing-approvals for Mark,
     the Sales Director."
   - *Damaged supplier delivery:* "Photograph it, quarantine the units in OMS, file a claim in the Supplier Portal
     within 72 hours, and tell Tom in purchasing."
   - *Large refunds:* "Over $500 needs a Finance Approval request in the Finance service desk, then refund to the
     original payment method."
6. Click **🔁 Run again**, then **🎲 Unseen tickets**. One unseen ticket (a customs hold) is deliberately never
   covered, which shows that the drill catches new gaps too.
7. Optional: in Rovo Chat, open the **Handover Interviewer** agent and ask "What would my team get stuck on while I'm
   on vacation?"

To try it with real people, select anyone from the list on the left. The app uses their most recent resolved tickets
that have comments. You can also link their handover page with **Link a page**.

**Reset** (bottom of drill history) removes the drills and restores the Confluence page to its original content.

## Development

```bash
npm install && npm --prefix static/app install
npm --prefix static/app run dev   # UI preview with mock data, no Forge needed
forge register                    # once, sets the app id in manifest.yml
npm run deploy                    # builds the UI and runs forge deploy
forge install --product jira --site <your-site>.atlassian.net
forge install --product confluence --site <your-site>.atlassian.net
```
