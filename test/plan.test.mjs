import test from "node:test";
import assert from "node:assert/strict";
import { aktive, bedste, deltes, fraLink, indkoeb, lavPlan, tilLink } from "../src/assets/js/plan.js";
import { genkend } from "../scripts/varer.mjs";
import { omsaet } from "../scripts/tilbud.mjs";

const varer = { kylling: { navn: "Kylling", afdeling: "koed", vaegt: 3, koed: "kylling" }, okse: { navn: "Oksekød", afdeling: "koed", vaegt: 3, koed: "okse" }, kaal: { navn: "Spidskål", afdeling: "groent", vaegt: 2 }, olie: { navn: "Olie", afdeling: "kolonial", vaegt: 0, basis: true }, vand: { navn: "Vand", afdeling: "vand", vaegt: 0 }, urt: { navn: "Andre krydderier", afdeling: "krydderi", vaegt: 0, samlet: true } };
const afdelinger = { groent: "Grønt", koed: "Kød", kolonial: "Kolonial", krydderi: "Krydderier", andet: "Andet" };
const ret = (s, i, k = [], mere = {}) => ({ s, t: s, p: 4, k, i, ...mere });
const K = ["kylling", "500", "g", "kylling", 0], O = ["okse", "1", "kg", "oksekød", 0], S = ["kaal", "1", "", "spidskål", 0];
const retter = [ret("k1", [K]), ret("k2", [K, S]), ret("k3", [K]), ret("o1", [O], ["behov:boern"]), ret("o2", [O, S]), ret("s1", [S], ["type:vegetarisk"]), ret("jul", [O], [], { saeson: "jul" })];
const tilbud = [{ butik: "A", vare: "kylling", pris: 30, foer: 50 }, { butik: "B", vare: "kaal", pris: 8, til: "2026-05-10" }];
const lav = (x = {}) => lavPlan({ retter, varer, tilbud, pladser: [null, null, null], dato: "2026-05-04", ...x });
const navne = (p) => p.map((x) => x?.ret.s ?? null);

test("genkender varer og lader det mest præcise navn vinde", () => {
  for (const [tekst, vare] of [["fintsnittet spidskål", "spidskaal"], ["hakket kylling", "hakket-kylling"], ["hønseboullionterning", "bouillon"], ["olie til stegning af kylling", "olie"], ["hakket kalv/flæsk", "kalv-og-flaesk"], ["cayennepeber eller stødt chili", "chilipulver"], ["væde fra flæskestegen", "vand"], ["Kyllingebrystfilet", "kyllingebryst"], ["peberfrugt", "peberfrugt"], ["friskkværnet peber", "salt"], ["flødeost", "floedeost"], ["toiletpapir", undefined]]) assert.equal(genkend(tekst), vare, tekst);
});
test("tilbud uden pris, uden kendt vare eller med for bred gruppe springes over", () => {
  const { tilbud: t, sprunget } = omsaet([{ butik: "A", navn: "Spidskål", pris: 10 }, { butik: "A", navn: "Toiletpapir", pris: 10 }, { butik: "A", navn: "Squash" }, { butik: "A", navn: "Oksekød", pris: 60 }]);
  assert.deepEqual(t.map((x) => x.vare), ["spidskaal"]); assert.equal(sprunget.length, 3);
});
test("udløbne, kommende og fravalgte tilbud tæller ikke", () => {
  assert.equal(aktive(tilbud, "2026-05-10").length, 2); assert.equal(aktive(tilbud, "2026-05-11").length, 1);
  assert.equal(aktive([{ fra: "2026-06-01" }], "2026-05-11").length, 0); assert.deepEqual(aktive(tilbud, "2026-05-01", ["B"]).map((t) => t.vare), ["kaal"]);
});
test("det bedste tilbud på en vare vinder", () => assert.equal(bedste([{ vare: "x", pris: 40, foer: 50 }, { vare: "x", pris: 25, foer: 50 }]).get("x").pris, 25));
test("retter på tilbud vælges, men højst to med samme kød og ingen dubletter", () => {
  for (let froe = 1; froe < 60; froe++) {
    const p = lav({ froe }), n = navne(p);
    assert.ok(n.includes("k2")); assert.equal(n.filter((s) => s.startsWith("k")).length, 2); assert.equal(new Set(n).size, 3); assert.ok(!n.includes("jul"));
  }
});
test("ønsker er krav, og manglende retter giver tomme pladser", () => assert.deepEqual(navne(lav({ oensker: ["behov:boern"] })), ["o1", null, null]));
test("låste retter bliver stående på deres plads", () => assert.equal(navne(lav({ pladser: [null, "o1", null] }))[1], "o1"));
test("en vare, der skal med, kommer med", () => { for (let froe = 1; froe < 30; froe++) assert.ok(lav({ froe, pladser: ["k1", "k3", null], skal: ["kaal"] })[2].tilbud.some((t) => t.vare === "kaal")); });
test("virker uden tilbud og kan bytte til en ny ret", () => { const n = navne(lav({ tilbud: [], undgaa: ["k1", "k2", "k3"] })); assert.ok(n.every(Boolean)); assert.ok(!n.some((s) => s.startsWith("k"))); });
test("finder varer, der deles mellem aftener", () => assert.deepEqual(deltes(lav({ pladser: ["k1", "k2", "o1"] }), varer), [{ vare: "kylling", aftener: [0, 1] }]));
test("indkøbssedlen lægger sammen, omregner og taber intet", () => {
  const p = [ret("a", [K, S, ["olie", "1", "spsk", "olie", 0], ["", "", "", "suppe", 0], ["vand", "1", "l", "vand", 0], ["urt", "1", "tsk", "kardemomme", 0]]), ret("b", [["kylling", "½", "kg", "kylling", 0], ["kaal", "200", "g", "spidskål", 0], ["olie", "3", "tsk", "olie", 0], ["urt", "2-3", "", "nelliker", 1]])].map((r) => ({ ret: r, tilbud: r.i.some(([v]) => v === "kylling") ? [tilbud[0]] : [] }));
  const g = Object.fromEntries(indkoeb(p, { varer, afdelinger, personer: 8 }).map((x) => [x.titel, x.linjer.map((l) => `${l.navn}: ${l.maengde}`)]));
  assert.deepEqual(g, { "Tilbud i A": ["Kylling: 2 kg"], Grønt: ["Spidskål: 2 stk + 400 g"], Krydderier: ["Kardemomme: 2 tsk", "Nelliker: 6 stk"], Andet: ["Suppe: "], "Har du nok hjemme?": ["Olie: 4 spsk"] });
});
test("delelinket kan læses igen, og ukendte retter ignoreres", () => {
  const p = lav(), l = fraLink(tilLink(p, 6), retter);
  assert.deepEqual(l, { retter: navne(p), personer: 6 }); assert.equal(fraLink("?retter=findes-ikke", retter), null); assert.equal(fraLink("?retter=k1&personer=999", retter).personer, 4);
});
