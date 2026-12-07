/* accounts.js - the preloaded evidence for each account (a DEMO assumption:
   each record stands for evidence already gathered from the separate
   renewal, usage and support spreadsheets; the seed loads automatically).

   null means UNKNOWN. Unknown is never zero and never "healthy".
   renewalDays keeps each starting countdown from the brief.
   adoption = % of licensed users active in the week; prevAdoption = earlier reading.
   support: "none" | "critical" | "resolved" | null     sponsor: "positive" | "unreachable" | "budget_pending" | null */
var ACCOUNTS = [
  { id: "atlas",  name: "Atlas",  value: 100000, renewalDays: 45, adoption: 85,   prevAdoption: null, support: "none",     sponsor: "positive" },
  { id: "beacon", name: "Beacon", value: 18000,  renewalDays: 14, adoption: 20,   prevAdoption: 70,   support: null,       sponsor: "unreachable" },
  { id: "cove",   name: "Cove",   value: 80000,  renewalDays: 21, adoption: 80,   prevAdoption: null, support: "critical", sponsor: "positive" },
  { id: "drift",  name: "Drift",  value: 40000,  renewalDays: 30, adoption: null, prevAdoption: null, support: null,       sponsor: null, adoptionNote: "reporting failed" },
  { id: "ember",  name: "Ember",  value: 55000,  renewalDays: 7,  adoption: 35,   prevAdoption: null, support: null,       sponsor: "budget_pending" },
  { id: "field",  name: "Field",  value: 25000,  renewalDays: 60, adoption: 65,   prevAdoption: null, support: "resolved", sponsor: "positive" }
];

if (typeof module !== "undefined") { module.exports = { ACCOUNTS: ACCOUNTS }; }
