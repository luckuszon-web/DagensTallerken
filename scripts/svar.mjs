// Finder forfatterens eget svar på et spørgsmål i en opskrifts tekst. Bruges af FAQ'en, så svaret kun står ét sted.
export function findSvar(tekst, spoergsmaal) {
  const l = tekst.split("\n"), sp = (x) => (x.match(/^#{2,4}\s+(.+\?)\s*$/) ?? x.match(/^\*\*([^*]+\?)\*\*\s*$/))?.[1].replace(/\*/g, "").trim();
  const i = l.findIndex((x) => sp(x) === spoergsmaal);
  if (i < 0) return null;
  const n = l.findIndex((x, j) => j > i && (/^#{1,4}\s/.test(x) || sp(x)));
  return l.slice(i + 1, n < 0 ? undefined : n).join("\n").replace(/<figure>[\s\S]*?<\/figure>/g, "").replace(/\[\[[^\]]+\]\]/g, "").replace(/ +/g, " ").trim() || null;
}
