// Hjerteknappen på opskrifter og kort.
import { erGemt, laes, skift } from "./gemt.js";
const HJERTE = '<svg viewBox="0 0 24 24" width="24" height="24" aria-hidden="true"><path d="M12 20.3S3.5 15.4 3.5 9.2A4.7 4.7 0 0 1 12 6.5a4.7 4.7 0 0 1 8.5 2.7c0 6.2-8.5 11.1-8.5 11.1Z"/></svg>';
const adresse = (a) => new URL(a.href).pathname.split("/").filter(Boolean).at(-1);

export const visHjerte = (b, gemt = erGemt(b.dataset.gem)) => {
  b.setAttribute("aria-pressed", String(gemt));
  const t = b.querySelector("[data-tekst]"); if (t) t.textContent = gemt ? "Gemt" : "Gem";
};
export function saetHjerter(omraade = document) {
  const gemte = laes().retter;
  omraade.querySelectorAll("a.kort").forEach((a) => {
    if (a.parentElement.classList.contains("kort-boks")) return;
    const slug = adresse(a), boks = document.createElement("div"), b = document.createElement("button");
    boks.className = "kort-boks"; b.className = "hjerte"; b.type = "button"; b.dataset.gem = slug; b.innerHTML = HJERTE;
    b.setAttribute("aria-label", `Gem ${a.querySelector(".kort-titel").textContent} i min kogebog`);
    a.replaceWith(boks); boks.append(a, b); visHjerte(b, slug in gemte);
  });
}
document.addEventListener("click", (e) => {
  const b = e.target.closest("[data-gem]");
  if (!b) return;
  const gemt = skift(b.dataset.gem);
  if (gemt === null) { alert("Din browser vil ikke gemme. Prøv i et almindeligt vindue i stedet for et privat."); return; }
  document.querySelectorAll(`[data-gem="${b.dataset.gem}"]`).forEach((x) => visHjerte(x, gemt));
  document.dispatchEvent(new CustomEvent("kogebog"));
});
const opdater = () => { const g = laes().retter; document.querySelectorAll("[data-gem]").forEach((b) => visHjerte(b, b.dataset.gem in g)); };
addEventListener("storage", opdater); addEventListener("pageshow", (e) => e.persisted && opdater());
