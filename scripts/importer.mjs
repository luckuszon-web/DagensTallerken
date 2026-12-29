// Henter alt indhold fra den gamle WordPress-side og laver én fil pr. opskrift i src/opskrifter/.
// Kan køres igen, så længe der stadig udgives i WordPress. Filerne overskrives, så ret ikke i dem før lanceringen.
//
//   npm run import                      brug gemte data i .cache/ (hentes første gang)
//   npm run import -- --frisk           hent alt på ny
//   npm run import -- --brodtekst=a,b   hent også billederne i brødteksten for disse opskrifter (eller "alle")
import fs from "node:fs";
import path from "node:path";
import * as cheerio from "cheerio";
import TurndownService from "turndown";
import sharp from "sharp";

const KILDE = "https://dagenstallerken.dk";
const CACHE = ".cache/wp", UD = "src/opskrifter", BILLEDER = "src/assets/img/opskrifter";
const arg = (n) => process.argv.find((a) => a === `--${n}` || a.startsWith(`--${n}=`));
const frisk = Boolean(arg("frisk"));
const brodtekst = (arg("brodtekst")?.split("=")[1] ?? "").split(",").filter(Boolean);
for (const d of [CACHE, ".cache/img", UD, BILLEDER]) fs.mkdirSync(d, { recursive: true });

// ---------- Hentning ----------
const pause = (ms) => new Promise((r) => setTimeout(r, ms));
async function hent(url, forsoeg = 5) {
  for (let i = 1; ; i++) {
    try {
      const r = await fetch(url, { signal: AbortSignal.timeout(30000) });
      if (r.ok) return r;
      if (r.status === 404 || i === forsoeg) throw Object.assign(new Error(`${r.status} ${url}`), { stop: true });
    } catch (e) { if (e.stop || i === forsoeg) throw e; }
    await pause(800 * i); // siden svarer indimellem med en fejlside, når den får mange kald
  }
}
async function parallelt(liste, antal, fn) {
  const koe = [...liste.entries()], ud = [];
  await Promise.all(Array.from({ length: antal }, async () => { for (let n; (n = koe.shift()); ) ud[n[0]] = await fn(n[1], n[0]); }));
  return ud;
}
async function wp(type, felter) {
  const fil = `${CACHE}/${type}.json`;
  if (!frisk && fs.existsSync(fil)) return JSON.parse(fs.readFileSync(fil, "utf8"));
  const url = (side) => `${KILDE}/wp-json/wp/v2/${type}?per_page=100&page=${side}${felter ? `&_fields=${felter}` : ""}`;
  const r1 = await hent(url(1)), sider = Number(r1.headers.get("x-wp-totalpages")), ialt = Number(r1.headers.get("x-wp-total"));
  const alle = [await r1.json(), ...(await parallelt(Array.from({ length: sider - 1 }, (_, i) => i + 2), 3, async (s) => (await hent(url(s))).json()))].flat();
  // Skjulte billeder tælles med i totalen, men udleveres ikke. De findes i stedet via opslaget selv.
  if (alle.length !== ialt && type !== "media") throw new Error(`${type}: hentede ${alle.length} af ${ialt}`);
  fs.writeFileSync(fil, JSON.stringify(alle));
  console.log(`hentet ${type}: ${alle.length}`);
  return alle;
}

const opslag = await wp("posts", "id,slug,link,date,modified,title,categories,tags,featured_media,content,yoast_head_json");
const kort = await wp("wprm_recipe", "id,recipe");
const kategorier = await wp("categories", "id,slug,name,parent,count"), emner = await wp("tags", "id,slug,name,count");
const medier = await wp("media", "id,source_url,alt_text");
const sider = await wp("pages", "id,slug,link,title,content,modified,yoast_head_json");
const kortId = new Map(kort.map((k) => [String(k.id), k.recipe]));
const katId = new Map(kategorier.map((k) => [k.id, k])), emneId = new Map(emner.map((k) => [k.id, k])), medieId = new Map(medier.map((m) => [m.id, m]));

