// Gamle WordPress-adresser og hvor de nu hører til. Bliver til _redirects, som Cloudflare læser.
import fs from "node:fs";
const katalog = JSON.parse(fs.readFileSync("src/_data/katalog.json", "utf8"));
// Rettede titler på enkelte opskrifter: gamleadresser.json. null betyder, at siden er væk, også på den gamle side.
const opskrifter = Object.entries(JSON.parse(fs.readFileSync("src/_data/gamleadresser.json", "utf8"))).filter(([, til]) => til).map(([fra, til]) => [encodeURI(fra), til]);
const gamle = [["/category/opskrift/", "/alle-opskrifter/"], ["/category/opskrift/aftensmad/madplaner/", "/alle-opskrifter/aftensmad/"], ["/category/opskrift/frokost/maaltidssalater-og-bowls/", "/alle-opskrifter/aftensmad/maaltidssalat/"],
  ["/category/opskrift/laekkerier/marmelade-og-saft/", "/alle-opskrifter/morgenmad-og-broed/marmelade-og-saft/"], ["/category/inspiration/", "/category/inspiration/"],
  ...Object.entries(katalog).map(([slug, k]) => [`/category/opskrift/${k.under ? k.under + "/" : ""}${slug}/`, k.url])];
export default [
  ...opskrifter,
  ...gamle.filter(([fra, til]) => fra !== til), ["/privatlivspolitik/", "/velkommen/privatlivspolitik/"], ["/kommer-snart/", "/"], ["/feed/", "/"],
  ...gamle.map(([fra, til]) => [`${fra}page/*`, til]), ["/page/*", "/"], ["/tag/:emne/*", "/alle-opskrifter/?emne=:emne"],
];
