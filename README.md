# Customer Renewal Workbench

[Live prototype](https://customer-renewal.vercel.app/) · [Public repository](https://github.com/abhishek11-sync/customer-renewal-workbench)

## What it does

The fictional customer sells B2B subscription software. The Head of Customer Success is the buyer. The Customer Success Manager looks after 40 accounts and can personally intervene with two this week. Renewal dates, usage and support notes currently live in separate spreadsheets. The workbench brings that evidence into one queue so the manager can decide where to spend their time and record a follow-up. Account-owner progress is simulated in the app.

Ember, Beacon, and Cove start in **Review now**, in that order. With two slots, the Customer Success Manager reviews how soon each account renews, what the evidence shows, and what they can personally move forward this week. Ember needs a budget decision before a renewal in seven days. Beacon renews in 14 days, adoption has dropped, and its sponsor is unreachable. Cove renews in 21 days and has an open critical issue alongside strong adoption and positive sponsor feedback. The queue explains why each account needs attention. The manager decides where to intervene personally and what to delegate.

## How the rules work

- **Review now** flags an open critical issue or a renewal in 0–21 days with a documented concern. The 21-day window gives the manager about three weeks to act. A concern can be pending budget approval, an unreachable sponsor, adoption below 40%, or a drop of 30 percentage points or more.
- **More information needed** applies when key evidence is missing or the renewal date has passed and no **Review now** rule applies. The remaining accounts go to **Routine review**.
- Within a group, earlier known renewals appear first, followed by unknown dates. Names break ties. The queue shows contract value separately, and the manager decides which accounts to intervene with.
- A **risk signal** is something recorded, such as Cove’s critical issue. A **hypothesis** is something to check, such as whether that issue blocks an important workflow. The app can suggest a next step. An **agreed plan** appears when the manager saves an action, an owner and a follow-up date. An information note needs a check-by date and can be left unassigned. Missing usage stays **Unknown**.

## Run it locally

Keep `index.html`, `styles.css`, `accounts.js` and `app.js` together and open `index.html` in a browser. The app uses plain HTML, CSS and JavaScript and runs without installation, a build step, or credentials. Six fictional accounts load automatically. The **?** button opens the tutorial.

The app saves changes in browser storage for that browser and site address. The first day you open the app becomes the demo’s sample day. The starting accounts keep the renewal countdowns from the brief. Editing a renewal date recalculates the countdown from that sample day. **Reset demo data** restores the starting accounts and uses the date of the reset as the new sample day.

## Reviewer walkthrough

1. Compare **Cove** and **Drift**. Cove has strong adoption and an open critical issue. Drift needs a usage check because its report failed.
2. Save a Cove plan to confirm the affected workflow and update the sponsor. Assign an owner and set the follow-up for three days after the sample day shown in the **?** tutorial. Reload and reopen Cove to see the plan alongside the evidence.

## Verification

The live prototype was tested in Chrome on 7 December 2026. The checks used fictional accounts and confirmed that saved changes were still there after reloading.

| What was checked | What happened |
| --- | --- |
| Starting queue and search | All six accounts loaded without a sign-in. A search with no matches showed an empty state, and clearing the filters restored the queue. |
| Incomplete and valid plans | Cove’s plan needed an owner. After the owner was selected, the plan saved and survived reload. |
| Evidence changes | Resolving Cove’s issue moved it to Routine review. Its plan stayed visible, with a notice that the evidence had changed. |
| Missing usage | Drift stayed Unknown. Its unassigned information note saved and survived reload. |
| Rule boundaries | On the live app, Ember stayed in Review now at 0 and 21 days and moved to More information needed at 22 days. Code checks also covered adoption at 39% and 40% and a drop of 29 and 30 percentage points. |
| Tutorial, CSV export and mobile | The tutorial worked with keyboard controls. Export from a filtered queue downloaded a CSV. I also tried the prototype on mobile. |

**Pending checks:** CSV upload and inspection of the downloaded CSV contents.

## My role and AI use

I planned the workflow and defined the decision rules. I used Stitch for the visual mockup and ChatGPT as my AI coding partner to write and refine the prototype. During review, I made the owner optional for information notes so the manager could record a gap before assigning it. I kept an owner required for intervention plans so someone is responsible for the action. I committed the code to GitHub and deployed it to Vercel.

## Success measure and next steps

Each month, count the accounts due for renewal that were flagged **Review now**. Measure the share that had a plan based on the evidence saved before renewal. If seven out of ten had a plan with an action, owner and follow-up date, the result is **70%**. This measures whether the team planned in time. Follow-through and renewal outcomes need separate evidence.

The prototype uses fictional records and saves changes in one browser. Live analytics, support and CRM integrations, customer outreach, churn prediction, sign-in and shared permissions are outside this prototype. The app leaves the number of interventions to the manager.

Next, finish the CSV checks. For a live version, pull renewal dates from CRM or billing, usage from product analytics, and issue status from the support desk. Match records by account ID and show when each source was updated. Use live countdowns and a shared history of flags, renewal dates and saved plans to support team follow-up and measure the result over time.
