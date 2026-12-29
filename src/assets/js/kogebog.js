// Min kogebog: gemte retter, noter og madplaner fra browserens lager.
import { norm, retter, rod } from "./data.js";
import { laes, rens, saml, skriv, sletPlan } from "./gemt.js";
import { saetHjerter } from "./hjerte.js";

const $ = (v) => document.querySelector(v);
const el = (tag, egenskaber = {}, ...boern) => { const e = Object.assign(document.createElement(tag), egenskaber); e.append(...boern); return e; };
const besked = (tekst) => { $("[data-besked]").textContent = tekst; $("[data-besked]").hidden = !tekst; };
const find = $("#find"); let alle = new Map(), kort = [];

function tael() {
  const k = laes(), n = Object.keys(k.retter).filter((s) => alle.has(s)).length;
  $("[data-tal]").textContent = n === 1 ? "1 opskrift" : `${n} opskrifter`;
  // Et fjernet kort bliver stående, til siden åbnes igen, så et forkert tryk kan fortrydes.
  $("[data-retter]").hidden = !kort.length; $("[data-planer]").hidden = !k.planer.length; $("[data-tom]").hidden = Boolean(kort.length || k.planer.length);
  $("[data-hent]").disabled = !n && !k.planer.length && !Object.keys(k.noter).length;
}
function vis() {
  const k = laes();
  kort = Object.entries(k.retter).sort((a, b) => b[1] - a[1]).map(([s]) => alle.get(s)).filter(Boolean).map((r) => {
    const note = k.noter[r.slug], a = el("a", { className: "kort", href: r.url }, el("img", { src: r.lille, alt: "", width: 480, height: 480, loading: "lazy" }), el("h3", { className: "kort-titel", textContent: r.titel }));
    if (note) a.append(el("p", { className: "kort-note", textContent: note }));
    return { li: el("li", {}, a), tekst: `${r.norm} ${r.ord} ${norm(note ?? "")}` };
  });
  $("[data-liste]").replaceChildren(...kort.map((x) => x.li)); saetHjerter($("[data-liste]"));
  find.hidden = kort.length < 7; if (find.hidden) find.value = "";
  $("[data-planliste]").replaceChildren(...k.planer.map((p) => {
    const kendte = p.retter.filter((s) => alle.has(s)), slet = el("button", { type: "button", className: "knap-stille", textContent: "Slet" }), dato = new Date(p.tid).toLocaleDateString("da-DK", { day: "numeric", month: "long", year: "numeric" });
    slet.setAttribute("aria-label", `Slet madplanen fra ${dato}`);
    slet.addEventListener("click", () => { if (confirm(`Vil du slette madplanen fra ${dato}?`)) { sletPlan(p.tid); vis(); } });
    const link = new URL("madplan/", rod); link.search = `retter=${kendte.join(",")}&personer=${p.personer}`;
    return el("li", {}, el("div", {}, el("h3", { textContent: `${kendte.length} ${kendte.length === 1 ? "aften" : "aftener"} til ${p.personer}, gemt ${dato}` }), el("p", { textContent: kendte.map((s) => alle.get(s).titel).join(", ") })), el("div", { className: "knapper" }, el("a", { className: "knap", href: link.href, textContent: "Åbn" }), slet));
  }));
  tael(); soeg();
}
function soeg() {
  const ord = norm(find.value).split(" ").filter(Boolean); let n = 0;
  kort.forEach((x) => { x.li.hidden = !ord.every((o) => x.tekst.includes(o)); n += !x.li.hidden; });
  $("[data-ingen]").hidden = n > 0 || !kort.length;
}
find.addEventListener("input", soeg);
document.addEventListener("kogebog", tael);

$("[data-hent]").addEventListener("click", () => {
  const a = el("a", { href: URL.createObjectURL(new Blob([JSON.stringify(laes(), null, 1)], { type: "application/json" })), download: "min-kogebog.json" });
  a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 5000); besked("Kopien er hentet. Send den til dig selv, og læg den ind på den anden enhed.");
});
$("[data-laeg]").addEventListener("click", () => $("[data-fil]").click());
$("[data-fil]").addEventListener("change", async ({ target }) => {
  const fil = target.files[0]; target.value = "";
  if (!fil) return;
  let k; try { if (fil.size > 5e6) throw new Error("for stor"); k = rens(JSON.parse(await fil.text())); } catch { k = null; }
  if (!k || !(Object.keys(k.retter).length + Object.keys(k.noter).length + k.planer.length)) { besked("Filen er ikke en kopi af kogebogen. Vælg filen min-kogebog.json."); return; }
  besked(skriv(saml(laes(), k)) ? "Kopien er lagt ind. Det, du havde i forvejen, er her stadig." : "Din browser vil ikke gemme kopien."); vis();
});

$("[data-app]").hidden = false;
try { alle = new Map((await retter()).map((r) => [r.slug, r])); vis(); } catch (e) { console.error(e); besked("Kogebogen kunne ikke vises. Prøv at genindlæse siden."); }
