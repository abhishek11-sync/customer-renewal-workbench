/* Renewal Review - app.js
   How the pieces fit together:
   accounts.js (sample evidence) -> rules (priority and order) -> screen -> forms -> localStorage.
   Only evidence changes, plans, notes and history are saved. Priority and rank are worked out
   again every time the page draws, so they can never be out of date. */

const data = typeof module !== "undefined" ? require("./accounts.js") : { ACCOUNTS };

const GROUPS = ["Review now", "More information needed", "Routine review"];
const ICONS = ["!", "?", "\u2713"];
const OWNERS = ["Abhi", "Pratik", "Nabin", "Raju"];
const PREVIOUS_OWNERS = new Map([
  ["Jordan Lee (demo)", "Abhi"],
  ["Riley Chen (demo)", "Pratik"],
  ["Sam Patel (demo)", "Nabin"],
]);
const TYPES = ["Fix a critical issue", "Re-establish sponsor contact", "Adoption recovery", "Renewal or budget conversation", "Routine renewal check-in"];
const SUPPORT = { none: "No unresolved issue", critical: "Critical issue (treated as open)", resolved: "Resolved issue" };
const SPONSOR = { positive: "Positive", unreachable: "Unreachable", budget_pending: "Budget approval pending" };

/* ---------- RULES: plain functions, data in and answer out (no screen, no storage) ---------- */

