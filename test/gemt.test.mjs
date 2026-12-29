import test from "node:test";
import assert from "node:assert/strict";
let lager = {}; globalThis.localStorage = { getItem: (k) => lager[k] ?? null, setItem: (k, v) => { lager[k] = v; } };
const { rens, saml, laes, skift, gemNote, gemPlan, sletPlan, erGemt } = await import("../src/assets/js/gemt.js");
test("gemmer og fjerner en ret", () => { lager = {}; assert.equal(skift("laks"), true); assert.ok(erGemt("laks")); assert.equal(skift("laks"), false); assert.ok(!erGemt("laks")); });
test("en note gemmer også retten, og noten bliver, når hjertet fjernes", () => { lager = {}; gemNote("laks", "mindre salt"); assert.ok(erGemt("laks")); skift("laks"); assert.equal(laes().noter.laks, "mindre salt"); gemNote("laks", " "); assert.equal(laes().noter.laks, undefined); });
test("samme madplan gemmes kun én gang", () => { lager = {}; gemPlan(["a", "b"], 4); gemPlan(["a", "b"], 6); assert.equal(laes().planer.length, 1); assert.equal(laes().planer[0].personer, 6); sletPlan(laes().planer[0].tid); assert.equal(laes().planer.length, 0); });
test("ødelagte og fremmede data vælter ikke siden", () => {
  for (const x of [null, 5, "x", [], { retter: "x", planer: {} }, { retter: { "../ond": 1, ok: "ikke et tal" }, noter: { ok: 5 }, planer: [null, { retter: [] }] }]) assert.deepEqual(rens(x), { retter: {}, noter: {}, planer: [] });
  lager = { kogebog: "{ødelagt" }; assert.deepEqual(laes().retter, {});
});
test("en kopi lægges oven i uden at noget går tabt", () => {
  const s = saml({ retter: { a: 1 }, noter: { a: "min" }, planer: [{ tid: 1, retter: ["a"], personer: 4 }] }, { retter: { a: 9, b: 2 }, noter: { a: "din", b: "ny" }, planer: [{ tid: 2, retter: ["a"], personer: 4 }, { tid: 3, retter: ["b"], personer: 4 }] });
  assert.deepEqual(s.retter, { a: 1, b: 2 }); assert.equal(s.noter.a, "min\ndin"); assert.equal(s.noter.b, "ny"); assert.deepEqual(s.planer.map((p) => p.tid), [3, 1]);
});
