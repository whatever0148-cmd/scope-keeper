# Devpost draft: Scope Keeper

**Tagline:** A Rovo agent that stops creative teams doing free work.

**Category:** Apps for Business Teams. **Bonus:** Best Agents (uses `rovo:agent` with five `action` modules).

## Inspiration
Creative work runs on revision rounds, and client feedback mixes real fixes with new work in the same paragraph. A vertical cut, a second language or a third round nobody priced turns into unpaid hours. Teams already track the work in Jira, but nobody checks each line of feedback against the brief.

## What it does
- Splits a client comment into single requests, in the client's own words.
- Labels each one in scope, out of scope or unclear, quoting the brief word for word.
- Counts revision rounds and prices extras and extra rounds from the team's own price list.
- Drafts a linked change order work item, only after the user says yes.
- Blocks the Delivered transition until fixes are done and every extra is priced or dropped.

## How we built it
Forge with a `rovo:agent` and five `action` modules (get-brief, get-latest-feedback, record-change-requests, draft-change-order, get-round-status), a UI Kit `jira:issuePanel`, a `jira:projectSettingsPage`, a `jira:workflowValidator` and Forge KVS. The model does the reading. Plain code checks every quote against the brief and decides rounds, prices and the gate, so the numbers can't be made up. Jira-only, no outside calls.

## Proof
51 synthetic client requests across 4 briefs, with gold labels written alongside each brief. Keyword matching reaches 43% accuracy and can back no label with a quote from the brief; always guessing "out of scope" reaches 41% and raises 20 false alarms. Those are the baselines a model has to beat, and in the app every label the model gives must carry a quote that code finds in the brief. Unit tests cover quotes, price matching, the validator, rounds and the gate.

<!-- Optional, only after a real run: add one sentence with the model's accuracy from `npm run eval -- --llm --openai`. Delete this note before pasting. -->

## Challenges
- Keeping the model away from money: prices and round counts had to come only from tool results.
- Making one recorded batch equal one revision round, even when the agent retries after a rejected quote. The fix: save nothing unless every item passes.
- Workflow validators have to be attached by an admin, so the panel shows the same gate result as well.

## What we learned
Verification beats a clever prompt. Making the agent quote its source, then checking that quote in code, made it trustworthy enough to block a transition.

## What's next
- Import the brief from a Confluence page.
- More languages.
- A per-client report of money caught over time.

## Try it
Install link: [from the Forge distribution page]. App ID: ac4c411b-7a9d-456c-aedd-34836118ae6d. Setup and test steps: docs/judge-setup.md in the repo.

**AI tools used:** Claude (Anthropic) for research, code and writing, with Ahmed reviewing and deciding.
