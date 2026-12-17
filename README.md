# Fita · Guia de rutes

**L'app del guia de muntanya professional.** Importes el GPX d'una ruta i Fita en prepara la fitxa tècnica sencera i et porta pel camí, també sense cobertura.

Obrir: https://7m5n2m6tv8-eng.github.io/catllaras/ · Instal·lar: iPhone → Safari → Compartir → «Afegir a la pantalla d'inici» · Android → Chrome → «Instal·lar aplicació».

## Què fa

Li passes un GPX de qualsevol ruta d'Espanya o d'Europa i ho fa tot sol, en **castellà, català, francès, italià, alemany o anglès**:

| | |
|---|---|
| **Importar** | GPX o KML de Wikiloc, TwoNav, Garmin, Komoot… (també des del mòbil). Un fitxer per dia o un amb tots els dies, i plans B i C. |
| **Sistema expert** | Cotes amb el model del terreny si el GPX no en porta, punts de pas automàtics (cims, colls, refugis, fonts, patrimoni, pujades fortes, descansos), horari **MIDE** amb el ritme del grup i les parades, hores límit, punts de decisió, **plans B traçats pels camins reals** (dreceres que tornen al pla A, sortides a carretera, tornada, refugis) amb el desnivell i la pendent del relleu, MIDE estimat, solell i obaga, riscos, llindars, material, telèfons de serveis propers i briefing. |
| **Ara** | Pròxim punt i hora d'arribada, retard, llum, decisió, alertes i **de punt a punt**: de qualsevol punt (o d'on som) a qualsevol altre, distància, desnivell, temps i hora d'arribada, i la taula de tots els punts que queden. |
| **Navegació** | **Panell de navegació** sobre el mapa (pròxim punt, hora límit, si vas a l'hora o tard, rumb al track si te'n surts), avís de GPS sense senyal o poc precís i **bloqueig de pantalla** per anar amb guants o a la butxaca (es desbloqueja mantenint premut). |
| **Avisos configurables** | Fora de ruta, punt de decisió, hora límit i meteo adversa, cadascun amb vibració, so o veu i la seva sensibilitat. Funcionen sense cobertura. |
| **Mapa** | ICGC, IGN, PNOA, IGN France, swisstopo, OpenTopoMap i altres; **rotació amb dos dits i rumb amunt amb la brúixola** (con de direcció), track per pendent, plans B, cobertura, GPS, descàrrega per anar sense cobertura (avisa si falta espai). Capes superposades: **senders senyalitzats GR / PR / SL** (OpenStreetMap, desats per zones) i **pendents de més de 30°** calculats amb el model del terreny. **Cercador** de llocs i coordenades. |
| **Guia** | Per explicar en ruta: a prop d'on som, per punts, història, llegendes, arqueologia, paleontologia, geologia (mapa geològic real), flora i fauna (espècies observades), natura i paisatge i briefing amb lectura en veu alta. |
| **Meteo** | Mapa del temps d'Espanya i d'Europa estil Windy: vent amb partícules, ratxes, pluja, núvols, temperatura, pressió, isòbares, anticiclons, depressions i fronts estimats, amb línia de temps. I la previsió de la ruta a l'hora de pas per cada punt, meteograma i comparació de 4 models. |
| **Allaus** | **Butlletí d'allaus** de les zones que travessa la ruta (agregador EAWS: Euregio, SLF, Météo-France… i, amb la clau d'AEMET, el butlletí nivològic del Pirineu), amb el perill per cotes i orientacions, els problemes i la tendència, desat per consultar-lo sense cobertura, i **creuament amb les pendents de més de 30°** del track a les orientacions i cotes marcades. A la fitxa i a «Ara». |
| **Avisos oficials** | **Avisos meteorològics d'AEMET** (Meteoalerta) que toquen la ruta el dia de la sortida, amb l'hora de les dades (clau OpenData de l'usuari), i enllaços als serveis oficials de cada país. |
| **112** | Coordenades (decimal, GMS, UTM), SMS, text per dictar, protocol PAS, telèfons i **cobertura mòbil estimada** al llarg de la ruta (antenes reals i línia de visió sobre el relleu), amb els trams sense senyal i el punt amb cobertura més proper. A Catalunya, capa oficial del 112. |
| **Assistent** | Preguntes en llenguatge natural i en qualsevol dels idiomes, també sense connexió. |
| **Equip** | **Sincronització de rutes entre els mòbils de l'equip**, xifrada al mòbil, amb un codi o QR i sense comptes (opcional). **Avisos remots** de Fita en una franja que es pot tancar. |
| **App nativa** | Preparada per empaquetar amb Capacitor (Android i iOS) amb GPS en segon pla durant el seguiment (`NATIU.md`). |

## Intel·ligència

1. **Sistema expert de Fita** (sempre, gratis, sense clau): crea la ruta sencera i respon l'assistent. Amb connexió consulta OpenStreetMap, Wikidata, Wikipedia, iNaturalist, Macrostrat, OpenCelliD, el relleu i Open-Meteo; sense connexió treballa amb el que té desat.
2. **IA al mòbil** (opcional, gratis): un model de llenguatge (Qwen3, via WebLLM) que es baixa una vegada (≈1,2 GB) i funciona sense connexió en mòbils amb WebGPU.
3. **IA del navegador** (Chrome), si n'hi ha.
4. **Claude** (opcional): amb clau d'API pròpia, de pagament per ús. No cal per a res.

L'assistent porta de base els criteris de la fitxa del Catllaràs i de l'app d'en Sergi (plans B: 2–4 per dia, només si resolen un problema real, retalls del pla A des de cruïlles clau, cap pla al costat d'un accés, refugis només lluny de tot, dreceres que estalviïn ≥ 30 min i ≥ 20 %, res de pendents > 60 %), més els estàndards MIDE i PAS.

