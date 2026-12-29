# Dagens tallerken

Opskriftsside i Eleventy. Afløser WordPress-siden dagenstallerken.dk (605 opslag). Målgruppe: travle børnefamilier, mest på mobil.

## Kommandoer
- `npm start`: lokal visning. `npm test`: byg og tjek. `ALLE=1 npx eleventy`: byg alle 605 opskrifter.
- `npm run preview`: byg, tjek og læg previewet på https://dagenstallerken-preview.nexter.workers.dev.
- `npm run import`: hent alt fra WordPress igen (`-- --frisk` for nye data). Overskriver `src/opskrifter/`, så ret ikke i filerne før lanceringen.

## Opbygning
- `src/opskrifter/<adresse>.md`: én fil pr. opskrift. Ingredienser og trin ligger som data i toppen, den lange tekst under.
- `src/_data/katalog.json`: kategorier og adresser. `filtre.json`: filtre på oversigten. `forside.json`: udvalgte retter. `site.json`: menu og kontakt.
- `proeve.mjs`: styrer, hvilke sider der bygges i prøveperioden. Links til resten peger på den nuværende side.

## Regler
- Opskrifternes adresser må aldrig ændres. De bærer trafikken fra Google.
- Opfind aldrig tider, vurderinger eller næringstal. "30 minutter" vises kun, når forfatteren selv har valgt kategorien.
- Orange (`--knap`) bruges kun på knapper og logo. Runde billeder som tallerkener er sidens kendetegn.
- De fleste billeder er kun 610 px brede. Vis dem ikke større end cirka 520 px på computer.
- Alt er noindex, indtil der bygges med `LIVE=1`.
