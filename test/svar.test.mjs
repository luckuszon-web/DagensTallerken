import test from "node:test";
import assert from "node:assert/strict";
import { findSvar } from "../scripts/svar.mjs";
const t = "## Kan den fryses?\n\nJa, i 3 måneder.\n<figure><img src=\"a\"></figure>\n\n**Og gemmes?**  \nJa.\n\n### Andet\nNej.";
test("finder svaret og stopper ved næste overskrift", () => { assert.equal(findSvar(t, "Kan den fryses?"), "Ja, i 3 måneder."); assert.equal(findSvar(t, "Og gemmes?"), "Ja."); assert.equal(findSvar(t, "Findes ikke?"), null); });
