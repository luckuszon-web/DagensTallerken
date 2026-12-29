// Prøveperioden: kun disse sider bygges. ALLE=1 bygger hele siden. Slettes, når designet er godkendt.
export const PROEVE = ["/", "/alle-opskrifter/aftensmad/", "/bagt-laks-med-floedeost/"];
export const ALLE = process.env.ALLE === "1";
export const bygges = (sti) => ALLE || PROEVE.includes(sti);