// ---------- Tekst ----------
// Ejerens regel: ingen tankestreger mellem sætninger. "20 – 25" bliver til "20-25", ellers bruges komma.
const udenStreg = (s) => s.replace(/(\d)\s*[–—]\s*(?=\d)/g, "$1-").replace(/([.,:;!?])\s*[–—]\s+/g, "$1 ").replace(/\s+[–—]\s+/g, ", ").replace(/\s+[–—](?=\S)/g, ", ").replace(/(\p{L})[–—]\s+/gu, "$1, ").replace(/[–—]/g, "-");
const tekst = (html) => udenStreg(cheerio.load(`<i>${html ?? ""}</i>`, null, false)("i").first().text()
  .replace(/\[\/?(adjustable|timer)[^\]]*\]/g, "") // koder fra WP Recipe Maker, teksten imellem beholdes
  .replace(/\s+/g, " ").trim());
const lokalt = (href) => (href ?? "").replace(/^https?:\/\/(www\.)?dagenstallerken\.dk(?=\/|$)/, "") || "/";
const filnavn = (url) => decodeURIComponent(url.split("/").pop()).replace(/\.\w+$/, "").toLowerCase()
  .replace(/æ/g, "ae").replace(/ø/g, "oe").replace(/å/g, "aa").normalize("NFD").replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
const original = (url) => (url ?? "").replace(/^http:/, "https:").replace(/-\d+x\d+(@2x)?(?=\.\w+$)/, "");

const md = new TurndownService({ headingStyle: "atx", bulletListMarker: "-", emDelimiter: "*" });
md.keep(["table"]);
md.addRule("figur", { filter: "figure", replacement: (_, n) => `\n\n${n.outerHTML}\n\n` });

function brødtekst(html, slug, titel, billedjob) {
  const $ = cheerio.load(html, null, false);
  const pin = [];
  $("script,style,.crp_related,.wprm-recipe-container,.wprm-recipe-snippet,.wprm-recipe-jump,.wprm-recipe-print,[id^=wprm-recipe-container],.sharedaddy").remove();
  // Henvisning til en anden opskrift: gemmes som [[slug]] og vises som et kort.
  $(".wprm-recipe-roundup-item").each((_, e) => {
    const href = $(e).find("a[href]").first().attr("href");
    $(e).replaceWith(href ? `<p>[[${lokalt(href).replace(/^\/|\/$/g, "")}]]</p>` : "");
  });
  $("img").each((_, e) => {
    const $e = $(e), url = original($e.attr("data-src") ?? $e.attr("src")), navn = filnavn(url);
    const boks = $e.closest("figure, .wp-caption"), mål = boks.length ? boks : $e;
    if (/^data:/.test(url) || !url) return void mål.remove();
    if (/_p\d*\.\w+$/.test(url)) { pin.push(url); return void mål.remove(); } // højt Pinterest-billede
    const lille = Number($e.attr("width") || 999) <= 200;
    if (lille && $e.closest("p,li,td").find("a").length) return void $e.remove(); // miniature ved siden af et link
    const billedtekst = tekst(boks.find("figcaption, .wp-caption-text").html());
    const src = `/assets/img/opskrifter/${slug}/${navn}.webp`;
    billedjob.push({ url, src, slug });
    mål.replaceWith(`<figure><img src="${src}" alt="${(tekst($e.attr("alt")) || titel).replace(/"/g, "&quot;")}" loading="lazy">${billedtekst ? `<figcaption>${billedtekst}</figcaption>` : ""}</figure>`);
  });
  $("a").each((_, e) => { const h = $(e).attr("href"); if (!h || !$(e).text().trim()) $(e).replaceWith($(e).html() ?? ""); else $(e).attr("href", lokalt(h)); });
  $("h1,h2,h3,h4,h5,h6").each((_, e) => { $(e).find("strong,b").each((_, b) => void $(b).replaceWith($(b).html())); if (!$(e).text().trim()) $(e).remove(); });
  // Overskrifter skal starte ved niveau 2, da siden selv har H1.
  const niveauer = $("h1,h2,h3,h4,h5,h6").toArray().map((e) => Number(e.tagName[1]));
  const ryk = niveauer.length ? 2 - Math.min(...niveauer) : 0;
  if (ryk) $("h1,h2,h3,h4,h5,h6").each((_, e) => { e.tagName = `h${Math.min(4, Number(e.tagName[1]) + ryk)}`; });
  $("table").each((_, e) => { $(e).find("*").addBack().each((_, x) => { x.attribs = {}; }); $(e).find("p").each((_, p) => void $(p).replaceWith($(p).html())); });
  $("span,div,font").each((_, e) => void $(e).replaceWith($(e).html() ?? ""));
  $("p").each((_, e) => { if (!$(e).text().replace(/\u00a0/g, " ").trim() && !$(e).find("img").length) $(e).remove(); });
  return { md: udenStreg(md.turndown($.html())).replace(/\\\[\\\[(.+?)\\\]\\\]/g, (_, s) => `[[${s.replace(/\\/g, "")}]]`).replace(/\u00a0/g, " ").replace(/\n{3,}/g, "\n\n").trim(), pin: pin[0] };
}

