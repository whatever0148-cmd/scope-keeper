# Demo video script (target 3:20, hard cap under 5:00)

Screen recording of the judge-setup scenario, captions burned in, no music. Voice: Ahmed reads it, or a text-to-speech voice if he prefers. Upload as a public YouTube video. Show no third-party logos or brand names on screen.

| Time | On screen | Voice / caption |
|---|---|---|
| 0:00-0:04 | Drag "30s launch promo video" to Done. Red error: "Blocked: 1 extra needs an accepted change order." | "This Jira app just stopped me doing free work." |
| 0:04-0:12 | Title card: Scope Keeper | "I'm Ahmed, and this is Scope Keeper, a Rovo agent that checks client feedback against the signed brief, right inside Jira." |
| 0:12-0:27 | The client comment, highlighted line by line | "Client feedback mixes real fixes with new work. A vertical version here, a warmer voice there. If nobody checks each line against the brief, the extras get done for free." |
| 0:27-0:30 | Cut to Rovo chat | "Let's see it." |
| 0:30-1:20 | Ask Scope Keeper: "Check the client's latest comment against the brief." Show the action steps, then the table: 4 requests, round 1 of 2 | "It reads the brief and the comment, splits the feedback into four requests and labels each one. Every label quotes the brief word for word. The vertical version is out of scope: the brief says 'other aspect ratios' are not included, and the price list says 35 dollars." |
| 1:20-1:45 | Reply "yes, draft the change order". The linked "Change order" work item opens | "It only drafts a change order after I say yes. Now the extra is a priced work item, not a favour." |
| 1:45-2:15 | Ask it to record a made-up quote. The agent declines; insist it calls the record action anyway. Rejection: "briefQuote is not an exact quote from the brief ... Nothing was saved" | "The model does the reading. Code checks the facts. A quote that isn't in the brief is rejected, and nothing is saved. Prices, round counts and the delivery gate never come from the model." |
| 2:15-2:40 | Panel: round meter, money caught, request cards. Mark fixed, Client accepted, resolve the unclear one. Drag to Done: passes | "The panel tracks every request. Once the fixes are done and the extra is priced or dropped, the workflow validator lets delivery through." |
| 2:40-2:55 | Eval table from the README | "On 51 test requests, keyword matching can't back a single label with a quote from the brief. [Model row: state the measured number once the eval has run.]" |
| 2:55-3:10 | Module diagram from the README | "It's built on Forge: a Rovo agent with five actions, a work item panel, a settings page, app storage and a workflow validator. Jira only, no outside calls." |
| 3:10-3:20 | End card | "Limits today: English only, and the brief is pasted by hand. Confluence import is next. Scope Keeper: stop doing free work." |

Captions file: docs/captions.srt (generate it from the final voice track so the timings match).
