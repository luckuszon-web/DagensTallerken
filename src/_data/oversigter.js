// Alle oversigtssider: én pr. kategori i katalog.json plus "Alle opskrifter". Teksterne kommer fra den gamle side.
import fs from "node:fs";
const les = (f) => JSON.parse(fs.readFileSync(`src/_data/${f}.json`, "utf8"));
const katalog = les("katalog"), tekster = les("sidetekster"), egne = les("oversigtstekster");
// Et par sætninger står øverst, resten under opskrifterne.
const del = (md = "") => {
  const [foerste = "", ...rest] = md.split(/\n\n+/).filter((a, i, alle) => !(/^#/.test(a) && (!alle[i + 1] || /^#/.test(alle[i + 1])))); // overskrifter uden tekst droppes
  if (/^#/.test(foerste)) return { intro: "", mere: [foerste, ...rest].join("\n\n") };
  const ren = foerste.replace(/\[([^\]]+)\]\([^)]*\)/g, "$1").replace(/[*_\\]/g, "").replace(/\s+/g, " ").trim();
  let intro = ""; for (const s of ren.match(/.+?[.!?](?=\s|$)|.+$/g) ?? []) { if (intro && (intro + s).length > 210) break; intro += s; }
  return { intro: intro.trim(), mere: [ren.slice(intro.length).trim(), ...rest].filter(Boolean).join("\n\n") };
};
const side = (slug, k) => {
  const t = tekster[k.url] ?? {}, { intro, mere } = del(t.tekst), over = katalog[k.under];
  return { slug, url: k.url, titel: k.navn, metaTitle: t.metaTitle || `${k.navn} | Dagens tallerken`, description: t.description || intro, intro, mere,
    stier: slug === "alle" ? [] : [{ navn: "Alle opskrifter", url: "/alle-opskrifter/" }, ...(over ? [{ navn: over.navn, url: over.url }] : [])],
    under: Object.entries(katalog).filter(([, x]) => (slug === "alle" ? !x.under : x.under === slug)).map(([s, x]) => ({ slug: s, ...x })), ...egne[slug] };
};
export default [side("alle", { navn: "Alle opskrifter", url: "/alle-opskrifter/" }), ...Object.entries(katalog).map(([s, k]) => side(s, k))];
