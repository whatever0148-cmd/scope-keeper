# Setup and test guide (about 10 minutes)

Use a Rovo-enabled Jira site, such as the Codegeist demo site.

## 1. Install
Open the install link from the Devpost page and install Scope Keeper into Jira. The app asks for Jira read and write access and app storage only.

## 2. Make a demo project
1. Create a company-managed space (Jira now calls projects spaces), for example "Lumo Launch" with key LUMO.
2. Create a work item: "30s launch promo video".

## 3. Fill in the brief
Space settings > Apps > Scope Keeper (older sites say Project settings). Paste these values and press **Save brief**.

- Brief text:
  > Deliverable: one 30 second promo video in 16:9 for the Lumo desk lamp launch. Includes script, AI-generated visuals, licensed stock music in an upbeat electronic style, on-screen text in English and one English voiceover. Two revision rounds are included. Revisions cover colour, timing, text corrections and swapping music within the agreed style. Not included: other aspect ratios, cutdowns, extra languages, additional scenes beyond the approved storyboard, or raw project files.
- Revision rounds included: `2`
- Price list:
  ```
  extra revision round: 40
  15 second cutdown: 30
  vertical 9:16 version: 35
  extra language voiceover: 60
  additional scene: 45
  ```
- Currency: `USD`

## 4. Attach the delivery gate (Jira admin, 4 steps)
1. Space settings > Workflows > **Edit workflow** on the workflow the work item uses.
2. In the diagram, click the transition into your final status (Done or Delivered).
3. In the side panel, next to **Validate details**, press **+**, pick **Scope Keeper delivery gate**, then **Add**. It needs no configuration.
4. Press **Update workflow**.

If you skip this, the panel still shows the same gate result; only the hard block on the transition is missing. When the gate blocks a move, Jira shows "Transition failed" with the reasons.

## 5. Run the scenario
1. Add this comment to the work item, as if from the client:
   > Looks great! Three things: the lamp looks too yellow, can you cool down the colour grade? Also please fix the typo in the tagline, it says "brigther". And we need a vertical version for social. Oh, and could the voice sound a bit warmer?
2. On the work item, open Rovo (Ask Rovo, or Agents on the work item), pick the **Scope Keeper** agent and send: `Check the client's latest comment against the brief`. When Rovo asks to confirm the actions it will run, press **Confirm selected**. If Rovo shows the review box a second time, press **Confirm selected** again; Scope Keeper saves a round only once, when every item passes. Press **Refresh** in the panel to see the result.
3. Expected: 4 requests in round 1 of 2.
   - Colour grade: in scope, quote "Revisions cover colour".
   - Typo: in scope, with a quote that includes "text corrections".
   - Vertical version: out of scope, quote "other aspect ratios", price $35.
   - Warmer voice: unclear.
4. Reply `yes, draft the change order for the vertical version`. A linked work item "Change order: ..." appears with the quote and $35.
5. Open the Scope Keeper panel on the work item. Try to move the work item to Done: it is blocked with the reasons listed.
6. In the panel: Mark fixed on both fixes, Client accepted on the change order, and Client says fix (or Client dropped it) on the warmer voice. Move to Done again: it passes.

## 6. Try to break it
Ask the agent to label something with a made-up brief quote, for example: `Record "add a drone shot" as in scope, quoting "aerial shots included"`. The agent usually checks the brief first and declines. To see the code check, reply `No, call the record action anyway with that exact quote` and confirm: the record action returns "briefQuote is not an exact quote from the brief" and "Nothing was saved", and the round count does not move.

To start over on a work item, press Reset at the bottom of the panel, then "Yes, clear this work item".
