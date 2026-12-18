# Scope Keeper

**A Rovo agent for Jira that stops creative teams doing free work.** It splits client feedback into fixes and extras, quotes the signed brief for every call it makes, counts revision rounds, drafts priced change orders, and blocks delivery until every extra is priced or dropped.

Built by Ahmed for Codegeist 2026 (Apps for Business Teams, Best Agents bonus).

> Screenshot / GIF goes here after the first deploy: `docs/img/panel.png`, `docs/img/gate.png`.

## Why

Agencies and freelancers lose money to "small changes": a vertical cut here, a second language there, a third revision round nobody priced. The feedback arrives as one long comment, and nobody checks it line by line against the brief. Scope Keeper does that check inside the Jira work item, where the work already lives.

## What it does

- **Splits feedback into atomic requests.** One comment becomes a list of single changes, each kept in the client's own words.
- **Labels each request against the brief.** In scope, out of scope or unclear. Every in or out label must quote the brief word for word; code rejects any quote that is not in the brief, and nothing is saved until all quotes check out.
- **Counts revision rounds.** Each batch of feedback is one round. Rounds past the contract show up as over the limit, priced from the team's own price list.
- **Drafts change orders.** For an extra the team wants to charge for, it creates a linked "Change order" work item with the brief quote and the price. Only after the user says yes.
- **Gates delivery.** A Jira workflow validator blocks the Delivered transition while a fix is open, an extra has no accepted change order, or a request is still unclear.

## How it works

```mermaid
flowchart LR
  U[Team member in Jira] -->|"Check the client's latest comment"| A[Rovo agent: Scope Keeper]
  A -->|get-brief| F1[Forge function]
  A -->|get-latest-feedback| F2[Forge function]
  A -->|record-change-requests| F3[Forge function]
  A -->|draft-change-order| F4[Forge function]
  A -->|get-round-status| F5[Forge function]
  F1 & F3 & F5 --> K[(Forge KVS: contract + rounds)]
  F2 & F4 --> J[Jira REST: comments, work items, links]
  F3 --> V{{Quote checker in code}}
  P[Work item panel, UI Kit] --> K
  S[Project settings page: brief, rounds, prices] --> K
  W[Workflow validator: delivery gate] --> K
```

The language model only does the reading: splitting feedback and picking a label and a quote. Everything that decides money or delivery is plain code in `src/core/scope.js`:

- quotes are checked against the brief text (normalised, at least 3 words);
- round counts, round limits and prices come from stored data and the price list, never from the model;
- the delivery gate is a pure function shared by the validator and the panel.

Forge modules: `rovo:agent`, 5 `action` modules, `jira:issuePanel`, `jira:projectSettingsPage`, `jira:workflowValidator`, Forge KVS. Scopes: `read:jira-work`, `write:jira-work`, `storage:app`. The app is Jira-only and makes no outside calls.

## Quickstart

You need Node 22, the Forge CLI (`npm i -g @forge/cli@16.1.0`) and a Rovo-enabled Atlassian site.

```bash
npm install
forge register && forge deploy
forge install --product jira
```

Then follow [docs/judge-setup.md](docs/judge-setup.md) to fill in the brief, attach the delivery gate and run the demo scenario.

## Proof

```bash
npm test          # unit tests for the core rules
npm run eval      # labelling eval, baselines need no key or network
```

The eval set is 51 client requests across 4 synthetic briefs (a promo video, a logo, a landing page and a social media pack). Gold labels were written with the brief, so each one is known by construction: 20 in scope, 21 out of scope, 10 unclear.

| Run | Accuracy | Macro F1 | Out-of-scope caught | Free work leaked | False alarms | Quotes grounded |
|---|---|---|---|---|---|---|
| Majority (always out of scope) | 41% | 19% | 100% | 0 | 20 | 0% |
| Keyword overlap | 43% | 44% | 38% | 1 | 0 | 0% |
| Scope Keeper prompt + model | to be run | | | | | |

"Free work leaked" counts extras labelled in scope. "Quotes grounded" is the share of in or out labels whose quote passes the code check; a label without a grounded quote is rejected by the app, so neither baseline could save a single label. The model row is filled at no cost by serving an open model on a free GPU (for example a Kaggle notebook running vLLM) and running `OPENAI_BASE_URL=http://localhost:8000/v1 npm run eval -- --llm --openai --model <model>`. Any OpenAI-compatible endpoint works; `ANTHROPIC_API_KEY=... npm run eval -- --llm` is also supported.

## Limits

- The brief is pasted into the project settings page by hand. Importing it from a Confluence page is next.
- English only for now.
- The validator has to be attached to the workflow by a Jira admin (3 steps in the setup guide). The panel shows the same gate result either way.
- Prices are matched to requests by keywords from the price list. A request with no match says "quote needed" instead of guessing.

## Built with

Atlassian Forge (CLI 16.1.0), Rovo agents and actions, UI Kit, Forge KVS, Jira REST API, Node 22.

AI tools used while building: Claude (Anthropic) for research, code and writing, with Ahmed reviewing and deciding.

## Licence

MIT, see [LICENSE](LICENSE).
