# Customer Renewal Workbench

[Live prototype](https://customer-renewal.vercel.app/) · [Public repository](https://github.com/abhishek11-sync/customer-renewal-workbench)

## Product handover

The fictional customer sells B2B subscription software. The Head of Customer Success is the buyer. The Customer Success Manager reviews 40 accounts and has time to personally intervene with two this week. Today, renewal dates, usage and support notes live in separate spreadsheets. The workbench brings that evidence into one queue so the manager can decide where to spend their time and record a follow-up with an owner and date. The app clearly labels account-owner progress as simulated.

The queue ranks accounts for review. The manager makes the final intervention decision. In the starting queue, I would personally take **Ember** and **Cove**. Ember renews in seven days and needs a budget decision. Cove has a known critical issue and a concrete next step with support, alongside strong usage and a positive sponsor. Beacon renews sooner than Cove and merits attention. I would assign an owner to find another contact and investigate the adoption drop, then revisit the allocation if that work uncovers a blocker. Atlas has the highest contract value and currently shows routine-review evidence.

A **risk signal** is recorded evidence, such as Cove’s open critical issue. A **hypothesis** is a possible explanation or impact to check, such as whether the issue blocks a key workflow. A **suggested next step** is an idea generated from the evidence. An **agreed plan** appears after the manager chooses and saves an action, an owner and a follow-up date. These examples establish neither causality nor a probability of churn.

## Local setup and engineering choices

Keep `index.html`, `styles.css`, `accounts.js` and `app.js` together, then open `index.html` in a modern browser. The public deployment runs on Vercel. It uses plain HTML, CSS and JavaScript, with no installation, build, credentials or external services. The six synthetic accounts load automatically from `accounts.js`. The bottom-right **?** opens the in-app tutorial.

- **Dates.** The first local calendar date on which the app opens becomes the sample day and is saved immediately. Starting countdowns are Ember 7, Beacon 14, Cove 21, Drift 30, Atlas 45 and Field 60 days. Editing a renewal date recalculates days from the saved sample day. Reopening keeps that anchor and the saved edits. **Reset demo data** clears the changes after confirmation, uses the current local date and restores the six starting countdowns.
- **Priority.** **Review now** means an open critical issue, or a renewal due in 0–21 days with a documented concern. The 21-day window gives the manager three weekly review cycles to act on a documented concern. Concerns include pending budget approval, an unreachable sponsor, adoption below 40%, or an adoption drop of at least 30 percentage points. If no Review now rule applies, missing key evidence or a past renewal goes to **More information needed**. Remaining accounts go to **Routine review**. Within a group, earlier known renewals come first, with unknown dates after known ones and names breaking ties. Contract value and saved plans are shown separately from rank.
- **Evidence and follow-up.** Unknown stays visible as unknown. Adoption measures the share of licensed users active during the week. Conflicting signals stay visible together. Intervention plans require an owner. Information notes can be unassigned. Both require a check-by or follow-up date. Saved evidence changes and follow-ups use browser localStorage, scoped to the browser and site address.
- **Scope.** CSV import and export are optional. The seeded workflow is available immediately. Live analytics, support integration, actual outreach, a churn model, CRM sync, authentication, real multi-user permissions, billing and production infrastructure are outside scope. The app does not enforce the manager’s intervention capacity.

## Reviewer walkthrough

1. Compare **Cove** and **Drift** on the live queue. Cove has a critical support issue alongside strong adoption and positive sponsor feedback. Drift’s usage is unknown because reporting failed. Cove warrants a targeted action, while Drift needs the missing evidence checked.
2. Save a Cove intervention plan to confirm the affected workflow and update the sponsor. Assign an owner and use the sample day plus three days for follow-up. The **?** tutorial shows the sample day. Reload, reopen Cove and confirm the agreed plan is still visible alongside the evidence.

## Verification record

The **public Vercel deployment** was tested in Chrome on 7 December 2026 using synthetic edits in browser-local storage.

| Check | Observed result |
| --- | --- |
| Public access and seed queue | Passed. No sign-in. Six accounts loaded in the order Ember, Beacon, Cove, Drift, Atlas, Field. |
| Search and priority filter | Passed. A search with no matches showed 0 of 6. Clearing restored the queue. After the test updates, Review now showed Beacon only. |
| Conflicting and missing evidence | Passed. Cove displayed the critical issue alongside its positive signals. Drift showed usage as unknown and cited the reporting failure. |
| Plan validation and reload | Passed. Cove rejected a plan with no owner. With Abhi selected, the plan saved and remained visible after reload. |
| Changed attention status | Passed. Resolving Cove’s issue moved it to Routine review. The resolution, original plan and evidence-change notice survived reload. |
| Optional owner on information notes | Passed. Drift’s unassigned note saved, survived reload and did not create an agreed plan. |
| Renewal-date boundaries | Passed. Ember stayed in Review now at 0 and 21 days. At 22 days, it moved to More information needed because its support status was unknown. |
| Keyboard tutorial and export | Passed. Enter opened the tutorial, Back and Next worked, and Escape closed it. A filtered CSV export triggered a browser download. |

Development checks confirmed that the low-adoption flag applies at 39% and clears at 40%, and that a drop of 30 percentage points qualifies while a drop of 29 does not. Each check holds the other evidence constant. I also tested the prototype on mobile. **Still pending:** CSV upload verification and inspection of the downloaded CSV’s contents.

## AI use and ownership

I planned the workflow and defined the decision rules, including how to rank accounts, handle missing evidence and leave the final intervention decision with the Customer Success Manager. I used Stitch to create the visual mockup and Codex as an AI coding partner to implement and refine the prototype. During review, I made the owner optional for information notes so the manager can flag a gap before assigning it. I kept an owner required for intervention plans so each agreed action has someone responsible. I committed the files to GitHub and deployed the app to Vercel.

## Success metric

Each month, track the percentage of accounts due for renewal and flagged **Review now** that had a plan saved before their renewal date. For example, if 10 accounts were flagged and seven had a plan saved with an action, owner and follow-up date, the result is 70%.

A shared record of when accounts were flagged, when they were due and when plans were saved would let the team measure this over time. This metric tracks timely planning. Follow-through and renewal outcomes need separate measures.

## Next steps

- Finish testing CSV upload and check the exported file contents.
- Connect live renewal dates from the CRM or billing system, adoption from product analytics, and issue status from the support desk. Match records by account ID and show when each source last updated.
- Use the current date for live countdowns and save follow-up history in one place so the team can review changes together.
