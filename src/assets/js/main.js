import { retter, norm } from "./data.js";
import { saetHjerter, visHjerte } from "./hjerte.js";

saetHjerter();
document.querySelectorAll(".gem[data-gem]").forEach((b) => { visHjerte(b); b.hidden = false; });

// Mobilmenu med luk-ikon og Escape.
const menu = document.getElementById("menu"), menuknap = document.querySelector(".menuknap");
const saetMenu = (aaben) => {
  menu.classList.toggle("er-aaben", aaben);
  menuknap.setAttribute("aria-expanded", String(aaben));
  menuknap.setAttribute("aria-label", aaben ? "Luk menu" : "Åbn menu");
};
menuknap.addEventListener("click", () => saetMenu(!menu.classList.contains("er-aaben")));
document.addEventListener("keydown", (e) => e.key === "Escape" && saetMenu(false));

// Søgeboksen i toppen.
const boks = document.querySelector(".soegeboks");
document.querySelector("[data-aabn-soeg]").addEventListener("click", () => { saetMenu(false); boks.showModal(); boks.querySelector("input").focus(); });
document.querySelector("[data-luk-soeg]").addEventListener("click", () => boks.close());
boks.addEventListener("click", (e) => e.target === boks && boks.close());

// Alle ord skal findes. Ord i titlen vejer tungere end ord i ingredienserne.
function find(alle, q) {
  const ord = norm(q).split(" ").filter(Boolean);
  return alle.map((r) => {
    let point = 0;
    for (const o of ord) {
      const p = r.norm.startsWith(o) ? 6 : ` ${r.norm}`.includes(` ${o}`) ? 5 : r.norm.includes(o) ? 3 : ` ${r.ord}`.includes(` ${o}`) ? 1 : 0;
      if (!p) return [0, r];
      point += p;
    }
    return [point, r];
  }).filter(([p]) => p).sort((a, b) => b[0] - a[0]).map(([, r]) => r);
}

document.querySelectorAll("[data-soeg]").forEach((form) => {
  const felt = form.querySelector("input"), svar = form.querySelector("[data-svar]"), status = form.querySelector("[data-status]");
  const VIS = 12;
  let lukket = false; // Escape lukker svarene, indtil der skrives igen
  async function soeg() {
    const q = felt.value.trim();
    if (norm(q).length < 2) { svar.hidden = true; svar.replaceChildren(); status.textContent = ""; return; }
    let fundet;
    try { fundet = find(await retter(), q); } catch { svar.hidden = false; svar.textContent = "Søgningen kunne ikke hentes. Prøv igen om lidt."; return; }
    if (lukket || felt.value.trim() !== q) return;
    svar.replaceChildren(...fundet.slice(0, VIS).map((r) => {
      const a = document.createElement("a"), img = document.createElement("img"), t = document.createElement("span");
      a.href = r.url; img.src = r.lille; img.alt = ""; img.width = img.height = 56; t.textContent = r.titel;
      a.append(img, t);
      if (r.hurtig) { const m = document.createElement("small"); m.textContent = "30 minutter"; t.append(m); }
      return a;
    }));
    const tekst = !fundet.length ? `Ingen opskrifter med "${q}". Prøv en enkelt ingrediens.` : fundet.length > VIS ? `De ${VIS} bedste af ${fundet.length} opskrifter` : fundet.length === 1 ? "1 opskrift" : `${fundet.length} opskrifter`;
    const p = document.createElement("p"); p.textContent = tekst; svar.append(p);
    status.textContent = tekst; svar.hidden = false;
  }
  felt.addEventListener("focus", () => retter().catch(() => {}), { once: true });
  felt.addEventListener("input", () => { lukket = false; soeg(); });
  felt.addEventListener("focus", soeg);
  form.addEventListener("submit", (e) => { e.preventDefault(); svar.querySelector("a")?.focus(); });
  form.addEventListener("keydown", (e) => {
    const links = [...svar.querySelectorAll("a")], i = links.indexOf(document.activeElement);
    if (e.key === "Escape" && !svar.hidden && !form.closest("dialog")) { lukket = true; svar.hidden = true; felt.focus(); }
    if (e.key === "ArrowDown" && links.length) { e.preventDefault(); (links[i + 1] ?? links[0]).focus(); }
    if (e.key === "ArrowUp" && i >= 0) { e.preventDefault(); (links[i - 1] ?? felt).focus(); }
  });
  if (!form.closest("dialog")) document.addEventListener("click", (e) => { if (!form.contains(e.target)) svar.hidden = true; });
});
