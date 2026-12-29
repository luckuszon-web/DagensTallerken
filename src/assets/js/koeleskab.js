// Tøm køleskabet: skriv, hvad du har, og se hvad du kan lave. Valgene ligger i adressen.
import { lavMatch } from "./match.js";
import { saetHjerter } from "./hjerte.js";

const $ = (v) => document.querySelector(v), rod = new URL("../../", import.meta.url), PR_GANG = 24;
const el = (tag, egenskaber = {}, ...boern) => { const e = Object.assign(document.createElement(tag), egenskaber); e.append(...boern); return e; };
const og = (l) => (l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} og ${l.at(-1)}`);
const felt = $("#har"), valg = [...document.querySelectorAll("[data-valg] input")], fra = new URLSearchParams(location.search);
let m, har = [], graense = PR_GANG;

const knap = (id, valgt) => {
  const b = el("button", { type: "button", className: valgt ? "vare vare-valgt" : "vare", textContent: m.vare(id).navn });
  b.dataset.vare = id;
  if (valgt) { b.setAttribute("aria-label", `Fjern ${m.vare(id).navn.toLowerCase()}`); b.insertAdjacentHTML("beforeend", '<svg viewBox="0 0 24 24" width="16" height="16" aria-hidden="true"><path d="m5 5 14 14M19 5 5 19"/></svg>'); }
  return el("li", {}, b);
};
const besked = (tekst) => { $("[data-besked]").textContent = tekst; $("[data-besked]").hidden = !tekst; };

function visRet(r) {
  const billede = el("img", { src: new URL(`assets/img/opskrifter/${r.slug}-480.webp`, rod).href, alt: "", width: 480, height: 480, loading: "lazy" });
  const for4 = r.mangler.length > 4 ? [...r.mangler.slice(0, 3), `${r.mangler.length - 3} mere`] : r.mangler;
  return el("li", {}, el("a", { className: "kort", href: new URL(`${r.slug}/`, rod).href }, billede, el("h2", { className: "kort-titel", textContent: r.titel }),
    el("p", { className: "kort-brug", textContent: `Bruger ${og(r.brugt)}` }), el("p", { className: "kort-tid", textContent: r.mangler.length ? `Du mangler ${og(for4)}` : "Du har det hele" })));
}

function vis() {
  const o = Object.fromEntries(valg.map((v) => [v.name, v.checked])), fundet = m.soeg(har, { aftensmad: o.aftensmad, hurtig: o.hurtig, udenBasis: o.udenbasis });
  $("[data-har]").replaceChildren(...har.map((id) => knap(id, true)));
  $("[data-hurtig]").replaceChildren(...m.populaere.filter((id) => !har.includes(id)).slice(0, har.length && matchMedia("(max-width: 640px)").matches ? 5 : 12).map((id) => knap(id, false)));
  $("[data-hurtig-titel]").textContent = har.length ? "Har du også" : "Vælg det, du har";
  $("[data-valg]").hidden = $("[data-top]").hidden = !har.length; $("[data-basisnote]").hidden = !har.length || o.udenbasis;
  $("[data-tal]").textContent = fundet.length ? `${fundet.length} ${fundet.length === 1 ? "ret" : "retter"}` : "Ingen retter passer. Prøv at fjerne et valg.";
  $("[data-liste]").replaceChildren(...fundet.slice(0, graense).map(visRet)); saetHjerter($("[data-liste]"));
  $(".flere-midt").hidden = fundet.length <= graense;
  const ny = new URLSearchParams();
  if (har.length) ny.set("har", har.join(","));
  if (har.length && !o.aftensmad) ny.set("alt", "1");
  if (har.length && o.hurtig) ny.set("tid", "30");
  if (har.length && o.udenbasis) ny.set("basis", "0");
  history.replaceState(null, "", ny.size ? `?${ny.toString().replace(/%2C/g, ",")}` : location.pathname);
}
const start = () => { graense = PR_GANG; vis(); };
function tilfoej(tekst) {
  if (!tekst.trim()) return;
  const { ids, ukendt } = m.laes(tekst);
  har = [...new Set([...har, ...ids])]; felt.value = ukendt.length && !ids.length ? tekst : "";
  besked(ukendt.length ? `Jeg kender ikke ${og(ukendt.map((u) => `"${u}"`))}. Prøv et andet ord.` : ""); start();
}

$("[data-form]").addEventListener("submit", (e) => { e.preventDefault(); tilfoej(felt.value); felt.focus(); });
// Et valg fra listen med forslag tilføjes med det samme.
felt.addEventListener("input", (e) => { if ((!e.inputType || e.inputType === "insertReplacementText") && m.navne.includes(felt.value)) tilfoej(felt.value); });
for (const liste of ["[data-har]", "[data-hurtig]"]) $(liste).addEventListener("click", ({ target }) => {
  const id = target.closest("[data-vare]")?.dataset.vare;
  if (!id) return;
  har = har.includes(id) ? har.filter((x) => x !== id) : [...har, id]; besked(""); start();
  ($(`${liste} button`) ?? felt).focus({ preventScroll: true });
});
valg.forEach((v) => v.addEventListener("change", start));
$("[data-nulstil]").addEventListener("click", () => { har = []; besked(""); start(); felt.focus(); });
$("[data-flere]").addEventListener("click", () => { const foer = graense; graense += PR_GANG; vis(); $("[data-liste]").children[foer]?.querySelector("a").focus({ preventScroll: true }); });

$("[data-app]").hidden = false;
try {
  const svar = await fetch(new URL(`koeleskab.json${new URL(import.meta.url).search}`, rod));
  if (!svar.ok) throw new Error(svar.status);
  m = lavMatch(await svar.json());
  $("#varer").append(...m.navne.map((value) => el("option", { value })));
  har = (fra.get("har") ?? "").split(",").filter((id) => m.vare(id));
  valg.forEach((v) => { v.checked = v.name === "aftensmad" ? !fra.has("alt") : v.name === "hurtig" ? fra.get("tid") === "30" : fra.get("basis") === "0"; });
  vis();
} catch (e) { console.error(e); besked("Opskrifterne kunne ikke hentes. Prøv at genindlæse siden."); }
