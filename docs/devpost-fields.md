# Devpost form, field by field (Codegeist 2026)

Paste each block into the matching Devpost field. The long story is in docs/devpost.md.

**Project name:** Scope Keeper

**Elevator pitch (max 200 characters):**
A Rovo agent that checks client feedback against the signed brief, quotes it word for word, prices the extras and blocks delivery until every extra is priced or dropped.

**About the project:** paste docs/devpost.md from "## Inspiration" to the end of "## What's next".

**Built with:** forge, rovo, jira, javascript, react, forge-ui-kit, forge-kvs, node.js

**Try it out links:**
- Installation link: from the Forge Distribution page, after the production deploy and sharing are on.
- Code: https://github.com/whatever0148-cmd/scope-keeper

**Video demo link:** the public YouTube link, once the video is uploaded.

**Category:** Apps for Business Teams

**Bonus prizes:** Best Agents (Rovo/Assignable agents)

**Bonus write-up (Best Agents):**
Scope Keeper is a Forge app with a `rovo:agent` and five `action` modules (get-brief, get-latest-feedback, record-change-requests, draft-change-order, get-round-status). The agent reads the client comment and the brief, labels each request and quotes the brief. The record action checks every quote in code and saves nothing if a quote isn't in the brief. The draft-change-order action runs only after the user says yes in chat and creates a linked Jira work item with the price from the team's price list.

**How it meets the technology requirement:**
It runs on Forge (manifest with rovo:agent, five action modules, jira:issuePanel, jira:projectSettingsPage, jira:workflowValidator and Forge KVS storage) and integrates with Jira and Rovo. It needs only read:jira-work, write:jira-work and storage:app, and makes no calls outside Atlassian.

**App ID:** ac4c411b-7a9d-456c-aedd-34836118ae6d

**Setup and testing instructions:** paste docs/judge-setup.md (about 10 minutes on a Rovo-enabled Jira site).

**Which AI tools have you leveraged while working on this project?**
Claude (Anthropic) for research, code and writing, with Ahmed reviewing and deciding. Inside the app, the reading is done by Rovo; prices, round counts and the delivery gate are plain code.