// "1/2", "1½", "1 1/2" og "2-3" gemmes som ren tekst. Portionsregneren på siden forstår dem.
const maengde = (a) => tekst(String(a ?? "")).replace(/\u2044/g, "/").replace(/\s*-\s*/g, "-");

// Ældre opskrifter har ingredienser og trin som lister i teksten. De flyttes over i opskriftskortet, ord for ord.
function kortFraTekst(html, titel) {
  const $ = cheerio.load(html, null, false), ingredienser = [], fremgangsmaade = [];
  $(".wprm-recipe-container,.crp_related").remove();
  const almindelig = (t) => !t || /sådan gør|fremgang|ingrediens|du skal bruge|tilberedning|opskrift/i.test(t) || t.toLowerCase() === titel.toLowerCase();
  const over = (e) => { const f = $(e).prevAll().not("figure,.wp-block-image").first(), t = tekst(f.html()); return f.is("h1,h2,h3,h4,h5,h6") || (f.is("p") && t.length < 60 && (f.find("strong,b,em,u").length || /:$/.test(t) || !/[.!?]$/.test(t))) ? { f, t: t.replace(/:$/, "") } : { t: "" }; };
  $("ul,ol").filter((_, e) => !$(e).parents("ul,ol,table").length).each((_, e) => {
    const punkter = $(e).children("li").toArray();
    const { f, t } = over(e), gruppe = almindelig(t) ? "" : t;
    if (e.tagName === "ol" && punkter.length > 1) {
      const trin = punkter.map((li) => { const k = $(li).clone(); k.find("figure,img").remove(); return tekst(k.html()); }).filter(Boolean);
      fremgangsmaade.push({ gruppe, trin });
      $(e).replaceWith($(e).find("figure").toArray().map((x) => $.html(x)).join(""));
    } else if (e.tagName === "ul" && punkter.filter((li) => /^\s*([\d½¼¾⅓]|ca\.? \d)/.test($(li).text())).length >= Math.max(1, punkter.length * .3)) {
      ingredienser.push({ gruppe, punkter: punkter.map((li) => {
        const hel = tekst($(li).html()), basislager = /\*/.test(hel) || undefined, m = hel.replace(/\*/g, "").replace(/\s+/g, " ").trim().match(/^((?:\d+ )?\d+(?:[.,]\d+)?(?:\s?[-\/]\s?\d+(?:[.,]\d+)?)?|\d*[½¼¾⅓])\s+(?:(g|kg|dl|cl|ml|l|tsk|spsk)\.?\s+)?(.+)$/);
        return m ? { maengde: maengde(m[1]), enhed: m[2], navn: m[3], basislager } : { navn: hel.replace(/\*/g, "").trim(), basislager };
      }).filter((i) => i.navn) });
      $(e).remove();
    } else return;
    f?.remove();
  });
  $("p").each((_, e) => { if (/^\*\s*ingredienser fra basislager/i.test($(e).text().trim())) $(e).remove(); });
  // Er der flere dele uden navn, kan man ikke se, hvad der hører sammen. Så beholdes den oprindelige tekst.
  if ([ingredienser, fremgangsmaade].some((l) => l.filter((g) => !g.gruppe).length > 1)) return undefined;
  return ingredienser.length && fremgangsmaade.length ? { ingredienser, fremgangsmaade, html: $.html() } : undefined;
}

