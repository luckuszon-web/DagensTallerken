# Status

## Færdigt
- Import af alle 605 opslag og hovedbilleder.
- Tre prøvesider: `/`, `/alle-opskrifter/aftensmad/` og `/bagt-laks-med-floedeost/`.
- Søgning i alle opskrifter, filtre, portionsregner, print, dagens forslag og JSON-LD.
- Preview på Cloudflare: https://dagenstallerken-preview.nexter.workers.dev (de tre prøvesider, noindex).

## Besluttet
- Der skal bygges en redaktør med login.
- Annoncerne bliver, men ordnes senere. Kræver et samtykkeværktøj, der er certificeret af Google.

## Venter på ejeren
- Godkendelse af designet.
- CVR og adresse til footeren.
- Adgang til Search Console og Simply.com.

## Næste skridt efter godkendelse
1. Slet `proeve.mjs`, og byg alle opskrifter.
2. Kategorisider, guides, basislager, om, kontakt og privatlivspolitik.
3. Viderestillinger: `/category/`, `/tag/` og de gamle 301'er fra WordPress.
4. Billeder i brødteksten: `npm run import -- --brodtekst=alle`.
5. 53 opskrifter mangler opskriftskort (listen skrives af importen).
6. 197 kommentarer: skal de med over?
7. llms.txt, 404-side, hosting på Cloudflare Workers med static assets (Cloudflare anbefaler det frem for Pages til nye sider).
