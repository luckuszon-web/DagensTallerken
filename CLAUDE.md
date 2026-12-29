# Dagens tallerken

Opskriftsside i Eleventy. Afløser WordPress-siden dagenstallerken.dk (605 opslag). Målgruppe: travle børnefamilier, mest på mobil.

## Kommandoer
- `npm start`: lokal visning. `npm test`: byg og tjek alle sider.
- `npm run preview`: byg, tjek og læg previewet på https://dagenstallerken-preview.nexter.workers.dev.
- `npm run gamle-adresser`: hent viderestillinger fra den gamle side (skal køres, før den lukkes).
- `node scripts/varer-rapport.mjs`: hvilke ingredienser genkendes ikke?
- `npm run import`: hent alt fra WordPress igen (`-- --frisk` for nye data). Overskriver `src/opskrifter/`, så ret ikke i filerne før lanceringen.

## Opbygning
- `src/opskrifter/<adresse>.md`: én fil pr. opskrift. Ingredienser og trin ligger som data i toppen, den lange tekst under.
- `src/_data/katalog.json`: kategorier og adresser. `filtre.json`: filtre på oversigten. `forside.json`: udvalgte retter. `site.json`: menu og kontakt.
- `src/oversigter.njk` laver en side pr. kategori ud fra `katalog.json`. Teksterne ligger i `sidetekster.json` (importeret) og rettes i `oversigtstekster.json`.
- `src/_data/viderestillinger.js` og `gamleadresser.json`: gamle adresser. Bliver til `_redirects`.
- Madplanen (`/madplan/`): `plan.js` regner, `madplan.js` viser, `varer.json` kender varerne, og `scripts/varer.mjs` finder dem i ingredienserne. Test i `test/`.
- Tøm køleskabet (`/toem-koeleskabet/`): `match.js` regner, `koeleskab.js` viser. Kender varerne fra `varer.json` via `varer.js`, som også bygningen bruger.
- Kogetilstand: `kog.js`, og `tid.js` finder tiderne i trinnene. Ure laves kun af tider, der står som tal i teksten.
- Min kogebog (`/min-kogebog/`): `gemt.js` læser og skriver i browseren, `hjerte.js` sætter hjerter på alle kort.
- Spørgsmål og svar (`/faq/`): `src/_data/faq.json`. Svar om mad hentes fra opskriftens egen tekst med `opskrift` og `fra`, så de aldrig skrives to steder. Svarene kommer også i `llms.txt`.
- `src/sider/`: om, kontakt, basislager, privatlivspolitik og 404.

## Regler
- Opskrifternes adresser må aldrig ændres. De bærer trafikken fra Google.
- Opfind aldrig tider, vurderinger eller næringstal. "30 minutter" vises kun, når forfatteren selv har valgt kategorien.
- Madplanen bruger ikke tilbud. Ejeren har fravalgt betalte tilbudsdata.
- Orange (`--knap`) bruges kun på knapper og logo. Runde billeder som tallerkener er sidens kendetegn.
- De fleste billeder er kun 610 px brede. Vis dem ikke større end cirka 520 px på computer.
- Alt er noindex, indtil der bygges med `LIVE=1`.
