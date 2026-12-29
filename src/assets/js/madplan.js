// Viser madplanen. Selve beregningen ligger i plan.js.
import { aktive, bedste, deltes, fraLink, indkoeb, lavPlan, tilLink } from "./plan.js";

const $ = (v) => document.querySelector(v), rod = new URL("../../", import.meta.url), NOEGLE = "madplan";
const DAGE = ["Mandag", "Tirsdag", "Onsdag", "Torsdag", "Fredag", "Lørdag", "Søndag"];
const el = (tag, egenskaber = {}, ...boern) => { const e = Object.assign(document.createElement(tag), egenskaber); e.append(...boern); return e; };
const og = (l) => l.length < 2 ? l.join("") : `${l.slice(0, -1).join(", ")} og ${l.at(-1)}`;
const kr = (n) => `${n.toLocaleString("da-DK", { minimumFractionDigits: n % 1 ? 2 : 0 })} kr.`;
const personerTekst = (n) => `${n} ${n === 1 ? "person" : "personer"}`;

const alleTilbud = JSON.parse($("#tilbudsdata").textContent).tilbud, nu = new Date();
const dato = `${nu.getFullYear()}-${String(nu.getMonth() + 1).padStart(2, "0")}-${String(nu.getDate()).padStart(2, "0")}`;
const form = $("#filtre"), butikker = [...new Set(aktive(alleTilbud, dato).map((t) => t.butik))].sort((a, b) => a.localeCompare(b, "da"));
const start = () => ({ pladser: Array(5).fill(null), laast: [], personer: 4, oensker: [], fravalgt: [], skal: [], streget: [], egne: [] });
const laes = () => { try { const g = JSON.parse(localStorage.getItem(NOEGLE)); return g && Array.isArray(g.pladser) ? { ...start(), ...g } : null; } catch { return null; } };
const gem = () => { try { localStorage.setItem(NOEGLE, JSON.stringify(t)); } catch { /* Privat vindue: planen virker, men huskes ikke. */ } };
let t = laes() ?? start(), data, plan = [], tilbud = [], vist = []; // vist: retter, der er byttet væk

form.querySelector("[data-butikker] ul").append(...butikker.map((b) => el("li", {}, el("label", {}, el("input", { type: "checkbox", name: "butik", value: b }), el("span", { textContent: b })))));
form.querySelector("[data-butikker]").hidden = butikker.length < 2;
const saetForm = () => form.querySelectorAll("input").forEach((i) => {
  i.checked = i.name === "aftener" ? Number(i.value) === t.pladser.length : i.name === "butik" ? !t.fravalgt.includes(i.value) : t.oensker.includes(`${i.name}:${i.value}`);
});

function beregn(pladser) {
  const valgte = butikker.filter((b) => !t.fravalgt.includes(b));
  tilbud = valgte.length ? aktive(alleTilbud, dato, valgte) : [];
  t.skal = t.skal.filter((v) => tilbud.some((x) => x.vare === v));
  plan = lavPlan({ ...data, tilbud, pladser, oensker: t.oensker, skal: t.skal, undgaa: vist, froe: Math.floor(Math.random() * 1e9), dato });
  t.pladser = plan.map((p) => p?.ret.s ?? null);
  t.laast = t.laast.filter((s) => t.pladser.includes(s));
}
const kunLaaste = () => t.pladser.map((s) => (t.laast.includes(s) ? s : null));

function visRet(p, n) {
  const { ret } = p, url = new URL(`${ret.s}/`, rod).href, laast = t.laast.includes(ret.s), [foerste, ...andre] = p.tilbud;
  const billede = el("a", { className: "tallerken", href: url, tabIndex: -1, ariaHidden: "true" }, el("img", { src: new URL(`assets/img/opskrifter/${ret.s}-480.webp`, rod).href, alt: "", width: 480, height: 480 }));
  const grund = foerste ? `${data.varer[foerste.vare].navn} til ${kr(foerste.pris)} i ${foerste.butik.replaceAll(" ", "\u00a0")}${andre.length ? `, og ${og(andre.slice(0, 3).map((a) => data.varer[a.vare].navn.toLowerCase()))} på tilbud` : ""}` : "Valgt efter jeres ønsker";
  const behold = el("button", { className: "knap-stille", type: "button", textContent: laast ? "Beholdes" : "Behold" }), byt = el("button", { className: "knap-stille", type: "button", textContent: "Byt", disabled: laast });
  behold.setAttribute("aria-pressed", String(laast)); behold.setAttribute("aria-label", `Behold ${ret.t}`); byt.setAttribute("aria-label", `Byt ${ret.t}`);
  behold.dataset.behold = n; byt.dataset.byt = n;
  return el("li", {}, billede, el("p", { className: "dag", textContent: DAGE[n] }), el("h2", {}, el("a", { href: url, textContent: ret.t })), el("div", {}, el("p", { className: "grund", textContent: grund }), el("div", { className: "knapper" }, byt, behold)));
}

