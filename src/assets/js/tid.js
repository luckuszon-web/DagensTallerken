// Finder tider i et trin, så de kan blive til ure. Er en tid ikke skrevet som tal, bliver den ikke til et ur.
const TAL = "(?:\\d+\\s*[½¼¾]|\\d+\\s+\\d\\/\\d|\\d+\\/\\d+|\\d+(?:[.,]\\d+)?|[½¼¾]|halvanden|en halv|et halvt|en|et|ét|én|to|tre)";
const ENHED = "(timer?|times(?= tid)|minutter|minuts(?= tid)|minut|min|sekunder|sekund|sek|kvarters(?= tid)|kvarter)";
const TID = new RegExp(`(?<![\\wæøåÆØÅ/.,½¼¾-])(${TAL})(?:\\s*(?:-|–|til|eller)\\s*${TAL})?\\s*${ENHED}(?![\\wæøåÆØÅ])`, "gi");
const ORD = { halvanden: 1.5, "en halv": .5, "et halvt": .5, en: 1, et: 1, ét: 1, én: 1, to: 2, tre: 3 }, BROEK = { "½": .5, "¼": .25, "¾": .75 };
const tal = (s) => {
  s = s.toLowerCase().trim();
  if (s in ORD) return ORD[s];
  return s.replace(/[½¼¾]/g, (c) => ` ${BROEK[c]}`).replace(",", ".").trim().split(/\s+/).reduce((sum, d) => { const [a, b] = d.split("/"); return sum + (b ? a / b : Number(a)); }, 0);
};
const sekunder = (enhed) => (/^time/i.test(enhed) ? 3600 : /^kvarter/i.test(enhed) ? 900 : /^min/i.test(enhed) ? 60 : 1);

// Deler teksten i stykker: { tekst } eller { tekst, sekunder }. Ved "20-25 minutter" tæller den korteste tid, så man kigger i tide.
export function delTider(tekst) {
  const fund = [];
  for (const f of tekst.matchAll(TID)) {
    const fra = f.index, til = fra + f[0].length, sek = Math.round(tal(f[1]) * sekunder(f[2])), forrige = fund.at(-1);
    if (/\b(hvert?|hver|for)\s*$/i.test(tekst.slice(0, fra)) || (/^\.?\s*(før|inden)(?![a-zæøå])/i.test(tekst.slice(til)) && /(^|[.,]\s*)[^.]*(\btag\b[^.]*\bud\b|\btænd\b|køleskab|\bfryser)[^.]*$/i.test(tekst.slice(0, fra))) || sek < 10 || sek > 86400) continue;
    // "1 time og 20 minutter" er én tid.
    if (forrige && forrige.enhed === 3600 && sekunder(f[2]) === 60 && /^\s*(og)?\s*$/i.test(tekst.slice(forrige.til, fra))) { forrige.til = til; forrige.sekunder += sek; continue; }
    fund.push({ fra, til, sekunder: sek, enhed: sekunder(f[2]) });
  }
  const ud = []; let pos = 0;
  for (const f of fund) { if (f.fra > pos) ud.push({ tekst: tekst.slice(pos, f.fra) }); ud.push({ tekst: tekst.slice(f.fra, f.til), sekunder: f.sekunder }); pos = f.til; }
  if (pos < tekst.length) ud.push({ tekst: tekst.slice(pos) });
  return ud;
}
export const ur = (s) => { s = Math.max(0, Math.ceil(s)); const t = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = String(s % 60).padStart(2, "0"); return t ? `${t}:${String(m).padStart(2, "0")}:${r}` : `${m}:${r}`; };
