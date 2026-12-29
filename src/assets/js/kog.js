// Kogetilstand: ét trin ad gangen i stor skrift, og ure på de tider, der står i trinnet.
import { delTider, ur } from "./tid.js";
import { laes } from "./gemt.js";
import { hold } from "./vaagen.js";

const boks = document.querySelector(".kog"), start = document.querySelector("[data-kog]");
const $ = (v) => boks.querySelector(v);
const el = (tag, egenskaber = {}, ...boern) => { const e = Object.assign(document.createElement(tag), egenskaber); e.append(...boern); return e; };

if (boks && start && boks.showModal) {
  // Trinnene læses fra siden, så de altid er de samme.
  const trin = []; let gruppe = "";
  document.querySelectorAll(".fremgang > h3, .fremgang > ol > li").forEach((e) => { if (e.tagName === "H3") gruppe = e.textContent; else if (e.textContent.trim()) trin.push({ gruppe, tekst: e.textContent.trim() }); });
  const NOEGLE = `kog:${location.pathname}`, ing = document.querySelector(".opskrift .ingredienser"), panel = $("[data-ure]"), alarm = document.querySelector("[data-ur-alarm]");
  let nr = 0, ure = [], takt = 0, lyd = null;
  try { const g = JSON.parse(sessionStorage.getItem(NOEGLE)); nr = Math.min(Math.max(0, Number(g?.nr) || 0), trin.length - 1); ure = (Array.isArray(g?.ure) ? g.ure : []).filter((u) => Number.isFinite(u?.slut) && typeof u.navn === "string"); } catch { /* intet gemt */ }
  const gem = () => { try { sessionStorage.setItem(NOEGLE, JSON.stringify({ nr, ure: ure.map(({ navn, trin: t, slut, meldt }) => ({ navn, trin: t, slut, meldt })) })); } catch { /* uden lager virker det stadig, til siden lukkes */ } };

  function bip() {
    navigator.vibrate?.([300, 150, 300]);
    if (lyd?.state !== "running") return;
    for (const [i, hz] of [880, 1175, 880, 1175].entries()) {
      const o = lyd.createOscillator(), g = lyd.createGain(), t = lyd.currentTime + i * .22;
      o.frequency.value = hz; g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(.35, t + .02); g.gain.exponentialRampToValueAtTime(.0001, t + .2);
      o.connect(g).connect(lyd.destination); o.start(t); o.stop(t + .21);
    }
  }
  const taend = () => { try { lyd ??= new (window.AudioContext ?? window.webkitAudioContext)(); lyd.resume(); } catch { /* uden lyd vises beskeden stadig */ } };

  function tegnUre() {
    panel.hidden = !ure.length;
    panel.replaceChildren(...ure.map((u) => {
      const b = el("button", { type: "button", className: "knap-stille", textContent: "Stop" });
      b.setAttribute("aria-label", `Stop uret på ${u.navn}`);
      b.addEventListener("click", () => { ure = ure.filter((x) => x !== u); alarm.textContent = ""; gem(); tegnUre(); if (boks.open) (panel.querySelector("button") ?? $("[data-kog-naeste]")).focus(); });
      u.el = el("div", { className: "ur" }, u.tal = el("strong", {}), el("span", { textContent: `${u.navn}, trin ${u.trin}` }), b);
      return u.el;
    }));
    tik(); clearInterval(takt); takt = ure.length ? setInterval(tik, 500) : 0;
  }
  function tik() {
    const nu = Date.now();
    for (const u of ure) {
      const rest = (u.slut - nu) / 1000, slut = rest <= 0;
      u.tal.textContent = slut ? "Tiden er gået" : ur(rest); u.el.classList.toggle("ur-slut", slut);
      if (!slut) continue;
      if (!u.meldt) { u.meldt = true; alarm.textContent = `Tiden er gået: ${u.navn}, trin ${u.trin}`; gem(); }
      // Ringer hvert tredje sekund i det første minut.
      if (rest > -60 && nu - (u.bip ?? 0) >= 3000) { u.bip = nu; bip(); }
    }
  }

  function visTrin() {
    const { tekst, gruppe: g } = trin[nr], dele = delTider(tekst), harTid = dele.some((d) => d.sekunder);
    $("[data-kog-tal]").textContent = `Trin ${nr + 1} af ${trin.length}`;
    const p = el("p", { className: "kog-tekst" }, ...dele.map((d, i) => {
      // Tegnet lige efter en tid holdes på samme linje som tiden.
      const tegn = (t) => t?.match(/^[.,;:!)]+/)?.[0] ?? "";
      if (!d.sekunder) return dele[i - 1]?.sekunder ? d.tekst.slice(tegn(d.tekst).length) : d.tekst;
      const b = el("button", { type: "button", className: "tid", textContent: d.tekst });
      b.setAttribute("aria-label", `${d.tekst}, start ur`);
      b.addEventListener("click", () => { taend(); ure.push({ navn: d.tekst.replace(/\s+/g, " "), trin: nr + 1, slut: Date.now() + d.sekunder * 1000 }); gem(); tegnUre(); });
      return el("span", { className: "tid-hel" }, b, tegn(dele[i + 1]?.tekst));
    }));
    $("[data-kog-trin]").replaceChildren(...[g && el("p", { className: "kog-gruppe", textContent: g }), p, harTid && el("p", { className: "note", textContent: "Tryk på tiden for at starte et ur. Hold telefonen ulåst, så det kan ringe." })].filter(Boolean));
    $("[data-kog-forrige]").disabled = nr === 0; $("[data-kog-naeste]").textContent = nr === trin.length - 1 ? "Færdig" : "Næste";
    $(".kog-midt").scrollTop = 0; gem();
  }
  const naeste = () => { if (nr < trin.length - 1) { nr++; visTrin(); } };
  const forrige = () => { if (nr) { nr--; visTrin(); if (!nr) $("[data-kog-naeste]").focus(); } };

  // Ingredienserne kopieres, når der åbnes, så portioner og streger følger med. Et kryds her sættes også på siden.
  function visIngredienser() {
    const kopi = [...ing.querySelectorAll(":scope > h3, :scope > ul")].map((e) => e.cloneNode(true)), boksen = $("[data-kog-ing]"), note = laes().noter[document.querySelector(".gem[data-gem]").dataset.gem];
    boksen.replaceChildren(...(note ? [el("p", { className: "kog-note", textContent: `Min note: ${note}` })] : []), ...kopi);
    const paaSiden = [...ing.querySelectorAll("input")];
    boksen.querySelectorAll("input").forEach((i, n) => { i.checked = paaSiden[n].checked; i.addEventListener("change", () => { paaSiden[n].checked = i.checked; }); });
    const antal = ing.querySelector("output")?.textContent; $("summary").textContent = antal ? `Ingredienser til ${antal}` : "Ingredienser";
  }

  start.hidden = !trin.length;
  start.addEventListener("click", () => {
    visIngredienser(); visTrin(); $(".kog-midt").after(panel);
    boks.append(alarm); boks.showModal(); document.documentElement.classList.add("laast"); hold("kog", true); $("[data-kog-naeste]").focus();
  });
  // Lukkes boksen, tæller urene videre nederst på siden.
  boks.addEventListener("close", () => { document.body.append(panel, alarm); document.documentElement.classList.remove("laast"); hold("kog", false); start.focus({ preventScroll: true }); });
  $("[data-kog-luk]").addEventListener("click", () => boks.close());
  $("[data-kog-forrige]").addEventListener("click", forrige);
  $("[data-kog-naeste]").addEventListener("click", () => { if (nr < trin.length - 1) naeste(); else { nr = 0; gem(); boks.close(); } });
  boks.addEventListener("keydown", (e) => { if (e.target.matches("input")) return; if (e.key === "ArrowRight") naeste(); if (e.key === "ArrowLeft") forrige(); });
  let fra = null;
  $(".kog-midt").addEventListener("touchstart", (e) => { fra = e.touches.length === 1 ? e.touches[0] : null; }, { passive: true });
  $(".kog-midt").addEventListener("touchend", (e) => {
    if (!fra) return;
    const dx = e.changedTouches[0].clientX - fra.clientX, dy = e.changedTouches[0].clientY - fra.clientY; fra = null;
    if (Math.abs(dx) > 60 && Math.abs(dx) > 2 * Math.abs(dy)) (dx < 0 ? naeste : forrige)();
  }, { passive: true });
  document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && ure.length) { lyd?.resume(); tik(); } });
  document.body.append(panel, alarm); tegnUre();
}
