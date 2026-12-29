// Holder skærmen tændt, så længe mindst én har bedt om det. Browseren slipper låsen, når fanen skjules, så den tages igen bagefter.
export const kanHolde = "wakeLock" in navigator;
const hvem = new Set(); let laas = null;
const tag = async () => { if (!kanHolde || (laas && !laas.released)) return kanHolde; try { laas = await navigator.wakeLock.request("screen"); return true; } catch { return false; } };
export async function hold(navn, til) {
  if (til) { hvem.add(navn); const ok = await tag(); if (!ok) hvem.delete(navn); else if (!hvem.size) { laas?.release(); laas = null; } return ok; }
  hvem.delete(navn); if (!hvem.size) { const l = laas; laas = null; await l?.release(); } return true;
}
if (kanHolde) document.addEventListener("visibilitychange", () => { if (hvem.size && document.visibilityState === "visible") tag(); });
