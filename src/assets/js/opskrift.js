// Portionsregner. Forstår "1/2", "1 1/2", "1½", "0,5" og "2-3". Kan et tal ikke læses, står det uændret.
const BROEK = { "¼": .25, "½": .5, "¾": .75, "⅓": 1 / 3, "⅔": 2 / 3 };
const etTal = (s) => {
  s = s.trim().replace(/[¼½¾⅓⅔]/g, (c) => ` ${BROEK[c]}`).replace(/(\d),(\d)/g, "$1.$2").trim();
  let sum = 0;
  for (const del of s.split(/\s+/)) {
    const b = del.match(/^(\d+)\/(\d+)$/), n = b ? b[1] / b[2] : /^\d*\.?\d+$/.test(del) ? Number(del) : NaN;
    if (Number.isNaN(n)) return NaN;
    sum += n;
  }
  return sum;
};
const vis = (n) => {
  if (n >= 20) return String(Math.round(n));
  const hel = Math.floor(n + .04), rest = n - hel;
  if (Math.abs(rest) <= .04) return String(hel);
  const tegn = Object.entries(BROEK).find(([, v]) => Math.abs(v - rest) <= .04)?.[0];
  return tegn ? `${hel || ""}${tegn}` : n.toLocaleString("da-DK", { maximumFractionDigits: 1 });
};
export const skaler = (tekst, faktor) => {
  if (faktor === 1) return tekst;
  const tal = tekst.split("-").map(etTal);
  return tal.length > 2 || tal.some(Number.isNaN) ? tekst : tal.map((n) => vis(n * faktor)).join("-");
};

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
