import { HtmlBasePlugin } from "@11ty/eleventy";
import markdownIt from "markdown-it";
import fs from "node:fs";
import { PROEVE, ALLE } from "./proeve.mjs";
import { dagensNummer } from "./src/assets/js/dagens.js";

const billeder = JSON.parse(fs.readFileSync("src/_data/billeder.json", "utf8"));
const emner = JSON.parse(fs.readFileSync("src/_data/emnenavne.json", "utf8"));
// Retter, der kan være dagens forslag: aftensmad med fuld opskrift, og ikke bundet til jul eller grillsæson.
const mulige = (liste) => liste.filter(({ data: d }) => d.type === "opskrift" && d.ingredienser && d.kategorier.includes("aftensmad") && ![...d.kategorier, ...(d.emner ?? [])].some((x) => ["grill", "sommer", "jul"].includes(x)));
const md = markdownIt({ html: true, linkify: false, typographer: false });

export default function (cfg) {
  cfg.addPlugin(HtmlBasePlugin);
  cfg.setLibrary("md", md);
  cfg.addPassthroughCopy({ "src/assets": "assets", "src/favicon.svg": "favicon.svg" });

  cfg.addFilter("absoluteUrl", (sti, base) => new URL(sti, base).href);
  cfg.addFilter("isoDate", (d) => new Date(d).toISOString().slice(0, 10));
  cfg.addFilter("dansk", (d) => new Date(d).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }));
  cfg.addFilter("json", (v) => JSON.stringify(v).replace(/</g, "\\u003c"));
  cfg.addFilter("md", (s) => md.render(s ?? ""));
  cfg.addFilter("lille", (fil) => fil.replace(/\.webp$/, "-480.webp"));
  cfg.addFilter("bredde", (fil) => billeder[fil]?.[0] ?? 610);
  cfg.addFilter("hoejde", (fil) => billeder[fil]?.[1] ?? 610);
  cfg.addFilter("kort", (s, n = 155) => (s = (s ?? "").trim()).length <= n ? s : s.slice(0, n).replace(/[\s,.;:]+\S*$/, "") + "…");
  cfg.addFilter("iKategori", (liste, slug) => liste.filter((p) => p.data.kategorier?.includes(slug)));
  cfg.addFilter("medSlug", (liste, slugs) => slugs.map((s) => liste.find((p) => p.fileSlug === s)).filter(Boolean));
  cfg.addFilter("medEmner", (liste, emner) => liste.filter((p) => p.data.emner?.some((e) => emner.includes(e))));

  cfg.addFilter("typen", (liste, type) => liste.filter((p) => p.data.type === type));
  cfg.addFilter("tal", (n) => Number(n).toLocaleString("da-DK", { maximumFractionDigits: 1 }));
  cfg.addFilter("hovedkategori", (slugs, katalog) => slugs.map((s) => katalog[s]).find((k) => k && !k.under));
  cfg.addFilter("dagens", (liste) => { const m = mulige(liste); return m[dagensNummer(m.length)]; });
  // Mærkater, som filtrene på oversigtssiden slår op i.
  cfg.addFilter("filtertegn", ({ data: { kategorier = [], emner = [] } }, f) => [
    ...(kategorier.includes("30-minutter") ? ["tid:30"] : []),
    ...f.type.filter((t) => kategorier.includes(t)).map((t) => `type:${t}`),
    ...["raavare", "behov"].flatMap((g) => f[g].filter((x) => x.emner.some((e) => emner.includes(e))).map((x) => `${g}:${x.id}`)),
  ].join(" "));

  // JSON-LD
  cfg.addFilter("stiSchema", (stier, titel, url, base) => ({ "@context": "https://schema.org", "@type": "BreadcrumbList",
    itemListElement: [{ navn: "Forside", url: "/" }, ...stier, { navn: titel, url }].map((s, i) => ({ "@type": "ListItem", position: i + 1, name: s.navn, item: new URL(s.url, base).href })) }));
  cfg.addFilter("opskriftSchema", (slug, alle, site) => {
    const { data: d } = alle.find((p) => p.fileSlug === slug), url = new URL(`/${slug}/`, site.url).href;
    return { "@context": "https://schema.org", "@type": "Recipe", name: d.title, description: d.resume, url, inLanguage: "da-DK",
      image: [new URL(d.billede.fil, site.url).href], author: { "@type": "Organization", name: site.name, url: site.url + "/" },
      datePublished: new Date(d.dato).toISOString().slice(0, 10), dateModified: new Date(d.opdateret).toISOString().slice(0, 10),
      recipeYield: d.portioner ? `${d.portioner} ${d.portionsenhed}` : undefined, keywords: (d.emner ?? []).map((e) => emner[e] ?? e).join(", ") || undefined,
      recipeIngredient: d.ingredienser.flatMap((g) => g.punkter.map((i) => [i.maengde, i.enhed, i.navn, i.note && `(${i.note})`].filter(Boolean).join(" "))),
      recipeInstructions: d.fremgangsmaade.flatMap((g) => g.trin.map((t) => ({ "@type": "HowToStep", text: t }))),
      aggregateRating: d.bedoemmelse ? { "@type": "AggregateRating", ratingValue: d.bedoemmelse.snit, ratingCount: d.bedoemmelse.antal } : undefined };
  });

  // Lignende opskrifter: flest fælles emner og kategorier. Sjældne emner tæller mest.
  let vaegt;
  cfg.addFilter("lignende", (alle, slug, antal = 4) => {
    const tegn = (p) => [...(p.data.emner ?? []), ...(p.data.kategorier ?? [])];
    vaegt ??= alle.reduce((m, p) => (tegn(p).forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)), m), new Map());
    const her = new Set(tegn(alle.find((p) => p.fileSlug === slug)));
    return alle.filter((p) => p.fileSlug !== slug && p.data.type === "opskrift")
      .map((p) => [tegn(p).reduce((s, t) => s + (her.has(t) ? 1 / Math.sqrt(vaegt.get(t)) : 0), 0), p])
      .sort((a, b) => b[0] - a[0]).slice(0, antal).map(([, p]) => p);
  });

  // [[slug]] i brødteksten bliver til et kort, der henviser til en anden opskrift.
  cfg.addFilter("henvisninger", (html, alle) => html.replace(/<p>((?:\s*\[\[[^\]]+\]\]\s*)+)<\/p>/g, (_, s) => [...s.matchAll(/\[\[([^\]]+)\]\]/g)].map(([, slug]) => {
    const p = alle.find((x) => x.fileSlug === slug);
    return p ? `<a class="henvisning" href="/${slug}/"><img src="${p.data.billede.fil.replace(/\.webp$/, "-480.webp")}" alt="" width="96" height="96" loading="lazy"><span>${p.data.title}</span></a>` : "";
  }).join("")).replace(/<img (?![^>]*width=)src="([^"]+)"/g, (hel, src) => billeder[src] ? `<img width="${billeder[src][0]}" height="${billeder[src][1]}" src="${src}"` : hel));

  // Søgeindeks: [slug, titel, klar på 30 minutter, kan være dagens forslag, søgeord]
  cfg.addFilter("soegeindeks", (alle) => {
    const m = new Set(mulige(alle));
    return { bygget: ALLE ? null : PROEVE, retter: alle.map((p) => [p.fileSlug, p.data.title, Number(p.data.kategorier.includes("30-minutter")), Number(m.has(p)),
      [...new Set([...(p.data.emner ?? []).map((e) => emner[e] ?? e), ...(p.data.ingredienser ?? []).flatMap((g) => g.punkter.map((i) => i.navn))].join(" ").toLowerCase().match(/[a-zæøåéè]{3,}/g) ?? [])].join(" ")]) };
  });

  cfg.addCollection("opskrifter", (api) => api.getFilteredByGlob("src/opskrifter/*.md").sort((a, b) => b.data.dato - a.data.dato || a.fileSlug.localeCompare(b.fileSlug)));

  // Så længe kun prøvesiderne er bygget, peger alle andre interne links på den nuværende side.
  cfg.addTransform("proevelinks", function (html) {
    if (ALLE || !String(this.page.outputPath).endsWith(".html")) return html;
    return html.replace(/(<a\b[^>]*?\bhref=")(\/[^"#?]*)/g, (hel, foer, sti) => (PROEVE.includes(sti) ? hel : `${foer}https://dagenstallerken.dk${sti}`));
  });

  return { dir: { input: "src", output: "_site" }, templateFormats: ["njk", "md"], markdownTemplateEngine: false };
}
