// Hvilke ingredienser i aftensmaden kender varer.json ikke? Kør: node scripts/varer-rapport.mjs [vare]
import fs from "node:fs";
import matter from "gray-matter";
import { genkend } from "./varer.mjs";
const vis = process.argv[2], ukendt = new Map(), kendt = new Map(); let alle = 0, uden = 0;
for (const f of fs.readdirSync("src/opskrifter").filter((x) => x.endsWith(".md"))) {
  const { data: d } = matter.read(`src/opskrifter/${f}`);
  if (d.type !== "opskrift" || !d.kategorier.includes("aftensmad")) continue;
  for (const { navn } of (d.ingredienser ?? []).flatMap((g) => g.punkter)) {
    const id = genkend(navn); alle++; if (!id) uden++;
    const m = id ? kendt : ukendt, n = id ? `${id}: ${navn.toLowerCase()}` : navn; m.set(n, (m.get(n) ?? 0) + 1);
  }
}
if (vis) for (const n of [...kendt.keys()].sort()) { if (vis === "alle" || n.startsWith(`${vis}:`)) console.log(n); }
else { console.log(`${uden} af ${alle} linjer er ukendte (${(uden / alle * 100).toFixed(1)} %)`); console.log([...ukendt].sort((a, b) => b[1] - a[1]).map(([n, a]) => `${a} ${n}`).join("\n")); }
