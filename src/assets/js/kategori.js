import { norm } from "./data.js";

// "Tilbage" går til den side, man kom fra. Kom man udefra, virker den som et link til kategorien ovenover.
document.querySelector("[data-tilbage]")?.addEventListener("click", (e) => {
  if (e.ctrlKey || e.metaKey || e.shiftKey || history.length < 2 || !document.referrer.startsWith(`${location.origin}/`)) return;
  e.preventDefault(); history.back();
});

const form = document.getElementById("filtre"), liste = document.querySelector("[data-liste]"), q = document.getElementById("q");
const knapFlere = document.querySelector("[data-flere]"), nulstil = document.querySelector("[data-nulstil]"), aabn = document.querySelector("[data-aabn-filtre]");
const PR_GANG = 24, GRUPPER = ["tid", "raavare", "type", "behov"], emne = document.getElementById("emne");
const kort = [...liste.children].map((el) => ({ el, tegn: new Set(el.dataset.f.split(" ")), tekst: norm(`${el.querySelector(".kort-titel").textContent} ${el.dataset.f.replace(/\w+:/g, "").replace(/-/g, " ")}`) }));
let graense = PR_GANG;

// Startvalg fra adressen, så et filter kan deles og huskes ved tilbage-knappen.
const fra = new URLSearchParams(location.search);
q.value = fra.get("q") ?? "";
form.querySelectorAll("input[type=checkbox]").forEach((b) => { b.checked = (fra.get(b.name) ?? "").split(",").includes(b.value); });

if (emne) emne.value = fra.get("emne") ?? "";
if (emne && emne.selectedIndex < 0) emne.value = "";

const valgte = () => Object.fromEntries(GRUPPER.map((g) => [g, [...form.querySelectorAll(`input[name=${g}]:checked`)].map((b) => `${g}:${b.value}`)]));
// "Kylling" og "Pasta" giver retter med begge dele. Kun ved slags ret er én af de valgte nok, da en ret sjældent er to slags.
const passer = (k, v, ord, uden) => ord.every((o) => k.tekst.includes(o)) && (!emne?.value || k.tegn.has(`emne:${emne.value}`)) && GRUPPER.every((g) => g === uden || !v[g].length || v[g][g === "type" ? "some" : "every"]((t) => k.tegn.has(t)));

function opdater() {
  const v = valgte(), ord = norm(q.value).split(" ").filter(Boolean), traf = kort.filter((k) => passer(k, v, ord));
  const med = new Set(traf.slice(0, graense));
  kort.forEach((k) => { k.el.hidden = !med.has(k); });
  const n = traf.length, tekst = n === 1 ? "1 ret" : `${n} retter`, antalValg = GRUPPER.reduce((s, g) => s + v[g].length, emne?.value ? 1 : 0);
  document.querySelector("[data-tal]").textContent = tekst;
  document.querySelector("[data-vis]").textContent = n ? `Vis ${tekst}` : "Ingen retter passer";
  document.querySelector("[data-tom]").hidden = n > 0;
  knapFlere.parentElement.hidden = n <= graense;
  nulstil.hidden = !antalValg && !ord.length;
  aabn.textContent = antalValg ? `Filtrér (${antalValg})` : "Filtrér";
  form.querySelectorAll("input[type=checkbox]").forEach((b) => {
    const t = kort.filter((k) => k.tegn.has(`${b.name}:${b.value}`) && passer(k, v, ord, b.name === "type" ? "type" : null)).length;
    b.closest("label").querySelector("[data-antal]").textContent = t;
    b.disabled = !t && !b.checked;
  });
  const ny = new URLSearchParams();
  if (q.value.trim()) ny.set("q", q.value.trim());
  if (emne?.value) ny.set("emne", emne.value);
  GRUPPER.forEach((g) => v[g].length && ny.set(g, v[g].map((t) => t.split(":")[1]).join(",")));
  history.replaceState(null, "", ny.size ? `?${ny.toString().replace(/%2C/g, ",")}` : location.pathname);
}
const start = () => { graense = PR_GANG; opdater(); };
form.addEventListener("input", start);
form.addEventListener("submit", (e) => { e.preventDefault(); luk(); });
nulstil.addEventListener("click", () => { q.value = ""; if (emne) emne.value = ""; form.querySelectorAll("input:checked").forEach((b) => { b.checked = false; }); start(); });
knapFlere.addEventListener("click", () => {
  const foer = kort.filter((k) => !k.el.hidden).length;
  graense += PR_GANG; opdater();
  kort.filter((k) => !k.el.hidden)[foer]?.el.querySelector("a").focus({ preventScroll: true });
});

// På mobil åbner filtrene i fuld skærm.
const luk = () => { form.classList.remove("er-aaben"); document.documentElement.classList.remove("laast"); aabn.focus({ preventScroll: true }); };
aabn.addEventListener("click", () => { form.classList.add("er-aaben"); document.documentElement.classList.add("laast"); form.querySelector("[data-luk-filtre]").focus(); });
form.querySelectorAll("[data-luk-filtre]").forEach((b) => b.addEventListener("click", luk));
document.addEventListener("keydown", (e) => e.key === "Escape" && form.classList.contains("er-aaben") && luk());
opdater();
