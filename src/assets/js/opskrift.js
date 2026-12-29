// Portionsregner, print og tændt skærm.
import { skaler } from "./tal.js";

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

// Hold skærmen tændt, mens der laves mad.
const vaagen = document.querySelector("[data-vaagen]");
if (vaagen && "wakeLock" in navigator) {
  let laas = null, oensket = false;
  const tekst = () => { vaagen.setAttribute("aria-pressed", String(oensket)); vaagen.textContent = oensket ? "Skærmen holdes tændt" : "Hold skærmen tændt"; };
  const tag = async () => { try { laas = await navigator.wakeLock.request("screen"); } catch { oensket = false; } tekst(); };
  vaagen.hidden = false;
  vaagen.addEventListener("click", async () => { oensket = !oensket; if (oensket) await tag(); else { await laas?.release(); laas = null; tekst(); } });
  document.addEventListener("visibilitychange", () => { if (oensket && document.visibilityState === "visible") tag(); });
}
