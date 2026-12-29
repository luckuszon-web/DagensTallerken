// Ren beregning til "Tøm køleskabet": hvad har man skrevet, og hvilke retter bruger mest af det?
import { lavGenkender } from "./varer.js";

// Ord, der dækker flere udskæringer.
const BREDE = {
  kylling: { navn: "Kylling", ids: ["kyllingebryst", "kyllingelaar", "hel-kylling"] },
  fisk: { navn: "Fisk", ids: ["hvid-fisk", "laks", "tun"] },
  svinekoed: { navn: "Svinekød", ids: ["svinekoed", "svinemoerbrad", "koteletter", "nakke", "flaeskesteg"] },
  "hakket-koed": { navn: "Hakket kød", ids: ["hakket-koed", "hakket-oksekoed", "hakket-svinekoed", "kalv-og-flaesk", "hakket-kylling"] },
};
const lille = (s) => s.toLowerCase().trim();

export function lavMatch({ varer, retter }) {
  const genkend = lavGenkender(varer), nr = new Map(varer.map((v, i) => [v.id, i]));
  const vare = (id) => { const b = BREDE[id], v = varer[nr.get(id)]; return b || v ? { id, navn: b?.navn ?? v.navn, numre: new Set((b?.ids ?? [id]).map((x) => nr.get(x))) } : null; };
  const find = (tekst) => { const t = lille(tekst), b = Object.keys(BREDE).find((k) => lille(BREDE[k].navn) === t), v = varer.find((x) => lille(x.navn) === t); return b ?? v?.id ?? null; };

  // "squash, fløde og spidskål" bliver til tre varer. Det ukendte kommer tilbage, så det kan siges højt.
  const laes = (tekst) => {
    const hel = find(tekst), dele = hel ? [tekst] : tekst.split(/[,;\n]|\s(?:og|samt)\s/i).map((d) => d.trim()).filter(Boolean), ids = [], ukendt = [];
    for (const d of dele) {
      const id = find(d) ?? genkend(d), ord = d.split(/\s+/).map((o) => find(o) ?? genkend(o));
      // "gulerod kartoffel" uden komma er to varer.
      if (!find(d) && ord.length > 1 && ord.every(Boolean) && new Set(ord).size === ord.length && ord.includes(id)) { ids.push(...ord); continue; }
      if (id && vare(id)) ids.push(id); else ukendt.push(d);
    }
    return { ids: [...new Set(ids)], ukendt };
  };

  const soeg = (ids, { aftensmad = false, hurtig = false, udenBasis = false } = {}) => {
    const har = ids.map(vare).filter(Boolean);
    return retter.filter(([, , m]) => (!aftensmad || m & 1) && (!hurtig || m & 2)).map(([slug, titel, maerker, indhold]) => {
      const brugt = new Set(), mangler = new Map();
      for (const i of indhold) {
        const n = Array.isArray(i) ? i[0] : i, tekst = Array.isArray(i) ? i[1] : typeof i === "string" ? i : lille(varer[n].navn), h = har.find((x) => x.numre.has(n));
        if (h) brugt.add(h); else if (typeof i === "string" || udenBasis || !varer[n].basis) mangler.set(tekst, typeof i === "string" ? 0 : varer[n].vaegt);
      }
      return { slug, titel, hurtig: Boolean(maerker & 2), brugt: [...brugt].map((h) => lille(h.navn)), mangler: [...mangler].sort((a, b) => b[1] - a[1]).map(([t]) => t), vaegt: [...brugt].reduce((s, h) => s + Math.max(...[...h.numre].map((n) => varer[n].vaegt)), 0) };
    }).filter((r) => r.brugt.length).sort((a, b) => b.brugt.length - a.brugt.length || a.mangler.length - b.mangler.length || b.vaegt - a.vaegt || a.titel.localeCompare(b.titel, "da"));
  };

  // De råvarer, flest opskrifter bruger.
  const antal = new Map();
  for (const [, , , indhold] of retter) for (const i of indhold) if (typeof i === "number") antal.set(i, (antal.get(i) ?? 0) + 1);
  const populaere = [...antal].filter(([n]) => varer[n].vaegt).sort((a, b) => b[1] - a[1]).map(([n]) => varer[n].id);
  return { vare, laes, soeg, populaere, navne: [...new Set([...Object.values(BREDE), ...varer].map((v) => v.navn))].sort((a, b) => a.localeCompare(b, "da")) };
}