// ---------- YAML ----------
const y = (v) => JSON.stringify(v); // JSON-strenge er gyldig YAML og kan ikke gå i stykker på kolon eller citationstegn
const yaml = (o, ind = "") => Object.entries(o).filter(([, v]) => v !== undefined && v !== "" && !(Array.isArray(v) && !v.length)).map(([k, v]) => {
  if (Array.isArray(v)) return typeof v[0] === "object"
    ? `${ind}${k}:\n` + v.map((p) => { const l = yaml(p, ind + "    "); return `${ind}  - ${l.trimStart()}`; }).join("\n")
    : k === "trin" ? `${ind}${k}:\n` + v.map((s) => `${ind}  - ${y(s)}`).join("\n") : `${ind}${k}: [${v.map(y).join(", ")}]`;
  if (v && typeof v === "object") return `${ind}${k}:\n${yaml(v, ind + "  ")}`;
  return `${ind}${k}: ${/^\d{4}-\d\d-\d\d$/.test(v) || typeof v === "number" || typeof v === "boolean" ? v : y(v)}`;
}).join("\n");

// ---------- Opskrifter ----------
const billedjob = [], rapport = { opskrift: 0, guide: 0, fraTekst: 0, udenKort: [], udenBillede: [], udenBeskrivelse: [] };
for (const p of opslag) {
  const titel = tekst(p.title.rendered), seo = p.yoast_head_json ?? {};
  const id = p.content.rendered.match(/wprm-recipe-container-(\d+)/)?.[1], k = id ? kortId.get(id) : undefined;
  const kat = p.categories.map((i) => katId.get(i)?.slug).filter(Boolean), emn = p.tags.map((i) => emneId.get(i)?.slug).filter(Boolean);
  let ingredienser = (k?.ingredients ?? []).map((g) => ({
    gruppe: tekst(g.name), punkter: g.ingredients.map((i) => {
      const navn = tekst(i.name), note = tekst(i.notes);
      return { maengde: maengde(i.amount), enhed: tekst(i.unit).replace(/\*$/, ""), navn: navn.replace(/\s*\*+$/, ""), note: note.replace(/\s*\*+$/, ""), basislager: /\*$/.test(navn) || /\*$/.test(note) || undefined };
    }).filter((i) => i.navn),
  })).filter((g) => g.punkter.length);
  let fremgangsmaade = (k?.instructions ?? []).map((g) => ({ gruppe: tekst(g.name), trin: g.instructions.map((t) => tekst(t.text)).filter(Boolean) })).filter((g) => g.trin.length);
  const type = kat.includes("inspiration") || (k && !ingredienser.length) ? "guide" : "opskrift";
  rapport[type]++;
  let indhold = p.content.rendered;
  if (type === "opskrift" && !ingredienser.length) { const f = kortFraTekst(indhold, titel); if (f) { ({ ingredienser, fremgangsmaade, html: indhold } = f); rapport.fraTekst++; } }
  if (type === "opskrift" && !ingredienser.length) rapport.udenKort.push(p.slug);

  const medie = medieId.get(p.featured_media), url = original(medie?.source_url ?? seo.og_image?.[0]?.url ?? k?.image_url);
  if (url) billedjob.push({ url, src: `/assets/img/opskrifter/${p.slug}.webp`, slug: p.slug, hoved: true }); else rapport.udenBillede.push(p.slug);
  const b = brødtekst(indhold, p.slug, titel, billedjob);
  const beskrivelse = tekst(seo.description).replace(/%\s*%/g, "").trim();
  if (!beskrivelse) rapport.udenBeskrivelse.push(p.slug);
  const antal = Number(k?.rating?.count ?? 0);
  const portioner = Number(k?.servings ?? 0);
  const noter = k?.notes ? brødtekst(k.notes, p.slug, titel, []).md : "";

  fs.writeFileSync(`${UD}/${p.slug}.md`, `---\n${yaml({
    title: titel, metaTitle: tekst(seo.title), description: beskrivelse, type,
    dato: p.date.slice(0, 10), opdateret: p.modified.slice(0, 10),
    resume: tekst(k?.summary), billede: url ? { fil: `/assets/img/opskrifter/${p.slug}.webp`, alt: tekst(medie?.alt_text) || titel } : undefined,
    pinterest: b.pin, kategorier: kat, emner: emn,
    portioner: portioner || undefined, portionsenhed: portioner ? tekst(k.servings_unit) || "personer" : undefined,
    bedoemmelse: antal ? { snit: Number(k.rating.average), antal } : undefined,
    ingredienser, fremgangsmaade, noter,
  })}\n---\n${b.md}\n`);
}
fs.writeFileSync("src/_data/emnenavne.json", JSON.stringify(Object.fromEntries(emner.filter((e) => e.count).sort((a, b) => a.slug.localeCompare(b.slug)).map((e) => [e.slug, tekst(e.name)])), null, 1) + "\n");

