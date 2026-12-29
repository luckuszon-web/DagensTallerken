// Ren beregning af madplan og indkøbsseddel. Ingen adgang til siden, så den kan testes for sig.
import { etTal, vis } from "./tal.js";

export const aktive = (tilbud, dato, butikker) => tilbud.filter((t) => (!t.fra || t.fra <= dato) && (!t.til || t.til >= dato) && (!butikker?.length || butikker.includes(t.butik)));
const rabat = (t) => (t.foer > t.pris ? 1 - t.pris / t.foer : 0);
// Bedste tilbud pr. vare: størst rabat, når førprisen kendes, ellers det første.
export const bedste = (tilbud) => tilbud.reduce((m, t) => (!m.has(t.vare) || rabat(t) > rabat(m.get(t.vare)) ? m.set(t.vare, t) : m), new Map());

const varerI = (ret) => new Set(ret.i.filter(([v, , , , evt]) => v && !evt).map(([v]) => v));
// Forskellige grupper skal alle passe, men inden for råvare og type er ét match nok.
export const passer = (ret, oensker) => {
  const g = {};
  oensker.forEach((o) => (g[o.split(":")[0]] ??= []).push(o));
  return Object.entries(g).every(([navn, valg]) => (navn === "behov" ? valg.every((o) => ret.k.includes(o)) : valg.some((o) => ret.k.includes(o))));
};
export const iSaeson = (ret, dato) => { const m = Number(dato.slice(5, 7)); return !ret.saeson || (ret.saeson === "jul" ? m === 12 : m >= 4 && m <= 9); };
const tilfaeldig = (froe) => () => { froe = (froe + 0x6d2b79f5) | 0; let t = Math.imul(froe ^ (froe >>> 15), 1 | froe); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

// pladser: én pr. aften, enten adressen på en ret, der skal blive stående, eller null.
export function lavPlan({ retter, varer, tilbud, pladser, oensker = [], skal = [], undgaa = [], froe = 1, dato }) {
  const paaTilbud = bedste(tilbud), kast = tilfaeldig(froe), plan = pladser.map((s) => retter.find((r) => r.s === s) ?? null);
  const egnede = retter.filter((r) => iSaeson(r, dato) && passer(r, oensker)), stoej = new Map(egnede.map((r) => [r, kast() * 1.5]));
  const koedI = (r) => new Set([...varerI(r)].filter((v) => varer[v].vaegt === 3).map((v) => varer[v].koed).filter(Boolean));
  const koedvalg = oensker.some((o) => o.startsWith("raavare:"));
  for (let n = 0; n < plan.length; n++) {
    if (plan[n]) continue;
    const valgte = plan.filter(Boolean), brugt = new Set(valgte.flatMap((r) => [...varerI(r)])), koed = {}, typer = {};
    valgte.forEach((r) => { koedI(r).forEach((k) => (koed[k] = (koed[k] ?? 0) + 1)); r.k.filter((k) => k.startsWith("type:")).forEach((k) => (typer[k] = (typer[k] ?? 0) + 1)); });
    const mangler = skal.filter((v) => !brugt.has(v));
    const point = (r) => {
      let hoved = 0, side = 0, delt = 0, krav = 0;
      for (const v of varerI(r)) {
        const t = paaTilbud.get(v);
        if (mangler.includes(v)) krav += 20;
        if (!t) continue;
        if (varer[v].vaegt === 3) hoved = Math.max(hoved, 3 * (1 + rabat(t))); else if (varer[v].vaegt) side += 1 + rabat(t);
        if (brugt.has(v) && varer[v].vaegt > 1) delt = 2;
      }
      return krav + hoved + Math.min(side, 3) + delt - r.k.reduce((s, k) => s + (typer[k] ?? 0), 0) + stoej.get(r);
    };
    const frie = egnede.filter((r) => !plan.includes(r)), uden = (l) => { const x = l.filter((r) => !undgaa.includes(r.s)); return x.length ? x : l; };
    const varieret = frie.filter((r) => koedvalg || ![...koedI(r)].some((k) => koed[k] >= 2));
    const mulige = uden(varieret.length ? varieret : frie);
    plan[n] = mulige.reduce((b, r) => { const p = point(r); return !b || p > b[0] ? [p, r] : b; }, null)?.[1] ?? null;
  }
  return plan.map((r) => r && { ret: r, tilbud: [...varerI(r)].filter((v) => paaTilbud.has(v)).sort((a, b) => varer[b].vaegt - varer[a].vaegt).map((v) => paaTilbud.get(v)) });
}

// Tilbudsvarer, der bliver brugt på mere end én aften.
export const deltes = (plan, varer) => {
  const m = new Map();
  plan.forEach((p, n) => p?.tilbud.forEach((t) => { if (varer[t.vare].vaegt > 1) m.set(t.vare, [...(m.get(t.vare) ?? []), n]); }));
  return [...m].filter(([, n]) => n.length > 1).map(([vare, aftener]) => ({ vare, aftener }));
};

const ML = { ml: 1, tsk: 5, spsk: 15, spæk: 15, sosk: 15, dl: 100, l: 1000, liter: 1000 }, G = { g: 1, gram: 1, gr: 1, kg: 1000 };
const ENTAL = { dåser: "dåse", poser: "pose", bundter: "bundt", pakker: "pakke", bakker: "bakke", kugler: "kugle", håndfuld: "håndfuld", håndfulde: "håndfuld", kartoner: "karton", flasker: "flaske", ruder: "rude", lille: "stk", små: "stk", mellem: "stk", stor: "stk", store: "stk", stort: "stk", stykker: "stk", stykke: "stk", styk: "stk" };
const FLERTAL = { dåse: "dåser", pose: "poser", bundt: "bundter", pakke: "pakker", bakke: "bakker", kugle: "kugler", håndfuld: "håndfulde", karton: "kartoner", flaske: "flasker", rude: "ruder" };
const op = (n) => Math.ceil(n - .05);
const skriv = (enhed, n) => {
  if (enhed === "g") return n >= 1000 ? `${vis(Math.round(n / 50) / 20)} kg` : `${Math.max(n < 10 ? 1 : 5, n < 10 ? Math.round(n) : Math.round(n / 5) * 5)} g`;
  if (enhed === "ml") return n >= 1000 ? `${vis(n / 1000)} liter` : n >= 100 ? `${vis(Math.round(n / 25) / 4)} dl` : n >= 15 ? `${vis(Math.ceil(n / 7.5 - .05) / 2)} spsk` : `${vis(Math.max(.5, Math.ceil(n / 2.5 - .05) / 2))} tsk`;
  const antal = op(n); return `${antal} ${antal > 1 ? FLERTAL[enhed] ?? enhed : enhed}`;
};

// Samme vare lægges sammen. Mængder, der ikke kan regnes om til hinanden, står side om side.
export function indkoeb(plan, { varer, afdelinger, personer }) {
  const linjer = new Map();
  for (const p of plan) for (const [vare, maengde, enhed, tekst, evt] of p?.ret.i ?? []) {
    if (vare && varer[vare].afdeling === "vand") continue;
    // Brede grupper som "andre krydderier" vises med forfatterens egne ord.
    const egne = !vare || varer[vare].samlet, id = egne ? `${vare}:${tekst.toLowerCase()}` : vare, t = p.tilbud.find((x) => x.vare === vare);
    if (!linjer.has(id)) linjer.set(id, { id, vare, navn: egne ? tekst[0].toUpperCase() + tekst.slice(1) : varer[vare].navn, afdeling: vare ? varer[vare].afdeling : "andet", basis: Boolean(vare && varer[vare].basis), tilbud: null, sum: new Map(), tekster: new Set(), til: new Set(), evt: true });
    const l = linjer.get(id), n = maengde ? Math.max(...String(maengde).split("-").map(etTal)) * personer / p.ret.p : NaN, e = enhed.toLowerCase().replace(/\.$/, "").trim();
    l.tilbud ??= t ?? null; l.til.add(p.ret.t); l.tekster.add(tekst); l.evt &&= Boolean(evt);
    if (Number.isNaN(n)) continue;
    const [navn, faktor] = G[e] ? ["g", G[e]] : ML[e] ? ["ml", ML[e]] : [ENTAL[e] ?? (e || "stk"), 1];
    l.sum.set(navn, (l.sum.get(navn) ?? 0) + n * faktor);
  }
  const alle = [...linjer.values()].map(({ sum, tekster, til, ...l }) => {
    // "2 svinemørbrad à ca. 500 g": stykvægten er god at have med i butikken.
    const hver = tekster.size === 1 && l.vare && !varer[l.vare].samlet && [...tekster][0].match(/(?:[àá]|\bpå)\s*((?:ca\.?\s*)?[\d.,-]+\s*(?:gram|kg|g))\b/i)?.[1];
    return { ...l, maengde: [...sum].map(([e, n]) => skriv(e, n)).join(" + "), hver: hver || null, til: [...til] };
  });
  const sorter = (l) => l.sort((a, b) => a.navn.localeCompare(b.navn, "da")), orden = Object.keys(afdelinger), butikker = [...new Set(alle.filter((l) => l.tilbud).map((l) => l.tilbud.butik))].sort((a, b) => a.localeCompare(b, "da"));
  return [
    ...butikker.map((b) => ({ id: `butik:${b}`, titel: `Tilbud i ${b}`, linjer: sorter(alle.filter((l) => l.tilbud?.butik === b)) })),
    ...orden.map((a) => ({ id: a, titel: afdelinger[a], linjer: sorter(alle.filter((l) => !l.tilbud && !l.basis && l.afdeling === a)) })),
    { id: "hjemme", titel: "Har du nok hjemme?", linjer: sorter(alle.filter((l) => !l.tilbud && l.basis)) },
  ].filter((g) => g.linjer.length);
}

// Delelinket indeholder kun retter og antal personer.
export const tilLink = (plan, personer) => `?${new URLSearchParams({ retter: plan.filter(Boolean).map((p) => p.ret.s).join(","), personer })}`;
export const fraLink = (soeg, retter) => {
  const p = new URLSearchParams(soeg), kendt = new Set(retter.map((r) => r.s)), slugs = (p.get("retter") ?? "").split(",").filter((s) => kendt.has(s)).slice(0, 7), n = Number(p.get("personer"));
  return slugs.length ? { retter: [...new Set(slugs)], personer: n >= 1 && n <= 12 ? Math.round(n) : 4 } : null;
};
