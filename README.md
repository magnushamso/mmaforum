# mmaforum.no / submission.no

Én kodebase, to domener. Ren HTML/JS + Vercel-funksjoner (ingen build, ingen database).
Branding styres av domenet: `submission.no` gir Submission-utseende, alt annet gir MMAforum.
Test Submission-utseendet med `?site=sub`.

## Datakilder (offisielle)
| Innhold | Kilde |
|---|---|
| UFC: stevner, kampkort, resultater, rankinger, champions | ufc.com/events, ufc.com/event/…, ufc.com/rankings |
| PFL: stevner, resultater, rankinger, champions | pflmma.com/events, pflmma.com/event/… (schema.org-data), pflmma.com/rankings |
| ONE: stevner, kampkort, resultater, rankinger, champions (MMA, Muay Thai, kickboksing, grappling) | onefc.com/events, onefc.com/athlete-rankings, onefc.com/world-champions |
| Boksing: IBF-ratinger + IBF/WBA/WBC/WBO-mestere per vektklasse (menn og kvinner) | IBFs åpne JSON-API (ibf-usba-boxing.com) |
| Grappling: ADCC-stevner og resultater | adcombat.com/adcc-events |
| Grappling: IBJJF-mesterskap (Worlds, Pans, Europeans, Brasileiro m.fl.) | ibjjf.com kalender-API |
| Nyheter | RSS: MMA Fighting, Sherdog, MMA Junkie, ESPN, BJJEE, Jits Magazine, BoxingScene, Bad Left Hook |

ESPN brukes bare som reserve for UFC- og PFL-terminlisten hvis de offisielle sidene ikke svarer.

## Automatisk oppdatering
Funksjonene i `api/` henter fra kildene og caches på Vercels CDN
(nyheter 10 min, terminliste 30 min, rankinger/champions 3 t, pågående stevner 2 min).

## Deploy
1. Last opp alle filer (ikke `node_modules`) til GitHub-repoet.
2. Vercel → Add New Project → importer repoet. Framework preset: **Other**. Ingen build-kommando.
3. Settings → Domains: `mmaforum.no`, `www.mmaforum.no`, `submission.no`, `www.submission.no`.
4. Domeneshop → DNS for hvert domene: A-post (tomt vertsnavn) `76.76.21.21`, CNAME `www` → `cname.vercel-dns.com`.

## Vedlikehold
Hver organisasjon har sin egen parser i `lib/orgs/`. Endrer en side utseende, er det bare den filen som må justeres.
Hvis en kilde feiler, vises resten som normalt, og siden sier hvilken kilde som er utilgjengelig.

## Forbehold
- Dette er skraping av offentlige sider. Endrer organisasjonene HTML-strukturen, må parseren oppdateres.
- Noen sider kan blokkere forespørsler fra skyservere. Det ser du først etter deploy (feilen vises nederst i fanen).
- Boksing har ingen offisiell felles terminliste, så boksing vises som rankinger, champions og nyheter.