## Fitxers

| Fitxer | Què és |
|---|---|
| `index.html` | Pantalles i disseny |
| `js/app.js` | Interfície: rutes, importació, Ara, Fitxa, Meteo, 112, assistent, impressió, mode prova |
| `js/motor.js` | Anàlisi del track: distàncies, desnivells, pendents, MIDE, horari, límits, punts automàtics, decisions i plans B |
| `js/ia.js` | Assistent (local, dispositiu, Claude) i generador de fitxes |
| `js/osm.js` | OpenStreetMap (Overpass): llocs, camins, espais protegits i serveis |
| `js/expert.js` | Plans B pels camins (Dijkstra + relleu), MIDE estimat, solell i obaga |
| `js/guia.js` | Interpretació: Wikidata, Wikipedia, iNaturalist, Macrostrat, OpenStreetMap |
| `js/cobertura.js` | Antenes OpenCelliD (PMTiles) i línia de visió |
| `js/dem.js` | Model del terreny (Terrarium) |
| `js/temps.js`, `js/costa.js` | Mapa del temps d'Espanya i Europa |
| `js/i18n.js`, `js/i18n-dict.js` | 5 idiomes |
| `js/meteo.js` | Open-Meteo per punts, multimodel i meteograma |
| `js/allaus.js`, `js/allaus-regions.json` | Butlletí d'allaus (EAWS i AEMET), micro-regions EAWS simplificades i creuament amb les pendents |
| `js/avisosmeteo.js` | Avisos meteorològics oficials d'AEMET (Meteoalerta) a les zones de la ruta |
| `js/mapa.js`, `js/perfil.js` | Mapa (capes, senders GR / PR / SL, pendents, cercador, descàrregues) i perfil en canvas, sense llibreries |
| `js/seguiment.js` | GPS, avisos configurables, gravació i exportació |
| `js/gpx.js`, `js/db.js`, `js/util.js` | GPX/KML, rutes desades al mòbil (IndexedDB) i utilitats |
| `sw.js` | Funcionament sense cobertura (canvieu `VERSIO` en publicar) |
| `js/avisos.js`, `avisos.json` | Avisos remots: franja que es pot tancar en obrir l'app (vegeu a sota) |
| `js/sync.js`, `worker/` | Sincronització de rutes entre els mòbils d'un equip, xifrada d'extrem a extrem (Cloudflare Worker + R2 a la UE; `worker/README.md`) |
| `js/natiu.js`, `NATIU.md`, `package.json`, `capacitor.config.json` | App nativa amb Capacitor i GPS en segon pla (no cal per a la web) |
| `gpx/` | Ruta d'exemple (travessa del Catllaràs, 2 dies, plans B i C) |

