import test from "node:test";
import assert from "node:assert/strict";
import { delTider, ur } from "../src/assets/js/tid.js";
const t = (s) => delTider(s).filter((d) => d.sekunder).map((d) => d.sekunder);
test("finder tider og bruger den korteste ved et interval", () => {
  for (const [s, svar] of [["Bag i 20-25 minutter.", [1200]], ["Kog ca. 18-20 min. ved svag varme", [1080]], ["i ½ time", [1800]], ["1-1½ time", [3600]], ["1 1/2 time", [5400]], ["1½ time", [5400]], ["en halv time", [1800]], ["halvanden time", [5400]], ["1 time og 20 minutter", [4800]], ["5 minutter på hver side, og så 10 minutter", [300, 600]], ["et kvarter", [900]], ["30 sekunder", [30]], ["ca 4 til 5 minutter", [240]], ["ét minut", [60]], ["en halv times tid", [1800]], ["et kvarters tid", [900]], ["Lad kødet hvile 10 minutter, før du skærer", [600]], ["lad det hvile 5 minutter inden du skærer", [300]]]) assert.deepEqual(t(s), svar, s);
});
test("laver ikke ure af det, der ikke er en tid", () => {
  for (const s of ["et par minutter", "få minutter", "Vend hvert 10. minut", "hver 5 minutter", "Tag kødet ud af køleskabet 1 time før stegning", "Tag smørret ud ½ time inden", "200 g smør og 1 dl mel", "4 minimajs", "ved 200 grader"]) assert.deepEqual(t(s), [], s);
});
test("teksten er uændret, når stykkerne samles", () => { const s = "Bag 20-25 minutter, og lad hvile 5 min."; assert.equal(delTider(s).map((d) => d.tekst).join(""), s); });
test("viser tiden", () => { assert.equal(ur(65), "1:05"); assert.equal(ur(3661), "1:01:01"); assert.equal(ur(-3), "0:00"); });
