// Min kogebog. Alt ligger i browseren under én nøgle: gemte retter, egne noter og madplaner.
const NOEGLE = "kogebog", ADRESSE = /^[a-z0-9-]{1,120}$/;
const tom = () => ({ retter: {}, noter: {}, planer: [] });

// Tager kun det med, der ser rigtigt ud, så en ødelagt eller fremmed fil ikke kan vælte siden.
export function rens(raa) {
  const ud = tom(), objekt = (x) => (x && typeof x === "object" && !Array.isArray(x) ? Object.entries(x) : []);
  for (const [s, tid] of objekt(raa?.retter)) if (ADRESSE.test(s) && Number.isFinite(tid)) ud.retter[s] = tid;
  for (const [s, n] of objekt(raa?.noter)) if (ADRESSE.test(s) && typeof n === "string" && n.trim()) ud.noter[s] = n.slice(0, 2000);
  for (const p of Array.isArray(raa?.planer) ? raa.planer : []) {
    const retter = Array.isArray(p?.retter) ? p.retter.filter((s) => ADRESSE.test(s)).slice(0, 14) : [];
    if (retter.length && Number.isFinite(p.tid)) ud.planer.push({ tid: p.tid, retter, personer: p.personer >= 1 && p.personer <= 12 ? Math.round(p.personer) : 4 });
  }
  return ud;
}
const ens = (a, b) => a.retter.join() === b.retter.join();
// Lægger en kopi oven i det, der er. Er der en note begge steder, beholdes begge.
export function saml(a, b) {
  const noter = { ...b.noter, ...a.noter };
  for (const s in a.noter) if (b.noter[s] && !a.noter[s].includes(b.noter[s])) noter[s] = `${a.noter[s]}\n${b.noter[s]}`.slice(0, 2000);
  return { retter: { ...b.retter, ...a.retter }, noter, planer: [...a.planer, ...b.planer.filter((p) => !a.planer.some((x) => ens(x, p)))].sort((x, y) => y.tid - x.tid) };
}

export const laes = () => { try { return rens(JSON.parse(localStorage.getItem(NOEGLE))); } catch { return tom(); } };
// Giver false, når browseren ikke vil gemme, fx i et privat vindue uden lager.
export const skriv = (k) => { try { localStorage.setItem(NOEGLE, JSON.stringify(k)); return true; } catch { return false; } };
export const erGemt = (slug) => slug in laes().retter;
export const skift = (slug) => { const k = laes(); if (slug in k.retter) delete k.retter[slug]; else k.retter[slug] = Date.now(); return skriv(k) ? slug in k.retter : null; };
// En note gemmer også retten, ellers ville den være svær at finde igen.
export const gemNote = (slug, tekst) => { const k = laes(); if (tekst.trim()) { k.noter[slug] = tekst.slice(0, 2000); k.retter[slug] ??= Date.now(); } else delete k.noter[slug]; return skriv(k); };
export const gemPlan = (retter, personer) => { const k = laes(), ny = { tid: Date.now(), retter, personer }; k.planer = [ny, ...k.planer.filter((p) => !ens(p, ny))].slice(0, 50); return skriv(k); };
export const sletPlan = (tid) => { const k = laes(); k.planer = k.planer.filter((p) => p.tid !== tid); return skriv(k); };
