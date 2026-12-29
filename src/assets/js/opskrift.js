// Portionsregner, print, egen note og tændt skærm.
import { skaler } from "./tal.js";
import { gemNote, laes } from "./gemt.js";
import { visHjerte } from "./hjerte.js";
import { hold, kanHolde } from "./vaagen.js";
import "./kog.js";

const del = document.querySelector(".ingredienser"), portioner = document.querySelector(".portioner");
if (portioner) {
  const basis = Number(del.dataset.portioner), ud = portioner.querySelector("output"), enhed = ud.textContent.trim().replace(/^\d+\s*/, "");
  const trin = basis >= 10 ? Math.max(1, Math.round(basis / 4)) : 1, faerre = portioner.querySelector("[data-faerre]");
  let antal = basis;
  const saet = (n) => {
    antal = n; ud.textContent = `${n} ${n === 1 && enhed === "personer" ? "person" : enhed}`; faerre.disabled = n - trin < 1;
    del.querySelectorAll("[data-maengde]").forEach((e) => { e.textContent = skaler(e.dataset.maengde, n / basis); });
  };
  faerre.addEventListener("click", () => saet(antal - trin));
  portioner.querySelector("[data-fler]").addEventListener("click", () => saet(antal + trin));
  portioner.hidden = false; saet(basis);
}

document.querySelector("[data-print]")?.addEventListener("click", () => print());

// Egen note. Den gemmes, mens der skrives, og kommer med på print.
const noteboks = document.querySelector("[data-note]");
if (noteboks) {
  const felt = noteboks.querySelector("textarea"), hjerte = document.querySelector(".gem[data-gem]"), slug = hjerte.dataset.gem, status = noteboks.querySelector("[data-note-status]");
  const spejl = () => { noteboks.querySelector("[data-note-print]").textContent = felt.value.trim() ? `Min note: ${felt.value.trim()}` : ""; felt.style.height = "auto"; felt.style.height = `${felt.scrollHeight + 4}px`; };
  let vent;
  const gem = () => { clearTimeout(vent); vent = 0; status.textContent = gemNote(slug, felt.value) ? (felt.value.trim() ? "Gemt i din kogebog." : "Noten er slettet.") : "Din browser vil ikke gemme noten."; visHjerte(hjerte); };
  felt.value = laes().noter[slug] ?? ""; noteboks.hidden = false; spejl();
  felt.addEventListener("input", () => { spejl(); clearTimeout(vent); vent = setTimeout(gem, 500); });
  addEventListener("pagehide", () => vent && gem());
}

// Hold skærmen tændt, mens der laves mad.
const vaagen = document.querySelector("[data-vaagen]");
if (vaagen && kanHolde) {
  let til = false;
  vaagen.hidden = false;
  vaagen.addEventListener("click", async () => { til = await hold("knap", !til) && !til; vaagen.setAttribute("aria-pressed", String(til)); vaagen.textContent = til ? "Skærmen holdes tændt" : "Hold skærmen tændt"; });
}
