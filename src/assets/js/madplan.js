// Viser madplanen. Selve beregningen ligger i plan.js.
import { gemPlan } from "./gemt.js";
import { deltes, fraLink, indkoeb, lavPlan, MAKS_AFTENER, raavarer, tilLink } from "./plan.js";

const $ = (v) => document.querySelector(v), rod = new URL("../../", import.meta.url), NOEGLE = "madplan";
const DAGE = ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"];
const dag = (n) => DAGE[n % 7] + (n > 6 ? " i uge 2" : "");
const aftenerTekst = (n) => `${n} ${n === 1 ? "aften" : "aftener"}`;
const el = (tag, egenskaber = {}, ...boern) => { const e = Object.assign(document.createElement(tag), egenskaber); e.append(...boern); return e; };
const og = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} og ${l.at(-1)}`;
const personerTekst = (n) => `${n} ${n === 1 ? "person" : "personer"}`;

const nu = new Date();
const dato = `${nu.getFullYear()}-${String(nu.getMonth() + 1).padStart(2, "0")}-${String(nu.getDate()).padStart(2, "0")}`;
const form = $("#filtre");
const start = () => ({ pladser: Array(5).fill(null), laast: [], personer: 4, oensker: [], streget: [], egne: [] });
const laes = () => { try { const g = JSON.parse(localStorage.getItem(NOEGLE)); return g && Array.isArray(g.pladser) ? { ...start(), ...g } : null; } catch { return null; } };
const gem = () => { try { localStorage.setItem(NOEGLE, JSON.stringify(t)); } catch { /* Privat vindue: planen virker, men huskes ikke. */ } };
let t = laes() ?? start(), data, plan = [], vist = []; // vist: retter, der er byttet væk

const saetForm = () => form.querySelectorAll("input").forEach((i) => {
  i.checked = t.oensker.includes(`${i.name}:${i.value}`);
});

function beregn(pladser) {
  if (!data) { t.pladser = pladser; return; } // Retterne er ikke hentet endnu. Valget huskes, til de er.
  plan = lavPlan({ ...data, pladser, oensker: t.oensker, undgaa: vist, froe: Math.floor(Math.random() * 1e9), dato });
  t.pladser = plan.map((p) => p?.s ?? null);
  t.laast = t.laast.filter((s) => t.pladser.includes(s));
}
const kunLaaste = () => t.pladser.map((s) => (t.laast.includes(s) ? s : null));

function visRet(ret, n) {
  const url = new URL(`${ret.s}/`, rod).href, laast = t.laast.includes(ret.s), navne = raavarer(ret, data.varer).slice(0, 4).map((v) => data.varer[v].navn.toLowerCase()), tid = ret.k.includes("tid:30") ? "30 minutter" : "";
  const billede = el("a", { className: "tallerken", href: url, tabIndex: -1, ariaHidden: "true" }, el("img", { src: new URL(`assets/img/opskrifter/${ret.s}-480.webp`, rod).href, alt: "", width: 480, height: 480 }));
  const liste = og(navne), grund = [liste && liste[0].toUpperCase() + liste.slice(1), tid].filter(Boolean).join(". ");
  const behold = el("button", { className: "knap-stille", type: "button", textContent: laast ? "Beholdes" : "Behold" }), byt = el("button", { className: "knap-stille", type: "button", textContent: "Byt", disabled: laast });
  behold.setAttribute("aria-pressed", String(laast)); behold.setAttribute("aria-label", `Behold ${ret.t}`); byt.setAttribute("aria-label", `Byt ${ret.t}`);
  behold.dataset.behold = n; byt.dataset.byt = n;
  return el("li", {}, billede, el("p", { className: "dag", textContent: dag(n) }), el("h2", {}, el("a", { href: url, textContent: ret.t })), el("div", {}, el("p", { className: "grund", textContent: grund }), el("div", { className: "knapper" }, byt, behold)));
}

function visSeddel() {
  if (!data) return [];
  const grupper = indkoeb(plan, { ...data, personer: t.personer });
  if (t.egne.length) grupper.push({ id: "egne", titel: "Egne varer", linjer: t.egne.map((navn) => ({ id: `egen:${navn}`, navn, maengde: "" })) });
  $("[data-lister]").replaceChildren(...grupper.map((g) => el("section", {}, el("h3", { textContent: g.titel }), el("ul", {}, ...g.linjer.map((l) => {
    const boks = el("input", { type: "checkbox", value: l.id, checked: t.streget.includes(l.id) }), tekst = el("span", {});
    if (l.maengde) tekst.append(el("strong", { textContent: l.maengde }), " ");
    tekst.append(l.maengde && !/^[A-ZÆØÅ]{2}/.test(l.navn) ? l.navn[0].toLowerCase() + l.navn.slice(1) : l.navn);
    if (l.hver) tekst.append(` à ${l.hver}`);
    if (l.evt) tekst.append(", hvis du vil");
    return el("li", {}, el("label", {}, boks, tekst));
  })))));
  $("[data-personer]").textContent = personerTekst(t.personer);
  $("[data-faerre]").disabled = t.personer <= 1; $("[data-fler]").disabled = t.personer >= 12;
  return grupper;
}

function vis() {
  if (!data) return;
  const retter = plan.filter(Boolean);
  $("[data-uge]").replaceChildren(...plan.flatMap((p, n) => (p ? [visRet(p, n)] : [])));
  $("[data-status]").textContent = aftenerTekst(retter.length);
  $("[data-aftener]").textContent = aftenerTekst(plan.length); $("[data-faerre-aftener]").disabled = plan.length <= 1; $("[data-flere-aftener]").disabled = plan.length >= MAKS_AFTENER;
  const mangler = plan.length - retter.length, tom = $("[data-tom]");
  tom.hidden = !mangler; tom.textContent = !mangler ? "" : retter.length ? `Kun ${retter.length} ${retter.length === 1 ? "ret" : "retter"} passer til alle jeres ønsker. Fjern et ønske for at fylde resten.` : "Ingen retter passer til alle jeres ønsker. Prøv at fjerne et af dem.";
  const delt = deltes(plan, data.varer).sort((a, b) => data.varer[b.vare].vaegt - data.varer[a.vare].vaegt)[0], linje = $("[data-deles]");
  linje.hidden = !delt; linje.textContent = delt ? `Ét køb, flere middage: ${data.varer[delt.vare].navn.toLowerCase()} bruges ${og(delt.aftener.map((n) => dag(n).toLowerCase()))}.` : "";
  $("[data-aabn-filtre]").textContent = t.oensker.length ? `Tilpas (${t.oensker.length})` : "Tilpas";
  $("[data-seddel]").hidden = !retter.length;
  visSeddel(); gem();
  if (location.search) history.replaceState(null, "", location.pathname);
}
const fokus = (v) => $(v)?.focus({ preventScroll: true });

form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("change", () => {
  t.oensker = [...form.querySelectorAll("input:checked")].map((b) => `${b.name}:${b.value}`);
  vist = []; beregn(kunLaaste()); vis();
});
// Flere aftener fylder på. Færre fjerner den sidste ret, der ikke er låst.
$("[data-flere-aftener]").addEventListener("click", () => { beregn([...t.pladser, null]); vis(); });
$("[data-faerre-aftener]").addEventListener("click", () => {
  const fri = t.pladser.findLastIndex((s) => !t.laast.includes(s));
  beregn(t.pladser.toSpliced(fri < 0 ? t.pladser.length - 1 : fri, 1)); vis();
});
$("[data-ny]").addEventListener("click", () => { vist = t.pladser.filter((s) => s && !t.laast.includes(s)); t.streget = []; beregn(kunLaaste()); vis(); });
$("[data-uge]").addEventListener("click", ({ target }) => {
  const { byt, behold } = target.dataset;
  if (byt !== undefined) {
    vist.push(t.pladser[byt]);
    beregn(t.pladser.map((s, n) => (n === Number(byt) ? null : s))); vis(); fokus(`[data-byt="${byt}"]`);
  } else if (behold !== undefined) {
    const s = t.pladser[behold];
    t.laast = t.laast.includes(s) ? t.laast.filter((x) => x !== s) : [...t.laast, s]; vis(); fokus(`[data-behold="${behold}"]`);
  }
});
$("[data-faerre]").addEventListener("click", () => { t.personer--; visSeddel(); gem(); });
$("[data-fler]").addEventListener("click", () => { t.personer++; visSeddel(); gem(); });
$("[data-lister]").addEventListener("change", ({ target: i }) => { t.streget = i.checked ? [...t.streget, i.value] : t.streget.filter((x) => x !== i.value); gem(); });
$("[data-egen]").addEventListener("submit", (e) => {
  e.preventDefault();
  const felt = $("#egen"), navn = felt.value.trim();
  if (navn && !t.egne.includes(navn)) t.egne.push(navn);
  felt.value = ""; visSeddel(); gem(); felt.focus();
});
const kvitter = (knap, tekst) => { const foer = (knap.dataset.tekst ??= knap.textContent); knap.textContent = tekst; $("[data-besked]").textContent = tekst; setTimeout(() => { knap.textContent = foer; }, 2500); };
const kopier = async (knap, tekst, ok) => { try { await navigator.clipboard.writeText(tekst); kvitter(knap, ok); } catch { prompt("Kopiér teksten her:", tekst); } };
$("[data-del]").addEventListener("click", async ({ currentTarget: knap }) => {
  const url = new URL(tilLink(plan, t.personer), location.href).href;
  if (navigator.share && matchMedia("(pointer: coarse)").matches) { try { await navigator.share({ title: "Vores madplan", url }); return; } catch (e) { if (e.name === "AbortError") return; } }
  await kopier(knap, url, "Linket er kopieret");
});
$("[data-gem-plan]").addEventListener("click", ({ currentTarget: knap }) => kvitter(knap, gemPlan(plan.filter(Boolean).map((r) => r.s), t.personer) ? "Gemt i min kogebog" : "Browseren vil ikke gemme"));
$("[data-kopier]").addEventListener("click", ({ currentTarget: knap }) => kopier(knap, visSeddel().map((g) => [g.titel, ...g.linjer.filter((l) => !t.streget.includes(l.id)).map((l) => `- ${[l.maengde, l.navn, l.hver && `à ${l.hver}`].filter(Boolean).join(" ")}`)]).filter((g) => g.length > 1).map((g) => g.join("\n")).join("\n\n"), "Sedlen er kopieret"));
$("[data-print]").addEventListener("click", () => print());
$("[data-forfra]").addEventListener("click", () => {
  t = start(); vist = []; try { localStorage.removeItem(NOEGLE); } catch { /* intet gemt */ }
  saetForm(); beregn(t.pladser); vis(); scrollTo({ top: 0 });
});

// På mobil åbner valgene i fuld skærm.
const aabn = $("[data-aabn-filtre]"), saet = (aaben) => { form.classList.toggle("er-aaben", aaben); document.documentElement.classList.toggle("laast", aaben); if (aaben) form.querySelector("[data-luk-filtre]").focus(); else aabn.focus({ preventScroll: true }); };
aabn.addEventListener("click", () => saet(true));
form.querySelectorAll("[data-luk-filtre]").forEach((b) => b.addEventListener("click", () => saet(false)));
document.addEventListener("keydown", (e) => e.key === "Escape" && form.classList.contains("er-aaben") && saet(false));

$("[data-app]").hidden = false;
try {
  const svar = await fetch(new URL(`madplan.json${new URL(import.meta.url).search}`, rod));
  if (!svar.ok) throw new Error(svar.status);
  data = await svar.json();
  const delt = fraLink(location.search, data.retter);
  if (delt) { t = { ...start(), pladser: delt.retter, personer: delt.personer }; }
  saetForm(); beregn(t.pladser); vis();
} catch (e) {
  console.error(e);
  $("[data-tom]").hidden = false; $("[data-tom]").textContent = "Madplanen kunne ikke hentes. Prøv at genindlæse siden.";
}