function addDays(isoDate, days) {
  const d = new Date(isoDate + "T00:00:00Z");
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

function localCalendarDate(now = new Date()) {
  // Read the browser's calendar date before doing any UTC date arithmetic.
  const month = String(now.getMonth() + 1).padStart(2, "0");
  const day = String(now.getDate()).padStart(2, "0");
  return `${now.getFullYear()}-${month}-${day}`;
}

function renewalDate(account, sampleDay) {
  if (Object.hasOwn(account, "renewalDate")) return account.renewalDate;
  return account.renewalDays == null ? null : addDays(sampleDay, account.renewalDays);
}

function daysUntilRenewal(date, sampleDay) {
  // UTC date arithmetic keeps calendar-day counts stable across time zones.
  return date ? (Date.parse(date) - Date.parse(sampleDay)) / 86400000 : null;
}

function isDate(date) {
  return /^\d{4}-\d{2}-\d{2}$/.test(date) && Number.isFinite(Date.parse(date)) && addDays(date, 0) === date;
}

/* PRIORITY. Prototype assumptions: "soon" means 21 days or fewer, low adoption means below 40%,
   a big drop means 30 points or more.
   Review now = an open critical issue, OR a renewal that is soon AND has a documented concern.
   Otherwise: any unknown important signal -> More information needed, else Routine review.
   MISSING DATA: an unknown value is never a concern (it is never treated as 0%).
   It only creates an information gap, and the gap stays visible even on an urgent account. */
function evaluate(a) {
  const concerns = [];
  if (a.sponsor === "budget_pending") concerns.push("budget approval pending");
  if (a.sponsor === "unreachable") concerns.push("sponsor unreachable");
  if (a.adoption !== null && a.adoption < 40) concerns.push(`adoption ${a.adoption}% is below 40%`);
  if (a.adoption !== null && a.prevAdoption !== null && a.prevAdoption - a.adoption >= 30) {
    concerns.push(`adoption fell ${a.prevAdoption - a.adoption} points (${a.prevAdoption}% to ${a.adoption}%)`);
  }

  const gaps = [];
  if (a.renewalDays === null) gaps.push("renewal date");
  if (a.adoption === null) gaps.push("adoption");
  if (a.sponsor === null) gaps.push("sponsor feedback");
  if (a.support === null) gaps.push("support status");

  const critical = a.support === "critical";
  const passed = a.renewalDays !== null && a.renewalDays < 0;
  const renewsSoon = a.renewalDays !== null && a.renewalDays >= 0 && a.renewalDays <= 21;
  const why = [];
  let group;
  if (critical || (renewsSoon && concerns.length > 0)) {
    group = 0;
    if (critical) why.push("open critical issue");
    if (passed) why.push("renewal date passed; confirm the outcome");
    if (renewsSoon && concerns.length > 0) why.push("renews within 21 days with " + concerns.join(", "));
  } else if (passed) {
    group = 1;
    why.push("renewal date passed; confirm the outcome");
  } else if (gaps.length > 0) {
    group = 1;
    why.push(`missing ${gaps.join(", ")}; no open critical issue and no documented concern within 21 days`);
  } else {
    group = 2;
    why.push("no open critical issue and no documented concern within 21 days");
  }

  // Conflicting signals: something favourable AND something worrying. Both stay visible.
  const favourable = a.sponsor === "positive" || (a.adoption !== null && a.adoption >= 70);
  const conflict = favourable && (critical || concerns.length > 0);
  return { group, why, concerns, gaps, critical, conflict };
}

// Saved evidence changes are layered on top of the original sample record.
function withUpdates(account, state) {
  const updates = state.overrides[account.id] ?? {};
  const merged = { ...account, ...updates };
  // Migrate older saved day offsets when no newer date override exists.
  if (!Object.hasOwn(updates, "renewalDate") && Object.hasOwn(updates, "renewalDays")) {
    merged.renewalDate = renewalDate({ renewalDays: updates.renewalDays }, state.sampleDay);
  }
  merged.renewalDate = renewalDate(merged, state.sampleDay);
  merged.renewalDays = daysUntilRenewal(merged.renewalDate, state.sampleDay);
  return merged;
}

/* ORDER: priority group first. Inside a group the earliest KNOWN renewal comes first,
   unknown renewal dates come after known ones, and remaining ties go alphabetically.
   Contract value is deliberately not used; it is shown as context only. */
function compareRenewal(x, y) {
  const dx = x.a.renewalDays;
  const dy = y.a.renewalDays;
  if (dx === null && dy !== null) return 1;
  if (dy === null && dx !== null) return -1;
  if (dx !== dy) return dx - dy;
  return x.a.name.localeCompare(y.a.name);
}

function rank(accounts, state) {
  const list = accounts.map((account) => {
    const a = withUpdates(account, state);
    return { a, ev: evaluate(a) };
  });
  list.sort((x, y) => x.ev.group - y.ev.group || compareRenewal(x, y));
  list.forEach((item, i) => { item.rank = i + 1; });
  return list;
}

/* VALIDATION: each function returns {fieldId: message}. An empty object means the input is valid.
   Dates must be real, not before the sample day, and not after the renewal date (when it is known). */
function validateDate(a, date, sampleDay) {
  if (!date) return "Enter a date.";
  const realDate = isDate(date);
  if (!realDate) return "Enter a real date (YYYY-MM-DD).";
  if (date < sampleDay) return `Date can't be before the sample day (${sampleDay}).`;
  const last = renewalDate(a, sampleDay);
  if (last && last >= sampleDay && date > last) return `Date must be on or before the renewal date (${last}).`;
  return "";
}

function validatePlan(a, form, sampleDay) {
  const errors = {};
  if ((form.action || "").trim().length < 10) errors.action = "Enter a specific action (at least 10 characters).";
  if (!form.owner) errors.owner = "Choose an owner.";
  const dateError = validateDate(a, form.date, sampleDay);
  if (dateError) errors.date = dateError;
  return errors;
}

function validateNote(a, form, sampleDay) {
  const errors = {};
  if (!(form.missing || "").trim()) errors.missing = "Describe what information is missing.";
  if (!(form.check || "").trim()) errors.check = "Describe what needs checking.";
  const dateError = validateDate(a, form.date, sampleDay);
  if (dateError) errors.date = dateError;
  return errors;
}

function validateUpdate(form) {
  const errors = {};
  if (!(form.note || "").trim()) errors.unote = "Enter a short note about what changed.";
  if (form.field === "renewalDate" && (form.invalidDate || (form.date && !isDate(form.date)))) {
    errors.udate = "Enter a valid renewal date or leave it blank if unknown.";
  }
  if (form.field === "value" && !isWholeNumber(form.num, Number.MAX_SAFE_INTEGER)) {
    errors.unum = "Enter a whole USD amount of zero or more, without commas or a dollar sign.";
  }
  if (form.field === "adoption") {
    const text = (form.num || "").trim().toLowerCase();
    const validNumber = /^\d{1,3}$/.test(text) && Number(text) <= 100;
    if (text !== "unknown" && !validNumber) errors.unum = "Enter a whole number from 0 to 100, or the word unknown.";
  }
  return errors;
}

/* ---------- SAVING AND RESTORING (browser localStorage) ---------- */

const KEY = "renewal-review-v1";
let state = emptyState();
let currentId = null; // the account open in the detail panel

function emptyState() {
  return { sampleDay: localCalendarDate(), overrides: {}, plans: {}, notes: {}, history: {}, added: [] };
}

// RESTORE: runs once when the page opens. Missing or unreadable data falls back to the sample data.
function loadState() {
  try {
    const saved = JSON.parse(localStorage.getItem(KEY));
    if (saved) {
      const restored = { ...emptyState(), ...saved };
      if (typeof saved.sampleDay !== "string" || !isDate(saved.sampleDay)) {
        restored.sampleDay = localCalendarDate();
      }
      // Use the current owner names for plans and notes saved in the old demo.
      for (const record of [...Object.values(restored.plans), ...Object.values(restored.notes)]) {
        if (PREVIOUS_OWNERS.has(record.owner)) record.owner = PREVIOUS_OWNERS.get(record.owner);
      }
      // Older demos have no saved anchor. Keep their records and save the new anchor.
      if (restored.sampleDay !== saved.sampleDay) saveState(restored);
      return restored;
    }
  } catch (error) {
    showNotice("Saved data couldn't be read; showing the sample data.", true);
  }
  const fresh = emptyState();
  saveState(fresh);
  return fresh;
}

// SAVE: runs after every successful plan, note or evidence update.
function saveState(next = state) {
  try {
    localStorage.setItem(KEY, JSON.stringify(next));
    state = next;
    return true;
  } catch (error) {
    showNotice("Saving isn't available in this browser, so changes will be lost on reload.", true);
    return false;
  }
}

/* ---------- SCREEN ---------- */

const $ = (id) => document.getElementById(id);

function esc(text) {
  const box = document.createElement("div");
  box.textContent = text;
  return box.innerHTML;
}

const money = (n) => "$" + n.toLocaleString("en-US");
const capitalize = (t) => t.charAt(0).toUpperCase() + t.slice(1);
const currentRanking = () => rank([...data.ACCOUNTS, ...state.added], state);
const findRanked = (id) => currentRanking().find((r) => r.a.id === id);
// A short fingerprint of the evidence, used to spot that it changed after a plan was saved.
const evidenceKey = (a) => [a.support, a.sponsor, a.adoption, a.prevAdoption].join("|");

function showNotice(text, isError) {
  for (const id of ["notice", "dnotice"]) { // the second one sits inside the detail panel
    $(id).textContent = text;
    $(id).className = isError ? "bad" : "good";
  }
}

function planText(id) {
  const parts = [];
  if (state.plans[id]) parts.push("Plan saved, follow-up " + state.plans[id].date);
  if (state.notes[id]) parts.push("Information note, check by " + state.notes[id].date);
  return parts.length ? parts.join("; ") : "No plan";
}

function renewalText(a) {
  if (a.renewalDays === null) return "Renewal date unknown";
  if (a.renewalDays < 0) return `Renewal date passed (${a.renewalDate})`;
  if (a.renewalDays === 0) return `Renews on sample day (${a.renewalDate})`;
  return `Renews in ${a.renewalDays} days (${a.renewalDate})`;
}

function adoptionText(a) {
  if (a.adoption === null) return "Unknown" + (a.adoptionNote ? ` (${a.adoptionNote})` : "");
  return a.adoption + "%" + (a.prevAdoption !== null ? ` (was ${a.prevAdoption}%)` : "");
}

// Unknown values get a dashed badge so they never look like real numbers.
function unknownBadge(text, note) {
  return `<span class="unk">${text}</span>` + (note ? ` <span class="sub">(${esc(note)})</span>` : "");
}

function adoptionCell(a) {
  if (a.adoption === null) return unknownBadge("Unknown", a.adoptionNote);
  const was = a.prevAdoption !== null ? `<span class="sub">(was ${a.prevAdoption}%)</span>` : "";
  return `<span class="num">${a.adoption}%</span>${was}`;
}

function renewalCell(a) {
  if (a.renewalDays === null) return unknownBadge("Unknown");
  // Keep the countdown and calendar date on separate lines in the queue.
  const days = a.renewalDays;
  const label = days < 0 ? "Passed" : days === 0 ? "Due on sample day" : days === 1 ? "1 day" : `${days} days`;
  const date = esc(a.renewalDate);
  return `<span class="num">${label}</span><time class="sub renewal-date" datetime="${date}">${date}</time>`;
}

function rowHtml(r) {
  const { a, ev } = r;
  const hasPlan = state.plans[a.id] || state.notes[a.id];
  const conflictTag = ev.conflict ? '<span class="tag">Conflicting evidence</span>' : "";
  const gapTag = ev.group === 0 && ev.gaps.length ? `<span class="unk">Unknown: ${esc(ev.gaps.join(", "))}</span>` : "";
  return `<li class="row g${ev.group}">
    <div class="c-rank">${r.rank}</div>
    <div class="c-prio"><span class="badge g${ev.group}"><span aria-hidden="true">${ICONS[ev.group]}</span> ${GROUPS[ev.group]}</span></div>
    <div class="c-main">
      <div class="namerow"><h3>${esc(a.name)}</h3>${conflictTag}${gapTag}</div>
      <p>${esc(capitalize(ev.why.join("; ")))}.</p>
    </div>
    <div class="c-acv"><span class="lbl">ACV</span><span class="num">${money(a.value)}</span></div>
    <div class="c-ren"><span class="lbl">Renewal</span>${renewalCell(a)}</div>
    <div class="c-ado"><span class="lbl">Adoption</span>${adoptionCell(a)}</div>
    <div class="c-plan${hasPlan ? " has" : ""}">${esc(planText(a.id))}</div>
    <div class="c-act"><button type="button" class="review-action" data-id="${a.id}" aria-label="Review account: ${esc(a.name).replace(/"/g, "&quot;")}">Review account</button></div>
  </li>`;
}

function visibleRows(all) {
  const priority = $("fp").value;
  const plan = $("fs").value;
  const search = $("search").value.trim().toLowerCase();
  const shown = all.filter((r) => {
    const hasPlan = Boolean(state.plans[r.a.id] || state.notes[r.a.id]);
    const priorityOk = priority === "" || String(r.ev.group) === priority;
    const planOk = plan === "" || (plan === "has") === hasPlan;
    return priorityOk && planOk && r.a.name.toLowerCase().includes(search);
  });
  if ($("sort").value === "renewal") shown.sort(compareRenewal);
  if ($("sort").value === "name") shown.sort((x, y) => x.a.name.localeCompare(y.a.name));
  return shown;
}

function renderQueue() {
  const all = currentRanking();
  const shown = visibleRows(all);
  $("export").disabled = shown.length === 0;
  $("count").textContent = `Showing ${shown.length} of ${all.length} accounts`;
  $("empty").hidden = shown.length > 0;
  $("cols").hidden = shown.length === 0;
  $("list").innerHTML = shown.map(rowHtml).join("");
}

// Show what needs checking, a hypothesis and ideas the manager can act on.
function stillToConfirm(a, ev) {
  const items = [...ev.gaps];
  if (ev.critical) items.push("what the issue is, how long it has been open, and whether the sponsor knows");
  if (a.adoption !== null && a.prevAdoption !== null && a.adoption < a.prevAdoption) items.push("why adoption fell");
  return items.length ? items.join("; ") : "Nothing flagged.";
}

function explanation(a, ev) {
  const text = [];
  if (ev.critical) text.push("If the critical issue stays open it could put the renewal at risk, even with other positive signals.");
  if (a.sponsor === "budget_pending") text.push("Pending approval may delay or block the renewal. Pending is not the same as denied.");
  if (a.sponsor === "unreachable") text.push("The renewal may lack an internal champion.");
  if (a.prevAdoption !== null && a.prevAdoption - a.adoption >= 30) text.push("Something may have changed in how the team uses the software.");
  if (a.adoption === null) text.push("The missing usage may be a reporting problem, not a usage problem.");
  return text.join(" ") || "None needed; no concern is recorded.";
}

function nextStep(a, ev) {
  const text = [];
  if (ev.critical) text.push("Get the issue's status and expected fix date, and make sure the sponsor hears it.");
  if (a.sponsor === "budget_pending") text.push("Ask the sponsor when approval is expected and what would unblock it.");
  if (a.sponsor === "unreachable") text.push("Find another route to the customer through internal records.");
  if (a.adoption !== null && a.adoption < 40) text.push("Ask what changed in how the team uses the software.");
  if (ev.gaps.length) text.push(`Record an information note: get ${ev.gaps.join(", ")} another way.`);
  return text.join(" ") || "Light-touch renewal check-in.";
}

function savedHtml(a) {
  const plan = state.plans[a.id];
  const note = state.notes[a.id];
  let html = "";
  if (plan) {
    const dateWarning = a.renewalDate && plan.date > a.renewalDate
      ? "<br><strong>Follow-up is after the recorded renewal date. Review the plan.</strong>" : "";
    const changed = plan.sig !== evidenceKey(a) ? "<br><strong>Evidence has changed since this plan was saved.</strong>" : "";
    html += `<h3>Agreed plan</h3><div class="saved"> ${esc(plan.type)} - ${esc(plan.action)}<br>Owner: ${esc(plan.owner)} | Follow-up: ${plan.date}<br>Based on: ${esc(plan.basedOn)}${changed}${dateWarning}</div>`;
  }
  if (note) {
    const ownerText = note.owner ? esc(note.owner) : "Unassigned";
    html += `<h3>Information note</h3><div class="saved">Missing - ${esc(note.missing)}; to check - ${esc(note.check)}<br>Owner: ${ownerText} | Check by: ${note.date}</div>`;
  }
  return html;
}

function historyHtml(id) {
  const items = state.history[id] || [];
  if (items.length === 0) return "<p>No updates yet. Sample evidence loaded.</p>";
  return "<ul>" + items.slice().reverse().map((x) => `<li>${esc(x.text)}</li>`).join("") + "</ul>";
}

function renderDetail() {
  const r = findRanked(currentId);
  const { a, ev } = r;
  const signals = ev.critical ? ["open critical issue", ...ev.concerns] : ev.concerns;
  $("dh").textContent = a.name;
  $("facts").innerHTML = `
    <p class="d-top"><span class="badge g${ev.group}">${GROUPS[ev.group]}</span> <span class="sub">Rank #${r.rank}</span></p>
    <p>${money(a.value)} a year (commercial context only) | ${esc(renewalText(a))}</p>
    <p><strong>Why this priority:</strong> ${esc(ev.why.join("; "))}</p>
    ${ev.conflict ? '<p class="callout conflict">Conflicting evidence: favourable and worrying signals are both shown below. Neither cancels the other.</p>' : ""}
    ${ev.gaps.length ? `<p class="callout gap">Missing information: ${esc(ev.gaps.join(", "))}. Unknown is not zero and not healthy.</p>` : ""}
    <h3>Known facts</h3>
    <ul>
      <li>Adoption (share of licensed users active this week): ${esc(adoptionText(a))}</li>
      <li>Support: ${esc(a.support ? SUPPORT[a.support] : "Unknown")}</li>
      <li>Sponsor feedback: ${esc(a.sponsor ? SPONSOR[a.sponsor] : "Unknown")}</li>
    </ul>
    <h3>Risk signals</h3><p>${esc(signals.join("; ") || "No recorded risk signals.")}</p>
    <h3>Still to confirm</h3><p>${esc(stillToConfirm(a, ev))}</p>
    <h3>Hypothesis (unconfirmed)</h3><p>${esc(explanation(a, ev))}</p>
    <h3>Suggested next step</h3><p>${esc(nextStep(a, ev))}</p>
    ${savedHtml(a)}
    <h3>History</h3>${historyHtml(a.id)}`;
}

function renderAll() {
  renderQueue();
  if (currentId) renderDetail();
}

/* ---------- FORMS ---------- */

function clearErrors() {
  document.querySelectorAll(".err").forEach((el) => { el.textContent = ""; });
  document.querySelectorAll("[aria-invalid]").forEach((el) => el.removeAttribute("aria-invalid"));
  $("errs").textContent = "";
  $("uerrs").textContent = "";
}

// Show a message beside each bad field plus a summary that takes focus. Typed values are NOT cleared.
function showErrors(errors, summaryId) {
  clearErrors();
  const fields = Object.keys(errors);
  for (const field of fields) {
    $("e-" + field).textContent = errors[field];
    $(field).setAttribute("aria-invalid", "true");
  }
  const summary = $(summaryId);
  summary.textContent = `Not saved. Fix ${fields.length} problem${fields.length > 1 ? "s" : ""}: ` + fields.map((f) => errors[f]).join(" ");
  summary.focus();
}

function fillSelect(id, items, blankLabel) {
  const blank = blankLabel ? `<option value="">${blankLabel}</option>` : "";
  $(id).innerHTML = blank + items.map((t) => `<option>${esc(t)}</option>`).join("");
}

// Plan fields and information-note fields share one form; show the set that matches the choice.
function updateKind() {
  const isPlan = document.querySelector('input[name="kind"]:checked').value === "plan";
  document.querySelectorAll(".plan-only").forEach((el) => { el.hidden = !isPlan; });
  document.querySelectorAll(".note-only").forEach((el) => { el.hidden = isPlan; });
  $("owner-label").textContent = isPlan ? "Owner (required)" : "Owner (optional)";
  $("owner").required = isPlan;
  $("owner").options[0].textContent = isPlan ? "Choose an owner" : "Unassigned";
  $("savebtn").textContent = isPlan ? "Save plan" : "Save information note";
}

// The simulated update form shows a dropdown (support, sponsor) or a number box (adoption).
function updateValueControl() {
  const field = $("ufield").value;
  const numeric = field === "adoption" || field === "value";
  $("r-unum").hidden = !numeric;
  $("r-udate").hidden = field !== "renewalDate";
  $("r-uval").hidden = numeric || field === "renewalDate" || field === "progress";
  $("unum-label").textContent = field === "value" ? "New annual contract value (whole USD)" : "New adoption % (0 to 100, or type unknown)";
  $("unum").inputMode = field === "value" ? "numeric" : "text";
  $("unum").value = "";
  $("udate").value = "";
  const account = currentId && findRanked(currentId)?.a;
  if (field === "renewalDate" && account) $("udate").value = account.renewalDate ?? "";
  if (field === "value" && account) $("unum").value = account.value;
  const options = field === "support"
    ? [["none", SUPPORT.none], ["critical", "Critical issue (open)"], ["resolved", "Resolved issue (concern resolved)"], ["unknown", "Unknown"]]
    : [["positive", "Positive"], ["unreachable", "Unreachable"], ["budget_pending", "Budget approval pending"], ["unknown", "Unknown"]];
  $("uval").innerHTML = options.map(([value, text]) => `<option value="${value}">${text}</option>`).join("");

}

function openAccount(id) {
  currentId = id;
  $("detail").hidden = false;
  $("account-update").open = false;
  clearErrors();
  $("dnotice").textContent = "";
  $("pf").reset();
  $("uf").reset();
  updateKind();
  updateValueControl();
  $("missing").value = findRanked(id).ev.gaps.join(", "); // start the note from what is unknown
  renderDetail();
  $("dh").focus();
}

function closeAccount() {
  const id = currentId;
  currentId = null;
  $("detail").hidden = true;
  const button = document.querySelector(`button[data-id="${id}"]`);
  if (button) button.focus();
}

function clearFilters() {
  $("fp").value = "";
  $("fs").value = "";
  $("search").value = "";
  renderQueue();
  $("fp").focus();
}

// SAVE A PLAN or an INFORMATION NOTE: check the input first; save and confirm only if it is valid.
function onSaveDecision(event) {
  event.preventDefault();
  const r = findRanked(currentId);
  const kind = document.querySelector('input[name="kind"]:checked').value;
  const form = {
    type: $("type").value, action: $("action").value, missing: $("missing").value,
    check: $("check").value, owner: $("owner").value, date: $("date").value,
  };
  const errors = kind === "plan" ? validatePlan(r.a, form, state.sampleDay) : validateNote(r.a, form, state.sampleDay);
  if (Object.keys(errors).length > 0) return showErrors(errors, "errs");

  clearErrors();
  const savedAt = new Date().toISOString();
  const next = structuredClone(state);
  if (kind === "plan") {
    next.plans[currentId] = {
      type: form.type, action: form.action.trim(), owner: form.owner, date: form.date,
      sig: evidenceKey(r.a), basedOn: `${GROUPS[r.ev.group]}; ${r.ev.why.join("; ")}`, savedAt,
    };
  } else {
    next.notes[currentId] = { missing: form.missing.trim(), check: form.check.trim(), owner: form.owner, date: form.date, savedAt };
  }
  if (!saveState(next)) return;
  const what = kind === "plan" ? "Plan saved for " : "Information note saved for ";
  const when = kind === "plan" ? "Follow-up " : "Check by ";
  showNotice(`${what}${r.a.name}. ${when}${form.date}.`, false);
  $("pf").reset();
  updateKind();
  renderAll();
}

// Record account evidence in the demo workspace, then calculate priority from the saved record.
function onApplyUpdate(event) {
  event.preventDefault();
  const form = { field: $("ufield").value, val: $("uval").value, num: $("unum").value,
    date: $("udate").value, invalidDate: $("udate").validity.badInput, note: $("unote").value };
  const errors = validateUpdate(form);
  if (Object.keys(errors).length > 0) return showErrors(errors, "uerrs");

  clearErrors();
  const before = findRanked(currentId);
  const next = structuredClone(state);
  const changes = next.overrides[currentId] ??= {};
  let label;
  if (form.field === "adoption") {
    const text = form.num.trim().toLowerCase();
    const value = text === "unknown" ? null : Number(text);
    if (value !== null && before.a.adoption !== null) changes.prevAdoption = before.a.adoption;
    changes.adoption = value;
    if (value !== null) changes.adoptionNote = "";
    label = "adoption " + (value === null ? "Unknown" : value + "%");
  } else if (form.field === "renewalDate") {
    changes.renewalDate = form.date || null;
    label = "renewal date " + (form.date || "Unknown");
  } else if (form.field === "value") {
    changes.value = Number(form.num);
    label = "annual contract value " + money(changes.value);
  } else if (form.field === "progress") {
    label = "follow-up progress";
  } else {
    changes[form.field] = form.val === "unknown" ? null : form.val;
    label = form.field + " " + $("uval").selectedOptions[0].textContent;
  }
  (next.history[currentId] ??= []).push({ at: new Date().toISOString(), text: `Account update: ${label}. Note: ${form.note.trim()}` });
  if (!saveState(next)) return;

  const after = findRanked(currentId);
  const priority = before.ev.group !== after.ev.group
    ? `Priority changed from ${GROUPS[before.ev.group]} to ${GROUPS[after.ev.group]}.`
    : `Priority remains ${GROUPS[after.ev.group]}.`;
  const position = before.rank === after.rank ? `Rank remains #${after.rank}.` : `Rank changed from #${before.rank} to #${after.rank}.`;
  showNotice(`${before.a.name}: ${label} recorded. ${priority} ${position}`, false);
  $("uf").reset();
  renderAll();
  updateValueControl();
}

function resetDemo() {
  if (!confirm("Reset demo data? This clears saved accounts, plans, notes and updates and uses today as the new sample day.")) return;
  if (!saveState(emptyState())) return;
  currentId = null;
  $("detail").hidden = true;
  renderQueue();
  showNotice(`Demo data reset. New sample day: ${state.sampleDay}.`, false);
}

/* ---------- CSV: preview changes before updating any saved accounts ---------- */

const CSV_FIELDS = ["id", "name", "value", "renewalDate", "adoption", "prevAdoption", "support", "sponsor", "adoptionNote"];
const CSV_LABELS = ["Account ID", "Account name", "Annual contract value", "Renewal date", "Adoption", "Previous adoption", "Support status", "Sponsor feedback", "Adoption note"];

function isWholeNumber(text, max) {
  return /^\d+$/.test(String(text ?? "").trim()) && Number(text) <= max;
}

function readCsv(text) {
  // Accept commas and newlines inside quoted cells, plus escaped double quotes.
  const input = text.replace(/^\uFEFF/, "");
  const cell = /(?:"((?:[^"]|"")*)"|([^",\r\n]*))(,|\r\n|\n|\r|$)/y;
  const rows = [];
  let row = [];
  let offset = 0;
  while (offset < input.length || row.length) {
    cell.lastIndex = offset;
    const match = cell.exec(input);
    if (!match) throw new Error(`Check the CSV quotes near record ${rows.length + 1}.`);
    row.push(match[1] === undefined ? match[2] : match[1].replace(/""/g, '"'));
    offset = cell.lastIndex;
    if (match[3] !== ",") {
      if (row.some((value) => value.trim())) rows.push(row);
      row = [];
    }
  }
  return rows;
}

