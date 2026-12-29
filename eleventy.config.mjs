import { HtmlBasePlugin } from "@11ty/eleventy";
import markdownIt from "markdown-it";
import fs from "node:fs";
import viderestillinger from "./src/_data/viderestillinger.js";
import { findSvar } from "./scripts/svar.mjs";
import { afdelinger, genkend, varer } from "./scripts/varer.mjs";
import { dagensNummer } from "./src/assets/js/dagens.js";

const billeder = JSON.parse(fs.readFileSync("src/_data/billeder.json", "utf8"));
const gamle = JSON.parse(fs.readFileSync("src/_data/gamleadresser.json", "utf8")), nyAdresse = new Map(viderestillinger.filter(([fra]) => !/[*:]/.test(fra)));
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
  // En kategori med samme id som et filter med fast liste (proteinrig) får retterne derfra.
  const faste = Object.fromEntries(JSON.parse(fs.readFileSync("src/_data/filtre.json", "utf8")).behov.filter((x) => x.retter).map((x) => [x.id, x.retter]));
  cfg.addFilter("iKategori", (liste, slug) => liste.filter((p) => faste[slug] ? faste[slug].includes(p.fileSlug) : p.data.kategorier?.includes(slug)));
  cfg.addFilter("medSlug", (liste, slugs) => slugs.map((s) => liste.find((p) => p.fileSlug === s)).filter(Boolean));
  cfg.addFilter("medEmner", (liste, emner) => liste.filter((p) => p.data.emner?.some((e) => emner.includes(e))));

  cfg.addFilter("typen", (liste, type) => liste.filter((p) => p.data.type === type));
  cfg.addFilter("tal", (n) => Number(n).toLocaleString("da-DK", { maximumFractionDigits: 1 }));
  cfg.addFilter("hovedkategori", (slugs, katalog) => slugs.map((s) => katalog[s]).find((k) => k && !k.under));
  cfg.addFilter("dagens", (liste) => { const m = mulige(liste); return m[dagensNummer(m.length)]; });
  // Et filter rammer enten på emner eller på en fast liste af retter ("retter" i filtre.json, fx protein, som er skønnet med scripts/protein.mjs).
  const rammer = (x, p) => x.retter ? x.retter.includes(p.fileSlug) : x.emner.some((e) => (p.data.emner ?? []).includes(e));
  // Mærkater, som filtrene på oversigtssiden slår op i.
  cfg.addFilter("filtertegn", (p, f, under = [], medEmner, { kategorier = [], emner = [] } = p.data) => [
    ...(kategorier.includes("30-minutter") ? ["tid:30"] : []),
    ...under.filter((u) => kategorier.includes(u.slug)).map((u) => `type:${u.slug}`),
    ...["raavare", "behov"].flatMap((g) => f[g].filter((x) => rammer(x, p)).map((x) => `${g}:${x.id}`)),
    ...(medEmner ? emner.map((e) => `emne:${e}`) : []),
  ].join(" "));
  // Kun de valg, der kan skille retterne på netop denne oversigt.
  cfg.addFilter("filtervalg", (retter, f, under) => {
    const ukendt = f.behov.flatMap((x) => x.retter ?? []).find((s) => !fs.existsSync(`src/opskrifter/${s}.md`));
    if (ukendt) throw new Error(`filtre.json: retten "${ukendt}" findes ikke`);
    const skiller = (test) => { const n = retter.filter(test).length; return n > 0 && n < retter.length; }, kat = (slug) => skiller((p) => (p.data.kategorier ?? []).includes(slug));
    return { tid: kat("30-minutter"), type: under.filter((u) => u.slug !== "30-minutter" && kat(u.slug)),
      ...Object.fromEntries(["raavare", "behov"].map((g) => [g, f[g].filter((x) => skiller((p) => rammer(x, p)))])) };
  });
  cfg.addFilter("brugteEmner", (retter) => [...new Set(retter.flatMap((p) => p.data.emner ?? []))].map((e) => { const n = emner[e] ?? e; return { id: e, navn: n[0].toUpperCase() + n.slice(1) }; }).sort((a, b) => a.navn.localeCompare(b.navn, "da")));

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
  // Links til gamle adresser peger direkte på den nye. Er siden væk, beholdes kun teksten.
  const retLinks = (html) => html.replace(/<a href="(\/[^"#?]*)([^"]*)"[^>]*>(.*?)<\/a>/gs, (hel, sti, rest, indre) => {
    const emne = sti.match(/^\/tag\/([^/]+)/)?.[1], til = emne ? `/alle-opskrifter/?emne=${emne}` : nyAdresse.get(sti);
    return gamle[sti] === null || gamle[decodeURI(sti)] === null ? indre : til ? `<a href="${til}${emne ? "" : rest}">${indre}</a>` : hel;
  });
  cfg.addFilter("retLinks", retLinks);
  cfg.addFilter("henvisninger", (html, alle) => retLinks(html).replace(/<p>((?:\s*\[\[[^\]]+\]\]\s*)+)<\/p>/g, (_, s) => [...s.matchAll(/\[\[([^\]]+)\]\]/g)].map(([, s]) => {
    const slug = (nyAdresse.get(`/${s}/`) ?? s).replaceAll("/", "");
    const p = alle.find((x) => x.fileSlug === slug);
    return p ? `<a class="henvisning" href="/${slug}/"><img src="${p.data.billede.fil.replace(/\.webp$/, "-480.webp")}" alt="" width="96" height="96" loading="lazy"><span>${p.data.title}</span></a>` : "";
  }).join("")).replace(/<figure><img src="([^"]+)".*?<\/figure>/gs, (hel, src) => (billeder[src] ? hel : "")).replace(/<img (?![^>]*width=)src="([^"]+)"/g, (hel, src) => billeder[src] ? `<img width="${billeder[src][0]}" height="${billeder[src][1]}" src="${src}"` : hel));

  // Søgeindeks: [slug, titel, klar på 30 minutter, kan være dagens forslag, søgeord]
  cfg.addFilter("soegeindeks", (alle) => {
    const m = new Set(mulige(alle));
    return { retter: alle.map((p) => [p.fileSlug, p.data.title, Number(p.data.kategorier.includes("30-minutter")), Number(m.has(p)),
      [...new Set([...(p.data.emner ?? []).map((e) => emner[e] ?? e), ...(p.data.ingredienser ?? []).flatMap((g) => g.punkter.map((i) => i.navn))].join(" ").toLowerCase().match(/[a-zæøåéè]{3,}/g) ?? [])].join(" ")]) };
  });

  // Madplanen: aftensmad med opskrift til et antal personer. Hver ingrediens er [vare, mængde, enhed, tekst, evt.].
  const ENHED = /^(?:lille |stor |stort |store |små )?(dåser?|poser?|bundt(?:er)?|glas|pakker?|bakker?|kugler?|fed|håndfulde?|kartoner?|flasker?|ruder?)\s+/i;
  cfg.addFilter("madplandata", (alle, filtre, katalog) => {
    const typer = filtre.type.map((slug) => ({ slug, navn: katalog[slug].navn }));
    const retter = alle.filter(({ data: d }) => d.type === "opskrift" && d.ingredienser && d.kategorier.includes("aftensmad") && d.portioner && /^person/i.test(d.portionsenhed)).map((p) => {
      const { data: d } = p, i = d.ingredienser.flatMap((g) => g.punkter).map(({ maengde = "", enhed = "", navn }) => {
        const vare = genkend(navn), evt = /^\s*(evt|eventuelt)\b/i.test(navn), e = !enhed && maengde && navn.match(ENHED);
        return [vare ?? "", maengde, e ? e[1].toLowerCase() : enhed, (e ? navn.replace(e[0], "") : navn).replace(/\*/g, "").replace(/^\s*(evt\.?|eventuelt)\s+/i, "").trim(), Number(evt)];
      });
      const jul = [...d.kategorier, ...(d.emner ?? [])].includes("jul"), sommer = [...d.kategorier, ...(d.emner ?? [])].some((x) => ["grill", "sommer"].includes(x));
      return { s: p.fileSlug, t: d.title, p: d.portioner, k: cfg.getFilter("filtertegn")(p, filtre, typer).split(" ").filter(Boolean), ...(jul ? { saeson: "jul" } : sommer ? { saeson: "sommer" } : {}), i };
    // Tilbehør uden kød, fisk eller grønt som bærende råvare er ikke en middag i sig selv.
    }).filter((r) => r.i.some(([v]) => (varer.find((x) => x.id === v)?.vaegt ?? 0) === 3) || r.k.includes("type:vegetarisk"));
    return { afdelinger, varer: Object.fromEntries(varer.map(({ id, ord, ...v }) => [id, v])), retter };
  });

  // FAQ: svar om mad hentes fra opskriften, og antal tælles, når siden bygges. Mangler et svar efter en ny import, stopper bygningen.
  const faqSvar = (faq, alle, site) => {
    const mad = alle.filter((p) => p.data.type === "opskrift"), i = (...k) => mad.filter((p) => k.every((x) => p.data.kategorier.includes(x))).length;
    const tal = { opskrifter: mad.length, aftensmad: i("aftensmad"), hurtige: i("aftensmad", "30-minutter"), vegetariske: i("aftensmad", "vegetarisk"), mail: site.email };
    return faq.map((g) => ({ ...g, svar: g.svar.map(({ q, svar, kort, opskrift, fra }) => {
      const p = opskrift && alle.find((x) => x.fileSlug === opskrift), t = opskrift ? p && findSvar(p.rawInput, fra) : svar.replace(/\{(\w+)\}/g, (_, n) => tal[n]);
      if (!t) throw new Error(`FAQ: svaret på "${fra}" findes ikke i ${opskrift}`);
      // Det korte svar må kun bruge tal, som også står i opskriften.
      if (kort?.match(/\d+/g)?.some((n) => !t.match(/\d+/g)?.includes(n))) throw new Error(`FAQ: tallene i det korte svar på "${q}" står ikke i ${opskrift}`);
      return { q, html: retLinks(md.render(kort ? `**${kort}**\n\n${t.replace(/^Ja, (.)/, (_, b) => b.toUpperCase())}` : t)), kilde: p && { titel: p.data.title, url: `/${opskrift}/` } };
    }) }));
  };
  cfg.addFilter("faqSvar", faqSvar);
  const ren = (html) => html.replace(/<\/(p|li|h\d)>/g, " ").replace(/<[^>]+>/g, "").replace(/&quot;/g, '"').replace(/&amp;/g, "&").replace(/\s+/g, " ").trim();
  cfg.addFilter("rentekst", ren);
  cfg.addFilter("faqSchema", (grupper, url, site) => ({ "@context": "https://schema.org", "@type": "FAQPage", url: new URL(url, site.url).href, name: "Spørgsmål og svar", inLanguage: "da-DK", publisher: { "@type": "Organization", name: site.name, url: `${site.url}/` },
    mainEntity: grupper.flatMap((g) => g.svar.map((s) => ({ "@type": "Question", name: s.q, acceptedAnswer: { "@type": "Answer", text: ren(s.html), ...(s.kilde && { url: new URL(s.kilde.url, site.url).href }) } }))) }));

  // Tøm køleskabet: [adresse, titel, mærker, varer]. En vare er et nummer i listen, eller forfatterens tekst, når den er ukendt eller hører til en bred gruppe.
  cfg.addFilter("koeleskabsdata", (alle) => {
    const liste = varer.filter((v) => v.afdeling !== "vand"), nr = new Map(liste.map((v, i) => [v.id, i])), kort = (t) => t.replace(/\*/g, "").split(/[,(]|\s(?:eller|til|samt|fra)\s/)[0].trim().toLowerCase();
    return { varer: liste.map(({ id, navn, vaegt, basis, afdeling, ord }) => ({ id, navn, vaegt, basis: Number(basis || afdeling === "krydderi"), ord })),
      retter: alle.filter(({ data: d }) => d.type === "opskrift" && d.ingredienser).map((p) => {
        const set = new Map();
        for (const { navn } of p.data.ingredienser.flatMap((g) => g.punkter)) {
          if (/^\s*(evt|eventuelt)\b/i.test(navn)) continue;
          const id = genkend(navn), v = varer.find((x) => x.id === id);
          if (v?.afdeling === "vand") continue;
          if (!v) set.set(kort(navn), kort(navn)); else if (v.samlet) set.set(`${id}:${kort(navn)}`, [nr.get(id), kort(navn)]); else set.set(id, nr.get(id));
        }
        return [p.fileSlug, p.data.title, Number(p.data.kategorier.includes("aftensmad")) + 2 * Number(p.data.kategorier.includes("30-minutter")), [...set.values()].filter((x) => x !== "")];
      }) };
  });

  cfg.addCollection("opskrifter", (api) => api.getFilteredByGlob("src/opskrifter/*.md").sort((a, b) => b.data.dato - a.data.dato || a.fileSlug.localeCompare(b.fileSlug)));

  return { dir: { input: "src", output: "_site" }, templateFormats: ["njk", "md"], markdownTemplateEngine: false };
}
