export const MAX_PAISE = 999999999;
export function parseMoney(value) {
  const raw = String(value).trim();
  if (!/^\d{1,7}(?:\.\d{1,2})?$/.test(raw)) throw new Error("Enter a positive rupee amount with up to 2 decimal places.");
  const [r, p = ""] = raw.split(".");
  const amount = Number(r) * 100 + Number(p.padEnd(2, "0"));
  if (amount < 1 || amount > MAX_PAISE) throw new Error("Amount must be between ₹0.01 and ₹99,99,999.99.");
  return amount;
}
export function allocate(paise, ids) {
  if (!Number.isSafeInteger(paise) || paise < 1 || paise > MAX_PAISE || !ids.length || new Set(ids).size !== ids.length) throw new Error("Invalid expense allocation.");
  const base = Math.floor(paise / ids.length), remainder = paise % ids.length;
  return ids.map((id, i) => ({ id, paise: base + Number(i < remainder) }));
}
export function reconcile(people, entries) {
  const balances = new Map(people.map(p => [p.id, 0]));
  const move = (id, amount) => {
    if (!balances.has(id)) throw new Error("Entry references an unknown participant.");
    balances.set(id, balances.get(id) + amount);
  };
  let spending = 0, transferred = 0;
  for (const e of entries) {
    if (!Number.isSafeInteger(e.paise) || e.paise < 1 || e.paise > MAX_PAISE) throw new Error("Invalid entry amount.");
    if (e.type === "expense") {
      spending += e.paise;
      move(e.from, e.paise);
      for (const share of allocate(e.paise, e.shares)) move(share.id, -share.paise);
    } else if (e.type === "transfer" && e.from !== e.to) {
      transferred += e.paise;
      move(e.from, e.paise);
      move(e.to, -e.paise);
    } else throw new Error("Invalid entry type or transfer direction.");
  }
  const sorted = [...balances].sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]) || a[0].localeCompare(b[0]));
  const creditors = sorted.filter(([, v]) => v > 0), debtors = sorted.filter(([, v]) => v < 0).map(([id, v]) => [id, -v]);
  const payments = [];
  for (let c = 0, d = 0; c < creditors.length && d < debtors.length;) {
    const paise = Math.min(creditors[c][1], debtors[d][1]);
    payments.push({ from: debtors[d][0], to: creditors[c][0], paise });
    creditors[c][1] -= paise; debtors[d][1] -= paise;
    if (!creditors[c][1]) c++;
    if (!debtors[d][1]) d++;
  }
  return { balances, payments, spending, transferred, outstanding: payments.reduce((t, p) => t + p.paise, 0) };
}
export function demo() {
  return {
    people: [{ id: "m", name: "Mira" }, { id: "k", name: "Kabir" }, { id: "n", name: "Noor" }],
    entries: [
      { id: "d1", type: "expense", label: "Grocery run", from: "m", shares: ["m", "k", "n"], paise: 96001 },
      { id: "d2", type: "expense", label: "Cab ride", from: "k", shares: ["m", "k"], paise: 30000 },
      { id: "d3", type: "expense", label: "Tea and snacks", from: "n", shares: ["m", "k", "n"], paise: 21000 },
      { id: "d4", type: "transfer", label: "Partial repayment", from: "k", to: "m", paise: 10000 }
    ]
  };
}