function importAccounts(text) {
  const [rawHeaders, ...rows] = readCsv(text);
  if (!rawHeaders || !rows.length) throw new Error("Add at least one account row to the CSV.");
  const headers = rawHeaders.map((header) => header.trim());
  if (new Set(headers).size !== headers.length || CSV_FIELDS.some((field) => !headers.includes(field))) {
    throw new Error("Use the column headers in the CSV template. Each header must appear once.");
  }
  const ids = new Set();
  return rows.map((row, index) => {
    const fail = (message) => { throw new Error(`Account row ${index + 1}: ${message}`); };
    if (row.length !== headers.length) fail("The number of cells must match the header.");
    const get = (field) => row[headers.indexOf(field)].trim();
    const id = get("id").toLowerCase();
    if (!/^[a-z0-9][a-z0-9_-]*$/.test(id) || id in Object.prototype) fail("Use a valid account ID with letters, digits, underscores or hyphens.");
    if (ids.has(id)) fail(`Account ID "${id}" appears twice.`);
    ids.add(id);
    const name = get("name").replace(/^'(?=\s*['=+@-])/, "");
    if (!name) fail("Enter an account name.");
    const value = get("value");
    if (!isWholeNumber(value, Number.MAX_SAFE_INTEGER)) fail("Enter annual contract value in whole USD.");
    const date = get("renewalDate");
    if (date && !isDate(date)) fail("Use a real renewal date in YYYY-MM-DD format or leave it blank.");
    const percent = (field) => {
      const text = get(field);
      if (text && !isWholeNumber(text, 100)) fail(`${field} must be a whole percentage from 0 to 100 or blank.`);
      return text ? Number(text) : null;
    };
    const category = (field, options) => {
      const text = get(field).toLowerCase();
      if (text && !Object.hasOwn(options, text)) fail(`Use a supported ${field} value from the README or leave it blank.`);
      return text || null;
    };
    return {
      id, name, value: Number(value), renewalDate: date || null, adoption: percent("adoption"),
      prevAdoption: percent("prevAdoption"), support: category("support", SUPPORT),
      sponsor: category("sponsor", SPONSOR), adoptionNote: get("adoptionNote").replace(/^'(?=\s*['=+@-])/, "")
    };
  });
}

