import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import { lavMatch } from "../src/assets/js/match.js";
const { varer } = JSON.parse(fs.readFileSync("src/_data/varer.json", "utf8")), n = (id) => varer.findIndex((v) => v.id === id);
const m = lavMatch({ varer, retter: [["a", "A", 1, [n("squash"), n("floede"), n("kyllingelaar"), n("olie")]], ["b", "B", 3, [n("squash"), n("pasta"), n("mozzarella")]], ["c", "C", 0, [n("squash")]], ["d", "D", 1, [n("laks"), "tartarsauce", [n("bulgur"), "perlebyg"]]]] });
test("forstår flere varer på én gang, brede ord og ukendte ord", () => {
  assert.deepEqual(m.laes("squash, fløde og spidskål"), { ids: ["squash", "floede", "spidskaal"], ukendt: [] });
  assert.deepEqual(m.laes("kylling, kvark"), { ids: ["kylling"], ukendt: ["kvark"] });
  assert.deepEqual(m.laes("squash fløde").ids, ["squash", "floede"]); assert.deepEqual(m.laes("hakket oksekød").ids, ["hakket-oksekoed"]);
  assert.deepEqual(m.laes("Frugt og bær").ids, ["frugt"]); assert.deepEqual(m.laes(" , ").ids, []);
});
test("flest brugte varer først, derefter færrest manglende", () => {
  const r = m.soeg(["squash", "floede", "kylling"]);
  assert.deepEqual(r.map((x) => x.slug), ["a", "c", "b"]); assert.deepEqual(r[0].brugt.sort(), ["fløde", "kylling", "squash"]); assert.deepEqual(r[0].mangler, []);
});
test("basisvarer kan regnes som manglende", () => assert.deepEqual(m.soeg(["squash", "floede", "kylling"], { udenBasis: true })[0].mangler, ["olie"]));
test("filtre og retter uden match", () => { assert.deepEqual(m.soeg(["squash"], { aftensmad: true, hurtig: true }).map((x) => x.slug), ["b"]); assert.deepEqual(m.soeg(["tofu"]), []); });
test("ukendte og brede ingredienser vises med forfatterens ord", () => assert.deepEqual(m.soeg(["fisk"], { udenBasis: true })[0].mangler, ["perlebyg", "tartarsauce"]));
