import test from "node:test";
import assert from "node:assert/strict";
import { allocate, demo, parseMoney, reconcile } from "../core.mjs";
const people = ["a", "b", "c"].map(id => ({ id, name: id }));
const expense = (from, paise, shares) => ({ type: "expense", from, paise, shares });
const transfer = (from, to, paise) => ({ type: "transfer", from, to, paise });
test("parses INR as integer paise without rounding", () => {
  assert.equal(parseMoney("19.99"), 1999); assert.equal(parseMoney("25.5"), 2550);
  assert.equal(parseMoney(" 099 "), 9900); assert.equal(parseMoney("9999999.99"), 999999999);
  for (const val of ["0", "-1", "1.111", "1e3", "₹10", "1,000", "10000000", ""]) assert.throws(() => parseMoney(val));
});
test("allocates every paise deterministically in stable participant order", () => {
  assert.deepEqual(allocate(101, ["a","b"]), [{id:"a",paise:51},{id:"b",paise:50}]);
  assert.deepEqual(allocate(1, ["a","b","c"]).map(s => s.paise), [1,0,0]);
  assert.throws(() => allocate(100, ["a","a"]));
});
test("payer and cost-sharing participants are independent", () => {
  const r = reconcile(people, [expense("a", 1401, ["b","c"])]);
  assert.deepEqual([...r.balances.values()], [1401,-701,-700]);
  assert.deepEqual(r.payments, [{from:"b",to:"a",paise:701},{from:"c",to:"a",paise:700}]);
});
test("direction matters; repayments do not inflate spending", () => {
  const bills = [expense("a",9000,["a","b"]), expense("b",3000,["a","b"])];
  const r = reconcile(people, [...bills, transfer("a","b",2500), transfer("b","a",500)]);
  assert.equal(r.spending, 12000); assert.equal(r.transferred, 3000);
  assert.deepEqual(r.payments, [{from:"b",to:"a",paise:5000}]);
});
test("settlement payments net all people to zero", () => {
  const d = demo(), r = reconcile(d.people, d.entries);
  assert.equal(r.spending, 147001); assert.equal(r.transferred, 10000); assert.equal(r.outstanding, 32000);
  const done = reconcile(d.people, [...d.entries, ...r.payments.map(p => transfer(p.from,p.to,p.paise))]);
  assert.deepEqual([...done.balances.values()], [0,0,0]);
  assert.equal(done.outstanding, 0);
});
test("blank ledger, overpayment, and invalid references", () => {
  assert.equal(reconcile([],[]).outstanding, 0);
  const r = reconcile(people, [expense("a",1000,["a","b"]),transfer("b","a",750)]);
  assert.deepEqual(r.payments, [{from:"a",to:"b",paise:250}]);
  assert.throws(() => reconcile(people, [transfer("b","unknown",750)]));
  assert.throws(() => reconcile(people, [transfer("b","b",750)]));
});
