# Status

## Færdigt
- Hele siden er bygget: 583 opskrifter, 22 guides, 52 oversigter og de faste sider. Opskrifter og sider har samme adresse som på den gamle side.
- Søgning, filtre, emnevælger, portionsregner, print, dagens forslag, JSON-LD, llms.txt, 404 og viderestillinger.
- Trinbilleder i brødteksten er hentet. 43 ældre opskrifter har fået opskriftskort ud fra teksten.
- Ugens madplan efter ønsker, med indkøbsseddel, delelink og print. Tilbud er fravalgt af ejeren.
- Tøm køleskabet, kogetilstand med ure og Min kogebog (gemte retter, noter, madplaner og kopi som fil). Alt ligger i browseren, uden login.
- Spørgsmål og svar på `/faq/`, bygget på forfatterens egne svar, med FAQPage-data og alle svar i `llms.txt`.
- Preview: https://dagenstallerken-preview.nexter.workers.dev (noindex). Udgives med `npm run preview`.

## Besluttet
- Redaktør med login bygges, når siden er færdig. Plan: Supabase i et nyt projekt, React og TypeScript, udgivelse som commit til GitHub. Ejeren opretter projektet, da nøglen ikke har adgang.
- Annoncerne bliver, men ordnes senere. Kræver et samtykkeværktøj, der er certificeret af Google. Privatlivspolitikken skal da opdateres.

## Mangler før lancering
- CVR og adresse i footeren (`site.json`). Privatlivspolitikken skal godkendes af ejeren.
- 10 opskrifter uden opskriftskort skal samles i hånden: importen skriver listen.
- 197 kommentarer: skal de med over?
- Adgang til Search Console og Simply.com. Kør `npm run import -- --frisk --brodtekst=alle` og `npm run gamle-adresser` lige før skiftet.
- Hosting: Cloudflare Workers med static assets og byg fra GitHub. Byg med `LIVE=1`.