// ---------- Sider ----------
// Titler, beskrivelser og tekster fra de gamle oversigter og faste sider. Lister, søgefelter og knapper laver skabelonerne selv.
fs.writeFileSync("src/_data/sidetekster.json", JSON.stringify(Object.fromEntries(sider.filter((s) => s.slug !== "kommer-snart").sort((a, b) => a.link.localeCompare(b.link)).map((s) => {
  const $ = cheerio.load(s.content.rendered, null, false), seo = s.yoast_head_json ?? {};
  $(".wp-block-query,.wp-block-search,.wp-block-tag-cloud,.wp-block-buttons,.wp-block-kadence-advancedbtn,.wp-block-separator,.wp-block-spacer,form,figure,img,.display-posts-listing").remove();
  const { md: t } = brødtekst($.html(), s.slug, tekst(s.title.rendered), []);
  return [lokalt(s.link), { titel: tekst(s.title.rendered), metaTitle: tekst(seo.title), description: tekst(seo.description), opdateret: s.modified.slice(0, 10), tekst: t }];
})), null, 1) + "\n");

// ---------- Billeder ----------
// Hovedbilleder hentes altid (stort og 480 px til kort). Billeder i brødteksten kun for de valgte opskrifter.
const job = billedjob.filter((j) => j.hoved || brodtekst.includes("alle") || brodtekst.includes(j.slug));
const maal = fs.existsSync("src/_data/billeder.json") ? JSON.parse(fs.readFileSync("src/_data/billeder.json", "utf8")) : {};
const fejl = []; let nye = 0;
await parallelt([...new Map(job.map((j) => [j.src, j])).values()], 6, async (j) => {
  const ud = path.join("src", j.src), lille = ud.replace(/\.webp$/, "-480.webp");
  if (!frisk && maal[j.src] && fs.existsSync(ud) && (!j.hoved || fs.existsSync(lille))) return;
  try {
    const buf = Buffer.from(await (await hent(encodeURI(decodeURI(j.url)), 3)).arrayBuffer());
    fs.mkdirSync(path.dirname(ud), { recursive: true });
    const stort = await sharp(buf).rotate().resize({ width: j.hoved ? 1200 : 900, height: j.hoved ? 1200 : 1200, fit: "inside", withoutEnlargement: true }).webp({ quality: j.hoved ? 78 : 72 }).toFile(ud);
    maal[j.src] = [stort.width, stort.height];
    if (j.hoved) await sharp(buf).rotate().resize({ width: 480, height: 480, fit: "cover" }).webp({ quality: 68 }).toFile(lille);
    nye++;
  } catch (e) { fejl.push(`${j.slug}: ${e.message}`); }
});
fs.writeFileSync("src/_data/billeder.json", JSON.stringify(Object.fromEntries(Object.entries(maal).sort(([a], [b]) => a.localeCompare(b)))).replace(/\],/g, "],\n") + "\n");

console.log(`${rapport.opskrift} opskrifter og ${rapport.guide} guides. ${rapport.fraTekst} opskriftskort lavet ud fra teksten. ${nye} nye billeder.`);
console.log(`Uden opskriftskort (${rapport.udenKort.length}): ${rapport.udenKort.join(", ")}`);
if (rapport.udenBillede.length) console.log(`Uden billede: ${rapport.udenBillede.join(", ")}`);
console.log(`Uden beskrivelse: ${rapport.udenBeskrivelse.length}`);
fejl.forEach((f) => console.log("FEJL " + f));
