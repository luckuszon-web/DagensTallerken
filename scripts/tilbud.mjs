// Læser en liste med tilbud, genkender varerne og skriver src/_data/tilbud.json, som madplanen bruger.
// Kør: npm run tilbud -- <fil.json> [--eksempel]
// Filen er en liste af { butik, navn, pris, foer?, maengde?, fra?, til? }. Datoer skrives 2026-12-29.
// Den rigtige kilde kobles på her, når der er en aftale: hent listen i dette format, og resten virker uændret.
import fs from "node:fs";
import { genkend, varer } from "./varer.mjs";

export function omsaet(raa) {
  const tilbud = [], sprunget = [], dato = /^\d{4}-\d{2}-\d{2}$/;
  for (const t of raa) {
    const vare = genkend(t.navn ?? ""), v = varer.find((x) => x.id === vare);
    const fejl = !t.butik ? "mangler butik" : !(t.pris > 0) ? "mangler pris" : !v || ["vand", "krydderi"].includes(v.afdeling) ? "ikke en vare til madplanen" : v.samlet ? "for bred en varegruppe til at love et match" : [t.fra, t.til].some((d) => d && !dato.test(d)) ? "ugyldig dato" : null;
    if (fejl) { sprunget.push(`${t.navn}: ${fejl}`); continue; }
    tilbud.push({ butik: t.butik, navn: t.navn, vare, pris: t.pris, ...(t.foer > t.pris ? { foer: t.foer } : {}), ...(t.maengde ? { maengde: t.maengde } : {}), ...(t.fra ? { fra: t.fra } : {}), ...(t.til ? { til: t.til } : {}) });
  }
  return { tilbud, sprunget };
}

if (import.meta.url === `file://${process.argv[1]}`) {
  const fil = process.argv[2], eksempel = process.argv.includes("--eksempel");
  if (!fil) { console.error("Angiv en fil med tilbud."); process.exit(1); }
  const { tilbud, sprunget } = omsaet(JSON.parse(fs.readFileSync(fil, "utf8")));
  if (!tilbud.length) { console.error("Ingen brugbare tilbud. Den gamle fil er beholdt."); process.exit(1); }
  fs.writeFileSync("src/_data/tilbud.json", `{\n  "eksempel": ${eksempel},\n  "hentet": "${new Date().toISOString().slice(0, 10)}",\n  "tilbud": [\n${tilbud.map((t) => "    " + JSON.stringify(t)).join(",\n")}\n  ]\n}\n`);
  sprunget.forEach((s) => console.log("Sprunget over  " + s));
  console.log(`${tilbud.length} tilbud skrevet, ${sprunget.length} sprunget over.`);
}