## Avisos remots (`avisos.json`)
Per avisar tots els usuaris sense publicar una versió nova (manteniment, una font caiguda, «actualitza l'app»…): edita `avisos.json` a l'arrel i publica'l. L'app el llegeix en obrir-se (espera màxima de 4 s, sense bloquejar res; sense connexió es mostren els darrers llegits) i mostra els vigents a dalt; cada avís es pot tancar i no torna a sortir. No es desa a la memòria del `sw.js`.

```json
{"format": 1, "avisos": [
  {"id": "2027-01-manteniment", "nivell": "info",
   "text": {"ca": "Diumenge la meteo pot fallar uns minuts.", "es": "El domingo la meteo puede fallar unos minutos."},
   "des": "2027-01-08", "fins": "2027-01-10", "versioMin": "3.0.0", "versioMax": "", "enllac": "https://…"}
]}
```
- `id` (obligatori): únic; per tornar a mostrar un avís tancat, canvia-li l'`id`.
- `nivell`: `info`, `avis` o `urgent` (blau, groc, vermell).
- `text`: `ca` obligatori; `es`, `fr`, `it`, `de`, `en` opcionals (si falta l'idioma de l'usuari, surt el català).
- `des`, `fins` (opcionals): `AAAA-MM-DD` (el dia sencer, hora del mòbil) o data i hora ISO.
- `versioMin`, `versioMax` (opcionals): només per a aquestes versions de l'app (p. ex. per demanar actualitzar als que tenen una versió amb un error).
- `enllac` (opcional): adreça `https` per a «Més informació».

## Fonts i llicències

L'app té dos modes (Ajustos → Dades i llicències). **Professional** (per defecte, amb clients): només fonts que permeten l'ús comercial. **Personal** (sense ànim de lucre): a més, les marcades «només Personal». La llista completa amb l'atribució exacta és a l'app (Avís legal → Crèdits, `js/legal.js`).

| Font | Ús | Llicència / condicions | Mode |
|---|---|---|---|
| OpenStreetMap (Overpass a Private.coffee, OpenFreeMap) | camins, llocs, senders GR/PR/SL, plans B | © OpenStreetMap contributors · ODbL · «OpenFreeMap © OpenMapTiles» | Professional |
| Overpass API (overpass-api.de) | consultes OSM | ús lleuger no comercial | només Personal |
| Photon (komoot) · Nominatim (OSMF) | cercador de llocs, municipi | ús moderat; Nominatim: màx. 1 petició/s, sense autocompletar, memòria cau | Professional (sense garantia) |
| ICGC · IGN/PNOA · IGN France · swisstopo · basemap.at · TopPlusOpen · Kartverket | mapes oficials | CC BY 4.0 · Etalab · dl-de/by-2-0 · © swisstopo | Professional |
| OpenTopoMap | mapa del món | «Kartendaten: © OpenStreetMap-Mitwirkende, SRTM \| Kartendarstellung: © OpenTopoMap (CC-BY-SA)» | Professional |
| Esri World Imagery | foto aèria | condicions d'Esri (cal compte per a ús comercial) | només Personal |
| Terrarium (Mapzen/AWS Open Data) | relleu, pendents, cobertura | «© Mapzen» + fonts (USGS, NOAA, Copernicus EU-DEM, Kartverket…) | Professional |
| MET Norway · NASA POWER | meteo, clima | CC BY 4.0 · domini públic | Professional |
| Open-Meteo | meteo 4 models | CC BY 4.0; API gratuïta no comercial | Professional només amb clau comercial |
| RainViewer · Met Office (fronts) | radar, fronts | no comercial | només Personal |
| AEMET (Meteoalerta, butlletí nivològic) | avisos i allaus | reutilització comercial permesa, «Fuente: AEMET», sense donar a entendre aval; clau OpenData de l'usuari | Professional |
| EAWS regions (regions.avalanches.org) | regions d'allaus i noms | CC0 1.0 | Professional |
| Butlletins d'allaus: Euregio (CC BY 4.0), SLF, Météo-France | allaus | via static.avalanche.report, amb el crèdit de cada servei | Professional |
| Butlletins d'allaus: ICGC (BPA), Lauegi, Aragó | allaus | condicions de reutilització no confirmades | només Personal |
| Andorra, Navarra, Meteocat, Meteoalarm, EFFIS, Windy, Meteoblue | — | només enllaç al web oficial | — |
| Strava (mapa de calor) | — | només enllaç; no es llegeixen dades ni sessions | només Personal |
| OpenCelliD (Source Cooperative) · Macrostrat · Wikidata/Viquipèdia · iNaturalist · Natural Earth · Generalitat (112) | antenes, geologia, informació, espècies, costes | CC BY-SA 4.0 · CC BY 4.0 · CC0/CC BY-SA · condicions d'iNaturalist · domini públic | Professional |
| Anthropic (Claude) · WebLLM (Apache-2.0) amb Qwen3-1.7B (Apache-2.0) | IA | Claude amb la clau de l'usuari; WebLLM al mòbil | Professional |
| Pollinations.ai | IA automàtica | condicions per a ús comercial **pendents de decidir** | (vegeu VENDA.md) |
| Lemon Squeezy · Cloudflare (R2, UE) | pagament i llicències · sincronització xifrada | contractes del responsable de l'app | — |
| html2pdf.js · qrcode.js | PDF, QR | MIT | — |

Els temps, els plans B, la cobertura, el resum d'allaus i les pendents són estimacions: no substitueixen el criteri del guia ni els butlletins i avisos oficials.
