// Mængder i opskrifter. Forstår "1/2", "1 1/2", "1½", "0,5" og "2-3". Kan et tal ikke læses, står det uændret.
const BROEK = { "¼": .25, "½": .5, "¾": .75, "⅓": 1 / 3, "⅔": 2 / 3 };
export const etTal = (s) => {
  s = s.trim().replace(/[¼½¾⅓⅔]/g, (c) => ` ${BROEK[c]}`).replace(/(\d),(\d)/g, "$1.$2").trim();
  let sum = 0;
  for (const del of s.split(/\s+/)) {
    const b = del.match(/^(\d+)\/(\d+)$/), n = b ? b[1] / b[2] : /^\d*\.?\d+$/.test(del) ? Number(del) : NaN;
    if (Number.isNaN(n)) return NaN;
    sum += n;
  }
  return sum;
};
export const vis = (n) => {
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
