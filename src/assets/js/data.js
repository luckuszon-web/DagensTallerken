// Søgeindekset hentes først, når nogen skal bruge det.
export const rod = new URL("../../", import.meta.url);
let hentet;
export const retter = () => (hentet ??= fetch(new URL(`soeg.json${new URL(import.meta.url).search}`, rod)).then((r) => r.json()).then(({ bygget, retter }) =>
  retter.map(([slug, titel, hurtig, dagens, ord]) => ({
    slug, titel, hurtig, dagens, ord, norm: norm(titel),
    url: !bygget || bygget.includes(`/${slug}/`) ? new URL(`${slug}/`, rod).href : `https://dagenstallerken.dk/${slug}/`,
    lille: new URL(`assets/img/opskrifter/${slug}-480.webp`, rod).href, stor: new URL(`assets/img/opskrifter/${slug}.webp`, rod).href,
  }))));
export const norm = (s) => s.toLowerCase().replace(/é|è/g, "e").replace(/[^a-zæøå0-9 ]+/g, " ").trim();