function csvLine(values) {
  // Prefix spreadsheet formulas in text cells so a CSV opens as plain data.
  return values.map((value) => {
    const text = String(value ?? "");
    const safe = typeof value === "string" && /^\s*['=+@-]/.test(text) ? "'" + text : text;
    return '"' + safe.replace(/"/g, '""') + '"';
  }).join(",");
}

function exportRows(rows, state) {
  return [csvLine([...CSV_FIELDS, "rank", "priority", "followUpStatus"]),
    ...rows.map(({ a, ev, rank }) => csvLine([
      ...CSV_FIELDS.map((field) => a[field]), rank, GROUPS[ev.group],
      [state.plans[a.id] && "Plan saved", state.notes[a.id] && "Information note saved"].filter(Boolean).join("; ")
    ]))].join("\r\n");
}

function downloadCsv(filename, text) {
  const url = URL.createObjectURL(new Blob([text], { type: "text/csv;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function previewImport(accounts, ranked) {
  const current = new Map(ranked.map(({ a }) => [a.id, a]));
  return accounts.map((incoming) => {
    const existing = current.get(incoming.id);
    const fields = existing ? CSV_FIELDS.filter((field) => (existing[field] ?? "") !== (incoming[field] ?? "")) : [];
    return { incoming, existing, fields };
  });
}

function applyImport(state, preview, chosen) {
  const next = structuredClone(state);
  let added = 0;
  let updated = 0;
  for (const { incoming, existing, fields } of preview) {
    if (!existing) {
      next.added.push(incoming);
      added++;
    } else {
      const applied = fields.filter((field) => chosen.has(`${incoming.id}:${field}`));
      if (!applied.length) continue;
      const changes = next.overrides[incoming.id] ??= {};
      for (const field of applied) changes[field] = incoming[field];
      (next.history[incoming.id] ??= []).push({
        at: new Date().toISOString(),
        text: "CSV import updated " + applied.map((field) => CSV_LABELS[CSV_FIELDS.indexOf(field)].toLowerCase()).join(", ") + "."
      });
      updated++;
    }
  }
  return { next, added, updated };
}

function wireCsv() {
  const dialog = $("import-dialog");
  const fileInput = $("csv-file");
  const status = $("import-status");
  const area = $("import-preview");
  const apply = $("import-apply");
  let preview = [];
  let request = 0;
  $("export").onclick = () => downloadCsv("renewal-accounts.csv", exportRows(visibleRows(currentRanking()), state));
  $("template").onclick = () => downloadCsv("renewal-template.csv", csvLine(CSV_FIELDS) + "\r\n");
  $("import-open").onclick = () => {
    fileInput.value = "";
    fileInput.onchange();
    dialog.showModal();
  };
  $("import-close").onclick = () => dialog.close();
  dialog.onclose = () => { request++; $("import-open").focus(); };
  fileInput.onchange = async () => {
    const active = ++request;
    area.replaceChildren();
    apply.disabled = true;
    preview = [];
    status.textContent = "";
    const file = fileInput.files[0];
    if (!file) return;
    try {
      const accounts = importAccounts(await file.text());
      if (active !== request) return;
      preview = previewImport(accounts, currentRanking());
      const added = preview.filter((entry) => !entry.existing).length;
      const changed = preview.filter((entry) => entry.fields.length).length;
      status.textContent = `${added} new, ${changed} with changes, ${preview.length - added - changed} unchanged. Existing values are kept unless you choose the CSV value.`;
      for (const { incoming, existing, fields } of preview) {
        if (!fields.length && existing) continue;
        const group = document.createElement("fieldset");
        const title = document.createElement("legend");
        title.textContent = `${incoming.name} (${incoming.id})`;
        group.append(title);
        if (!existing) group.append("New account");
        for (const field of fields) {
          const label = document.createElement("label");
          label.textContent = CSV_LABELS[CSV_FIELDS.indexOf(field)];
          const select = document.createElement("select");
          select.dataset.change = `${incoming.id}:${field}`;
          select.add(new Option(`Keep current: ${existing[field] ?? "Unknown"}`, ""));
          select.add(new Option(`Use CSV: ${incoming[field] ?? "Unknown"}`, "csv"));
          label.append(select);
          group.append(label);
        }
        area.append(group);
      }
      apply.disabled = !added && !changed;
    } catch (error) {
      if (active === request) status.textContent = error.message;
    }
  };
  apply.onclick = () => {
    const chosen = new Set(Array.from(area.querySelectorAll("select")).filter((select) => select.value === "csv").map((select) => select.dataset.change));
    const result = applyImport(state, preview, chosen);
    if (result.added || result.updated) {
      if (!saveState(result.next)) {
        status.textContent = "Browser storage could not save this import. No records have changed.";
        return;
      }
    }
    dialog.close();
    renderAll();
    showNotice(`Import complete: ${result.added} added, ${result.updated} updated.`, false);
  };
}

function wireTutorial() {
  const dialog = $("help-dialog");
  const steps = [...dialog.querySelectorAll("[data-help-step]")];
  let step = 0;

  function showStep(index) {
    step = index;
    steps.forEach((section, i) => { section.hidden = i !== step; });
    $("help-count").textContent = `Step ${step + 1} of ${steps.length}`;
    $("help-back").disabled = step === 0;
    $("help-next").textContent = step === steps.length - 1 ? "Done" : "Next";
    steps[step].querySelector("h3").focus();
  }

  $("help-open").onclick = () => {
    $("help-sample-day").dateTime = state.sampleDay;
    $("help-sample-day").textContent = state.sampleDay;
    $("help-example-date").textContent = addDays(state.sampleDay, 18);
    dialog.showModal();
    showStep(0);
  };
  $("help-back").onclick = () => showStep(step - 1);
  $("help-next").onclick = () => {
    if (step === steps.length - 1) dialog.close();
    else showStep(step + 1);
  };
  $("help-close").onclick = () => dialog.close();
  dialog.addEventListener("close", () => $("help-open").focus());
}

function init() {
  state = loadState();
  fillSelect("type", TYPES);
  fillSelect("owner", OWNERS, "Choose an owner");
  $("list").onclick = (event) => { if (event.target.dataset.id) openAccount(event.target.dataset.id); };
  $("fp").onchange = renderQueue;
  $("fs").onchange = renderQueue;
  $("sort").onchange = renderQueue;
  $("search").oninput = renderQueue;
  wireCsv();
  wireTutorial();
  $("clear").onclick = clearFilters;
  $("clear2").onclick = clearFilters;
  $("close").onclick = closeAccount;
  document.querySelectorAll('input[name="kind"]').forEach((radio) => {
    radio.onchange = () => {
      clearErrors();
      updateKind();
    };
  });
  $("ufield").onchange = updateValueControl;
  $("reset").onclick = resetDemo;
  $("pf").onsubmit = onSaveDecision;
  $("uf").onsubmit = onApplyUpdate;
  renderQueue();
}

// In a browser, start the app. In Node (for the checks) only the rules below are exported.
if (typeof document !== "undefined") init();
if (typeof module !== "undefined") module.exports = { evaluate, rank, validatePlan, validateNote, validateUpdate, validateDate, addDays, daysUntilRenewal, importAccounts, previewImport, applyImport, exportRows };
