import { allocate, demo, parseMoney, reconcile } from "./core.mjs";
const $ = id => document.getElementById(id);
const key = "split-ledger.v1";
const money = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR" });
const rupees = p => money.format(p / 100);
const fresh = () => ({ people: [], entries: [] });
const uid = () => globalThis.crypto?.randomUUID?.() ?? `id-${Date.now()}-${Math.random().toString(36).slice(2)}`;
let state = demo(), editing = null, editingPerson = null, launch = "";
function notice(message, error = false) {
  $("status").textContent = message;
  $("status").classList.toggle("error", error);
}
try {
  const saved = localStorage.getItem(key);
  if (saved) {
    const candidate = JSON.parse(saved);
    if (!Array.isArray(candidate.people) || !Array.isArray(candidate.entries) || candidate.people.length > 24 || candidate.entries.length > 500 ||
      candidate.people.some(p => !p || typeof p.id !== "string" || !p.id || typeof p.name !== "string" || !p.name.trim()) ||
      new Set(candidate.people.map(p => p.id)).size !== candidate.people.length ||
      candidate.entries.some(e => !e || typeof e.id !== "string" || !e.id || typeof e.label !== "string") ||
      new Set(candidate.entries.map(e => e.id)).size !== candidate.entries.length) throw new Error("Invalid storage");
    reconcile(candidate.people, candidate.entries);
    state = candidate;
  } else launch = "Sample ledger shown. Choose Start fresh to use your own names and bills.";
} catch {
  state = fresh();
  launch = "Saved data could not be read. The ledger is showing a blank workspace.";
}
function save(message) {
  try { localStorage.setItem(key, JSON.stringify(state)); notice(message); }
  catch { notice(`${message} Browser storage is unavailable, so changes may be lost when you leave.`, true); }
  render();
}
function node(tag, cls, value) {
  const el = document.createElement(tag);
  if (cls) el.className = cls;
  if (value !== undefined) el.textContent = value;
  return el;
}
const nameOf = id => state.people.find(p => p.id === id)?.name ?? "Unknown";
function button(label, title, action, cls = "quiet") {
  const el = node("button", cls, label);
  el.type = "button"; el.setAttribute("aria-label", title); el.addEventListener("click", action);
  return el;
}
function row(list, title, subtitle, amount, actions, cls = "") {
  const el = node("li", `row ${cls}`);
  const body = node("div", "row-body");
  body.append(node("strong", "", title));
  if (subtitle) body.append(node("small", "", subtitle));
  el.append(body);
  if (amount) el.append(node("span", "row-money", amount));
  if (actions?.length) { const bar = node("div", "row-actions"); bar.append(...actions); el.append(bar); }
  list.append(el);
}
function empty(id, value) { $(id).append(node("li", "empty", value)); }
function options(el, preferred, fallback) {
  el.replaceChildren();
  if (!state.people.length) {
    const opt = node("option", "", "Add a participant first");
    opt.value = ""; el.append(opt); return;
  }
  for (const p of state.people) { const opt = node("option", "", p.name); opt.value = p.id; el.append(opt); }
  el.value = state.people.some(p => p.id === preferred) ? preferred : fallback ?? state.people[0].id;
}
function formMode() {
  const transfer = $("kind").value === "transfer";
  $("from-label").textContent = transfer ? "Sent by" : "Paid by";
  $("to-field").hidden = !transfer;
  $("to").required = transfer;
  $("sharing").hidden = transfer;
  $("submit-entry").textContent = editing ? "Save changes" : transfer ? "Add repayment" : "Add expense";
  $("entry-title").textContent = editing ? "Edit entry" : "Add an entry";
  $("submit-entry").disabled = state.people.length < (transfer ? 2 : 1);
}
function shares() {
  const checked = new Set([...$("shares").querySelectorAll("input:checked")].map(e => e.value));
  const known = new Set([...$("shares").querySelectorAll("input")].map(e => e.value));
  $("shares").replaceChildren();
  for (const p of state.people) {
    const label = node("label", "chip"), box = node("input");
    box.type = "checkbox"; box.value = p.id; box.checked = !known.has(p.id) || checked.has(p.id);
    label.append(box, node("span", "", p.name)); $("shares").append(label);
  }
  if (!state.people.length) $("shares").append(node("small", "form-hint", "Add participants first."));
}
function refreshOptions() {
  options($("from"), $("from").value);
  options($("to"), $("to").value, state.people[1]?.id);
  shares(); formMode();
}
function resetEntry() {
  editing = null;
  $("entry-form").reset(); $("cancel-edit").hidden = true;
  $("shares").replaceChildren();
  $("from").value = ""; $("to").value = "";
  refreshOptions();
}
function resetPerson() { editingPerson = null; $("people-form").reset(); $("person-submit").textContent = "Add person"; $("cancel-person").hidden = true; }
function beginEntry(entry, pending = false) {
  editing = pending ? null : entry.id;
  $("kind").value = entry.type; $("amount").value = (entry.paise / 100).toFixed(2);
  $("description").value = entry.label; $("from").value = entry.from;
  if (entry.type === "transfer") $("to").value = entry.to;
  else for (const box of $("shares").querySelectorAll("input")) box.checked = entry.shares.includes(box.value);
  $("cancel-edit").hidden = false;
  formMode(); $("amount").focus();
  if (pending) notice("Repayment filled in, not saved. Add it only after the money has been sent.");
}
function render() {
  refreshOptions();
  const result = reconcile(state.people, state.entries);
  $("spending").textContent = rupees(result.spending); $("transferred").textContent = rupees(result.transferred);
  $("outstanding").textContent = rupees(result.outstanding);
  $("payment-count").textContent = result.payments.length ? `${result.payments.length} suggested payment${result.payments.length === 1 ? "" : "s"}` : "No payments due";
  $("entry-count").textContent = `${state.entries.length} ${state.entries.length === 1 ? "entry" : "entries"}`;
  for (const id of ["people", "entries", "payments", "balances"]) $(id).replaceChildren();
  if (!state.people.length) { empty("people", "No participants yet."); empty("balances", "No balances yet."); }
  if (!state.entries.length) empty("entries", "No bills or repayments recorded.");
  if (!result.payments.length) empty("payments", state.entries.length ? "All balances are settled." : "Add an expense to see who owes what.");
  $("copy").disabled = !state.entries.length;
  for (const p of state.people) {
    const rename = button("Rename", `Rename ${p.name}`, () => {
      editingPerson = p.id; $("person").value = p.name; $("person-submit").textContent = "Save name"; $("cancel-person").hidden = false; $("person").focus();
    });
    const remove = button("Remove", `Remove ${p.name}`, () => {
      if (!confirm(`Remove ${p.name}?`)) return;
      state.people = state.people.filter(person => person.id !== p.id);
      if (editingPerson === p.id) resetPerson();
      save("Participant removed.");
    }, "quiet danger");
    remove.disabled = state.entries.some(e => e.from === p.id || e.to === p.id || e.shares?.includes(p.id));
    if (remove.disabled) remove.title = "Remove this person's ledger entries first";
    row($("people"), p.name, "", null, [rename, remove]);
    const balance = result.balances.get(p.id);
    row($("balances"), p.name, balance > 0 ? "To receive" : balance < 0 ? "To pay" : "Settled", rupees(Math.abs(balance)));
  }
  for (const p of result.payments) {
    const title = `${nameOf(p.from)} → ${nameOf(p.to)}`;
    const log = button("Log repayment", `Log repayment from ${nameOf(p.from)} to ${nameOf(p.to)}`, () => {
      if ((editing || $("amount").value || $("description").value) && !confirm("Replace the unsaved entry in the form?")) return;
      beginEntry({ ...p, type: "transfer", label: "Settlement payment" }, true);
    });
    row($("payments"), title, "Suggested settlement", rupees(p.paise), [log], "settle");
  }
  for (const e of [...state.entries].reverse()) {
    const title = e.label || (e.type === "expense" ? "Shared expense" : "Repayment");
    const info = e.type === "expense"
      ? `Paid by ${nameOf(e.from)} · ${allocate(e.paise, e.shares).map(s => `${nameOf(s.id)} ${rupees(s.paise)}`).join(", ")}`
      : `Repayment · ${nameOf(e.from)} → ${nameOf(e.to)}`;
    const edit = button("Edit", `Edit ${title}`, () => {
      if (editing !== e.id && (editing || $("amount").value || $("description").value) && !confirm("Replace the unsaved entry in the form?")) return;
      beginEntry(e);
    });
    const remove = button("Delete", `Delete ${title}`, () => {
      if (!confirm(`Delete “${title}”?`)) return;
      state.entries = state.entries.filter(x => x.id !== e.id);
      if (editing === e.id) resetEntry();
      save("Entry deleted.");
    }, "quiet danger");
    row($("entries"), title, info, rupees(e.paise), [edit, remove]);
  }
}
$("kind").addEventListener("change", formMode);
$("cancel-edit").addEventListener("click", () => { resetEntry(); notice("Entry form cleared."); $("kind").focus(); });
$("cancel-person").addEventListener("click", () => { resetPerson(); $("person").focus(); });
$("entry-form").addEventListener("submit", ev => {
  ev.preventDefault();
  try {
    if (!editing && state.entries.length >= 500) throw new Error("This ledger supports up to 500 entries.");
    const type = $("kind").value, from = $("from").value, to = $("to").value;
    const paise = parseMoney($("amount").value), label = $("description").value.trim();
    const ids = [...$("shares").querySelectorAll("input:checked")].map(e => e.value);
    if (!from) throw new Error("Add a participant first.");
    if (type === "expense" && !ids.length) throw new Error("Select at least one person to share this expense.");
    if (type === "transfer" && (!to || to === from)) throw new Error("Choose two different people for a repayment.");
    const entry = { id: editing ?? uid(), type, from, paise, label, ...(type === "expense" ? { shares: ids } : { to }) };
    const wasEditing = Boolean(editing);
    state.entries = wasEditing ? state.entries.map(e => e.id === editing ? entry : e) : [...state.entries, entry];
    resetEntry(); save(wasEditing ? "Changes saved." : type === "expense" ? "Expense added." : "Repayment added."); $("amount").focus();
  } catch (e) { notice(e.message, true); }
});
$("people-form").addEventListener("submit", ev => {
  ev.preventDefault();
  const name = $("person").value.trim();
  if (!name) return notice("Enter a participant name.", true);
  if (state.people.some(p => p.id !== editingPerson && p.name.toLowerCase() === name.toLowerCase())) return notice("That name is already in this ledger.", true);
  if (!editingPerson && state.people.length >= 24) return notice("A ledger supports up to 24 people.", true);
  const wasEditing = Boolean(editingPerson);
  state.people = wasEditing ? state.people.map(p => p.id === editingPerson ? { ...p, name } : p) : [...state.people, { id: uid(), name }];
  resetPerson(); save(wasEditing ? "Name updated." : "Participant added."); $("person").focus();
});
function switchLedger(next, prompt, message) {
  if ((state.people.length || state.entries.length || $("amount").value || $("description").value || $("person").value) && !confirm(prompt)) return;
  state = next; resetPerson(); resetEntry(); save(message);
}
$("demo").addEventListener("click", () => switchLedger(demo(), "Replace this browser's current ledger with fictional sample data?", "Fictional sample ledger loaded."));
$("clear").addEventListener("click", () => switchLedger(fresh(), "Clear all participants and entries from this browser?", "Ledger cleared. Add your participants to get started."));
$("copy").addEventListener("click", async () => {
  const r = reconcile(state.people, state.entries);
  const message = ["SplitLedger settlement", `Group spending: ${rupees(r.spending)}`, `Repayments: ${rupees(r.transferred)}`,
    ...(r.payments.length ? r.payments.map(p => `${nameOf(p.from)} pays ${nameOf(p.to)} ${rupees(p.paise)}`) : ["All balances settled."])].join("\n");
  try { await navigator.clipboard.writeText(message); notice("Settlement summary copied."); }
  catch { notice("Clipboard unavailable. Select the settlement rows to copy manually.", true); }
});
render();
if (launch) notice(launch);

