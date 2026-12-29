// Finder de viderestillinger, som den gamle side bruger i dag, og gemmer dem i src/_data/gamleadresser.json.
// Kilder: interne links i opskrifterne og WordPress' egne gamle adresser. Skal køres, før den gamle side lukkes.
import fs from "node:fs";
const FIL = "src/_data/gamleadresser.json", kendte = fs.existsSync(FIL) ? JSON.parse(fs.readFileSync(FIL, "utf8")) : {};
const tekst = fs.readdirSync("src/opskrifter").filter((f) => f.endsWith(".md")).map((f) => fs.readFileSync("src/opskrifter/" + f, "utf8")).join("\n") + fs.readFileSync("src/_data/sidetekster.json", "utf8").replace(/\\n/g, "\n");
const links = new Set([...tekst.matchAll(/\]\((\/[^)#?\s]*)/g), ...tekst.matchAll(/href="(\/[^"#?]*)"/g)].map((m) => m[1]).concat([...tekst.matchAll(/\[\[([^\]]+)\]\]/g)].map((m) => `/${m[1]}/`)));
const findes = (s) => fs.existsSync(`_site${s}`) && (!s.endsWith("/") || fs.existsSync(`_site${s}index.html`));
const koe = [...links].filter((s) => !findes(s) && !kendte[s] && !s.startsWith("/tag/") && !s.startsWith("/category/") && !s.startsWith("/wp-content/")), doede = [];
console.log(`${koe.length} ukendte adresser`);
await Promise.all(Array.from({ length: 5 }, async () => {
  for (let s; (s = koe.shift()); ) for (let i = 1; i <= 3; i++) try {
    const r = await fetch("https://dagenstallerken.dk" + s, { method: "HEAD", signal: AbortSignal.timeout(20000) }), til = new URL(r.url);
    if (r.status >= 500 || r.status === 429) throw new Error(r.status);
    if (r.ok && til.hostname === "dagenstallerken.dk" && til.pathname !== s) kendte[s] = til.pathname; else doede.push(`${r.status} ${s}`);
    break;
  } catch (e) { if (i === 3) doede.push(`${e.message} ${s}`); else await new Promise((r) => setTimeout(r, 1000 * i)); }
}));
fs.writeFileSync(FIL, JSON.stringify(Object.fromEntries(Object.entries(kendte).sort()), null, 1) + "\n");
console.log(`${Object.keys(kendte).length} viderestillinger gemt. Uden ny adresse: ${doede.join(", ") || "ingen"}`);
console.log("Peger på en side, der ikke findes:", Object.entries(kendte).filter(([, t]) => !findes(t)).map((x) => x.join(" > ")).join(", ") || "ingen");
