# 🏝️ Can I Go On Vacation?

**A fire drill for the knowledge only you have.**

▶️ **Demo video:** https://youtu.be/6BwAijX3-LU

If you disappeared for two weeks, would your team survive?

Before you go on vacation, an AI stand-in replays your real past Jira tickets using **only your handover doc**.
Whenever it gets stuck, your phone rings on the beach. An interview turns what you know into handover sections in
Confluence, and the next drill shows how far your readiness has improved.

## How it works

1. **Pick a person.** Choose anyone on the site who has resolved tickets, or the built-in demo persona *Alex Chen*.
2. **Start Vacation.** The app picks the person's past resolved tickets. For each one, the AI stand-in sees only the
   ticket description and the handover doc. It either solves the ticket, gets blocked and has to ask (📞), or
   confidently does the wrong thing (💥).
3. **Grade.** A second model (the AI grader) compares the stand-in's attempt with what the person actually did (their comments on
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

1. Open the **[installation link](https://developer.atlassian.com/console/install/8043bd76-d555-4f74-aa7a-52da36fcd190?signature=AYABeCOiD9kyutzpBc9lV3IkXBwAAAADAAdhd3Mta21zAEthcm46YXdzOmttczp1cy13ZXN0LTI6NzA5NTg3ODM1MjQzOmtleS83MDVlZDY3MC1mNTdjLTQxYjUtOWY5Yi1lM2YyZGNjMTQ2ZTcAuAECAQB4CxqLTo9l4lqXuFjNim1xJM%2Bp%2F3TVP9xHS2BrU5DRRucBmQZeqYOkuO%2FtKc8DFc8%2BVAAAAH4wfAYJKoZIhvcNAQcGoG8wbQIBADBoBgkqhkiG9w0BBwEwHgYJYIZIAWUDBAEuMBEEDIKZOxZh8OVHsF0x7QIBEIA7lDGnWkwN6fjkpcQWKR3fkLaScEkacUXFUCGYVD3vKdSv3yyAzMUZmDdyVHSH%2FTTGbfKWYxY5QGLvZScAB2F3cy1rbXMAS2Fybjphd3M6a21zOmV1LXdlc3QtMTo3MDk1ODc4MzUyNDM6a2V5LzQ2MzBjZTZiLTAwYzMtNGRlMi04NzdiLTYyN2UyMDYwZTVjYwC4AQICAHi9bVMAkme4qVQX1fQHo6ePw3H40A7cGfz7yrmSfBWMXgHN4mTsr2XE65xSf5l0CNCVAAAAfjB8BgkqhkiG9w0BBwagbzBtAgEAMGgGCSqGSIb3DQEHATAeBglghkgBZQMEAS4wEQQMh2ShN1rT2piTInA2AgEQgDuDE4C4j%2FA8XtLrNiIeAtXQLgr33r36LylYozsq1lY%2BwzsPZKJGNgf5fxJeERirDquAozivaCqXwDhEJQAHYXdzLWttcwBLYXJuOmF3czprbXM6dXMtZWFzdC0xOjcwOTU4NzgzNTI0MzprZXkvNmMxMjBiYTAtNGNkNS00OTg1LWI4MmUtNDBhMDQ5NTJjYzU3ALgBAgIAeDYASx0XCjkny4iLV6vz%2BKtEGSGT6kdt0QRpkn6D%2FlVEAStEQ%2F815onCW%2BKmiMBChCAAAAB%2BMHwGCSqGSIb3DQEHBqBvMG0CAQAwaAYJKoZIhvcNAQcBMB4GCWCGSAFlAwQBLjARBAwUFg9b5fgrqtvuLUACARCAO1fDoI8LIwSMr4SnkTDOQjM%2FQj0a4i%2BTUXSAMvqqAlXAig7PWJw%2B5cRjyknc8lBbJ0KCCQ3%2BgjXNl88VAgAAAAAMAAAQAAAAAAAAAAAAAAAAAKNFCmS4RFgtEf7Va6pmeV3%2F%2F%2F%2F%2FAAAAAQAAAAAAAAAAAAAAAQAAADIIPthogVNUOQP9Mntu2xUfDxo1Vhyiykv%2B%2BPrhPYTYNhHn2oeXBJkD8Ag8MqsKOAfyTU75ePTXTXpx%2BtVyzdCif%2Bk%3D&product=jira&product=confluence)**, pick your site and make sure **both Jira and Confluence** are ticked. If Confluence
   shows "Installation failed", wait a minute and open the link again to retry it. Without Confluence the app still
   works, but it keeps the handover doc inside the app.
2. In Jira, open **Apps → Can I Go On Vacation?** If the Apps menu is hidden, go to
   `https://<your-site>.atlassian.net/jira/apps` and pick it from the list.
3. Select **Alex Chen (DEMO)** and click **🎬 Load demo data**. This creates a project `VACSIM` with 15 resolved
   tickets and a Confluence space `VACSIM` with two pages: Alex's handover doc, and
   *Demo: Alex Chen's Interview Answers (for testers)*, which the AI stand-in never reads.
4. Click **✈️ Start Vacation** and watch the phone ring.
5. Click **🎓 Teach AI** and answer the questions as Alex. You aren't Alex, so open the answers page (linked at the
   top of the interview; also listed at [the end of this README](#alexs-answers-for-testers)), and copy the answer
   that matches each question's topic. Then click
   **✨ Turn into handover section** and **✅ Approve & update handover doc**. Open the Confluence page to see the new
   sections appear.
6. Click **🔁 Run again**, then **🎲 Unseen tickets**. One unseen ticket (a customs hold) is deliberately never
   covered, which shows that the drill catches new gaps too.
7. Optional: in Rovo Chat, open the **Handover Interviewer** agent and ask "What would my team get stuck on while I'm
   on vacation?" Answer with the same answers from the Confluence answers page. Rovo requires a site with Rovo
   enabled, so the agent doesn't appear on free developer sites. Everything else in the app works the same without it,
   and the agent is shown in the demo video.

To try it with real people, select anyone from the list on the left. The app uses their most recent resolved tickets
that have comments. You can also link their handover page with **Link a page**.

**Reset** (bottom of drill history) removes the drills and restores the Confluence page to its original content.

## Alex's answers (for testers)

The same answers as the Confluence page *Demo: Alex Chen's Interview Answers (for testers)*, in case Confluence
isn't installed on your site. Match each interview question by topic.

**Address change after the shipping label exists**

> That goes to the warehouse, not customer service. If the carrier hasn't picked the parcel up yet, message Lin in the warehouse to void the label and regenerate it with the new address, then confirm with the customer. Carrier pickup is at 4pm, so the cut-off is 3:30pm – after that, treat it as already picked up. If it's already picked up, ask Priya (logistics coordinator) to file a carrier intercept/redirect. The intercept fee is $15: regular customers pay it, so tell them first and get their OK; for VIP customers we waive it.

**Discount requests and approval limits**

> The old "20% for bulk orders" rule in the doc is outdated – ignore it. Bulk orders follow the same rules as everything else. Anyone can approve up to 10%, and up to 15% for Gold VIP customers. Anything above 15% needs Mark, our Sales Director: post the request in #pricing-approvals with the order value and reorder potential. Once approved, create a customer-specific discount code in OMS > Promotions and send it to the customer.

**Damaged deliveries from a supplier**

> Ask the warehouse to photograph the damage before anything is moved. Move the damaged units to the QUARANTINE location in OMS so they can't be sold. File a damage claim in the Supplier Portal within 72 hours of delivery with the photos – after 72 hours suppliers reject claims. Then email Tom in purchasing with the PO number and damaged quantity so he can decide whether to reorder.

**Large refunds**

> You can refund up to $500 yourself in OMS. Anything over $500 needs finance approval: raise a "Finance Approval" request in the Finance service desk with the order number, amount and reason, and don't refund until it's approved. If the order hasn't shipped, cancel it in OMS before picking so no return is needed. After approval, refund to the original payment method only and let the customer know.

**International orders held at customs**

> Customs holds go to Priya – she has the broker account and our commercial invoice templates. Send her the order number; she uploads the commercial invoice to the broker and it usually clears in about 2 days. Tell the customer our international orders are DDP, so duties are prepaid and they owe nothing.
(node:27332) [MODULE_TYPELESS_PACKAGE_JSON] Warning: Module type of file:///d:/%E9%BB%91%E5%AE%A2%E6%9D%BE2026/src/demo/data.js is not specified and it doesn't parse as CommonJS.
Reparsing as ES module because module syntax was detected. This incurs a performance overhead.
To eliminate this warning, add "type": "module" to d:\黑客松2026\package.json.
(Use `node --trace-warnings ...` to show where the warning was created)

## Development

```bash
npm install && npm --prefix static/app install
npm --prefix static/app run dev   # UI preview with mock data, no Forge needed
forge register                    # once, sets the app id in manifest.yml
npm run deploy                    # builds the UI and runs forge deploy
forge install --product jira --site <your-site>.atlassian.net
forge install --product confluence --site <your-site>.atlassian.net
```
