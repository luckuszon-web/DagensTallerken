// Genkender en vare i en ingrediens eller et tilbud ud fra src/_data/varer.json. Det længste søgeord vinder.
import fs from "node:fs";
export const { varer, afdelinger } = JSON.parse(fs.readFileSync("src/_data/varer.json", "utf8"));
const ren = (s) => s.toLowerCase().replace(/é|è/g, "e").replace(/\([^)]*\)/g, " ").replace(/\*/g, "").replace(/[^a-zæøå0-9% ]+/g, " ").replace(/\s+/g, " ").trim();
const soegeord = varer.flatMap((v) => v.ord.map((o) => ({ id: v.id, ord: ren(o.replace("$", "")), helt: /[$ ]$/.test(o) }))).sort((a, b) => b.ord.length - a.ord.length);
const find = (tekst) => { const t = ` ${tekst} `; return soegeord.find(({ ord, helt }) => t.includes(` ${ord}${helt ? " " : ""}`))?.id; };
// Først den vare, teksten begynder med. "Olie til stegning af kylling" er olie, og "soya eller salt" er soya.
export const genkend = (tekst) => {
  const uden = tekst.replace(/\([^)]*\)/g, " ");
  for (const del of uden.split(/[,;\/]| - |\s(?:eller|til|fra|med|samt|fx|på|plus)\s/i)) { const id = find(ren(del)); if (id) return id; }
  return find(ren(tekst));
};