function visSeddel() {
  const grupper = indkoeb(plan, { ...data, personer: t.personer });
  if (t.egne.length) grupper.push({ id: "egne", titel: "Egne varer", linjer: t.egne.map((navn) => ({ id: `egen:${navn}`, navn, maengde: "" })) });
  $("[data-lister]").replaceChildren(...grupper.map((g) => el("section", {}, el("h3", { textContent: g.titel }), el("ul", {}, ...g.linjer.map((l) => {
    const boks = el("input", { type: "checkbox", value: l.id, checked: t.streget.includes(l.id) }), tekst = el("span", {});
    if (l.maengde) tekst.append(el("strong", { textContent: l.maengde }), " ");
    tekst.append(l.maengde && !/^[A-ZÆØÅ]{2}/.test(l.navn) ? l.navn[0].toLowerCase() + l.navn.slice(1) : l.navn);
    if (l.hver) tekst.append(` à ${l.hver}`);
    if (l.evt) tekst.append(", hvis du vil");
    if (l.tilbud) tekst.append(el("small", { textContent: `${l.tilbud.maengde ? `${l.tilbud.maengde} til ` : ""}${kr(l.tilbud.pris)}` }));
    return el("li", {}, el("label", {}, boks, tekst));
  })))));
  $("[data-personer]").textContent = personerTekst(t.personer);
  $("[data-faerre]").disabled = t.personer <= 1; $("[data-fler]").disabled = t.personer >= 12;
  return grupper;
}

function vis() {
  const retter = plan.filter(Boolean), aftener = new Map();
  $("[data-uge]").replaceChildren(...plan.flatMap((p, n) => (p ? [visRet(p, n)] : [])));
  $("[data-status]").textContent = `${retter.length} ${retter.length === 1 ? "aften" : "aftener"}`;
  const mangler = plan.length - retter.length, tom = $("[data-tom]");
  tom.hidden = !mangler; tom.textContent = !mangler ? "" : retter.length ? `Kun ${retter.length} ${retter.length === 1 ? "ret" : "retter"} passer til alle jeres ønsker. Fjern et ønske for at fylde resten af ugen.` : "Ingen retter passer til alle jeres ønsker. Prøv at fjerne et af dem.";
  plan.forEach((p, n) => p?.tilbud.forEach((x) => aftener.set(x.vare, [...(aftener.get(x.vare) ?? []), DAGE[n].toLowerCase()])));
  const delt = deltes(plan, data.varer).sort((a, b) => data.varer[b.vare].vaegt - data.varer[a.vare].vaegt)[0], linje = $("[data-deles]");
  linje.hidden = !delt; linje.textContent = delt ? `Ét køb, flere middage: ${data.varer[delt.vare].navn.toLowerCase()} bruges ${og(delt.aftener.map((n) => DAGE[n].toLowerCase()))}.` : "";
  $("[data-tilbudsdel]").hidden = !tilbud.length;
  $("[data-tilbud]").replaceChildren(...[...bedste(tilbud).values()].sort((a, b) => data.varer[b.vare].vaegt - data.varer[a.vare].vaegt).map((x) => {
    const brugt = aftener.get(x.vare), knap = el("button", { type: "button" }, el("strong", { textContent: x.navn }), el("span", { textContent: `${kr(x.pris)}${x.maengde ? ` for ${x.maengde}` : ""}` }), el("small", { textContent: `${x.foer ? `Før ${kr(x.foer)}, ` : ""}${x.butik}` }), el("small", { textContent: brugt ? `Bruges ${og(brugt)}` : "Ikke med i planen" }));
    knap.dataset.vare = x.vare; knap.setAttribute("aria-pressed", String(t.skal.includes(x.vare)));
    return el("li", {}, knap);
  }));
  $("[data-aabn-filtre]").textContent = t.oensker.length ? `Tilpas (${t.oensker.length})` : "Tilpas";
  $("[data-seddel]").hidden = !retter.length;
  visSeddel(); gem();
  if (location.search) history.replaceState(null, "", location.pathname);
}
const fokus = (v) => $(v)?.focus({ preventScroll: true });

form.addEventListener("submit", (e) => e.preventDefault());
form.addEventListener("change", ({ target: i }) => {
  if (i.name === "aftener") {
    const n = Number(i.value); // Behold dem, der er der, og fyld kun op.
    beregn(Array.from({ length: n }, (_, k) => t.pladser[k] ?? null));
  } else {
    t.fravalgt = [...form.querySelectorAll("[name=butik]:not(:checked)")].map((b) => b.value);
    t.oensker = [...form.querySelectorAll("[name=tid]:checked, [name=behov]:checked, [name=raavare]:checked, [name=type]:checked")].map((b) => `${b.name}:${b.value}`);
    vist = []; beregn(kunLaaste());
  }
  vis();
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
// Et tilbud, der skal med, skubber én ret ud: helst en, der ikke selv bruger noget, der er bedt om.
$("[data-tilbud]").addEventListener("click", ({ target }) => {
  const vare = target.closest("[data-vare]")?.dataset.vare;
  if (!vare) return;
  const harDen = plan.some((p) => p?.tilbud.some((x) => x.vare === vare));
  if (t.skal.includes(vare)) t.skal = t.skal.filter((v) => v !== vare);
  else {
    t.skal.push(vare);
    if (!harDen) {
      const fri = plan.map((p, n) => ({ n, laast: t.laast.includes(p?.ret.s), krav: p?.tilbud.filter((x) => t.skal.includes(x.vare)).length ?? 0, antal: p?.tilbud.length ?? 0 })).filter((x) => !x.laast).sort((a, b) => a.krav - b.krav || a.antal - b.antal)[0];
      if (fri) beregn(t.pladser.map((s, n) => (n === fri.n ? null : s)));
    }
  }
  vis(); fokus(`[data-vare="${vare}"]`);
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
