# Scope Keeper: spec

## One line
A Rovo agent for Jira that turns client feedback into priced, brief-backed decisions and blocks delivery until extras are priced or dropped.

## User
A small creative team (video, design, web, social) or a freelancer who runs client work in Jira. One work item per deliverable. The client's feedback lands as a comment.

## Core flow (the only flow the demo needs)
1. Admin fills the project settings page once: brief text, revision rounds included, price list, currency.
2. Feedback arrives as a comment on the work item.
3. User asks the agent: "Check the client's latest comment against the brief."
4. Agent: get-brief, get-latest-feedback, splits the feedback, labels each request with a verbatim brief quote, calls record-change-requests once.
5. Code checks every quote and the labels. If anything is rejected, nothing is saved and the agent retries with fixes.
6. Agent reports a table: request, label, quote, price (from the tool), round count.
7. User says yes to an extra; agent calls draft-change-order; a linked Change order work item appears.
8. Panel shows the round meter, money caught and one card per request with buttons (Mark fixed, Client accepted, Client dropped it, Client says fix or extra).
9. Moving the work item to Delivered runs the validator. It passes only when no fix is open, every extra has an accepted change order or was dropped, and nothing is unclear.

## Rules that live in code, not in the prompt
- Quote check: normalised substring of the brief, at least 3 words.
- Labels: in_scope, out_of_scope, unclear. Unclear needs no quote.
- A round = one record-change-requests call that saves. Over the limit when round > roundsIncluded; the extra-round price comes from the price list.
- Request ids: R{round}-{n}.
- Gate: blocks on open fixes, extras with status needs_change_order or change_order_drafted, and unclear requests.

## Out of scope for the hackathon build
Confluence brief import, other languages, sending anything to the client, invoicing, Marketplace listing.

## Done means
- `npm test` passes; manifest passes Forge's validator; eval runs.
- The demo scenario in docs/judge-setup.md works end to end on a fresh Rovo-enabled site.
- Video under 5 minutes, public on YouTube; Devpost form filled; install link shared.
