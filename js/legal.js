// Fita · condicions d'ús, privacitat, crèdits de les dades i pantalla de la llicència Pro.
// Crèdits: {n: nom, d: descripció (es tradueix), a: atribució literal (no es tradueix), u: web, p: només en mode Personal}.
// Quan s'afegeix o es canvia una font externa, cal actualitzar aquesta llista, VENDA.md i «Fonts i llicències» del README.
"use strict";
const legal = (() => {
  const CREDITS = [
    // ---- mapes i dades d'OpenStreetMap ----
    {n: "OpenStreetMap", a: "© OpenStreetMap contributors · ODbL", u: "https://www.openstreetmap.org/copyright"},
    {n: "OpenFreeMap", d: "Teselles vectorials (dades OSM)", a: "OpenFreeMap © OpenMapTiles · Data from OpenStreetMap", u: "https://openfreemap.org"},
    {n: "Overpass · Private.coffee", d: "Consultes d'OpenStreetMap: camins, llocs i senders GR / PR / SL", u: "https://private.coffee"},
    {n: "Overpass API (overpass-api.de)", d: "Consultes d'OpenStreetMap", u: "https://overpass-api.de", p: true},
    {n: "Photon · komoot", d: "Cercador de llocs (dades OSM)", u: "https://photon.komoot.io"},
    {n: "Nominatim · OpenStreetMap Foundation", d: "Cercador de llocs i municipis (dades OSM)", u: "https://operations.osmfoundation.org/policies/nominatim/"},
    {n: "ICGC", a: "© Institut Cartogràfic i Geològic de Catalunya · CC BY 4.0", u: "https://www.icgc.cat"},
    {n: "IGN España / PNOA", a: "© Instituto Geográfico Nacional · CC BY 4.0", u: "https://www.ign.es"},
    {n: "IGN France", a: "© IGN · Licence Ouverte Etalab", u: "https://geoservices.ign.fr"},
    {n: "swisstopo", a: "© swisstopo", u: "https://www.swisstopo.admin.ch"},
    {n: "basemap.at", a: "© basemap.at · CC BY 4.0", u: "https://basemap.at"},
    {n: "TopPlusOpen", a: "© BKG · dl-de/by-2-0", u: "https://gdz.bkg.bund.de"},
    {n: "Kartverket", a: "© Kartverket · CC BY 4.0", u: "https://www.kartverket.no"},
    {n: "OpenTopoMap", a: "Kartendaten: © OpenStreetMap-Mitwirkende, SRTM | Kartendarstellung: © OpenTopoMap (CC-BY-SA)", u: "https://opentopomap.org/about"},
    {n: "Esri World Imagery", a: "Foto © Esri, Maxar, Earthstar Geographics", u: "https://www.esri.com", p: true},
    {n: "Terrarium · Mapzen / AWS Open Data", d: "Model del terreny (relleu, pendents i cobertura)",
      a: "© Mapzen · ArcticDEM (DigitalGlobe) · © Commonwealth of Australia (Geoscience Australia) · © offene Daten Österreichs – DGM Österreich · Open Government Licence – Canada · Copernicus EU-DEM (EU) · ETOPO1 (NOAA) · INEGI · © LINZ · © Kartverket · © Environment Agency · USGS (3DEP, SRTM, GMTED2010)",
      u: "https://github.com/tilezen/joerd/blob/master/docs/attribution.md"},
    // ---- meteo ----
    {n: "MET Norway", d: "Previsió meteorològica", a: "CC BY 4.0", u: "https://api.met.no"},
    {n: "Open-Meteo", d: "Només amb clau comercial o en ús personal", a: "CC BY 4.0", u: "https://open-meteo.com"},
    {n: "NASA POWER", d: "Clima històric · domini públic", u: "https://power.larc.nasa.gov"},
    {n: "AEMET", d: "Avisos Meteoalerta i butlletí nivològic del Pirineu, amb la clau OpenData de l'usuari", a: "Fuente: AEMET · © AEMET", u: "https://www.aemet.es/es/nota_legal"},
    {n: "RainViewer", d: "Radar de pluja", u: "https://www.rainviewer.com", p: true},
    {n: "Met Office", d: "Mapes de pressió i fronts", a: "© Crown copyright, Met Office", u: "https://www.metoffice.gov.uk", p: true},
    // ---- allaus ----
    {n: "EAWS · regions.avalanches.org", d: "Micro-regions d'allaus i els seus noms", a: "CC0 1.0", u: "https://gitlab.com/eaws/eaws-regions"},
    {n: "avalanche.report", d: "Agregador dels butlletins EAWS", u: "https://avalanche.report"},
    {n: "Euregio (Tirol · Südtirol · Trentino)", a: "© Lawinenwarndienst Tirol / Südtirol / Meteotrentino · avalanche.report · CC BY 4.0", u: "https://avalanche.report"},
    {n: "SLF", a: "WSL-Institut für Schnee- und Lawinenforschung SLF", u: "https://www.slf.ch"},
    {n: "Météo-France", a: "Source : Météo-France", u: "https://meteofrance.com/meteo-montagne"},
    {n: "ICGC · BPA", d: "Butlletí de perill d'allaus de Catalunya", a: "© Institut Cartogràfic i Geològic de Catalunya", u: "https://bpa.icgc.cat", p: true},
    {n: "Lauegi", d: "Butlletí d'allaus de l'Aran", a: "Lauegi · Conselh Generau d'Aran", u: "https://lauegi.report", p: true},
    {n: "Gobierno de Aragón", d: "Butlletí d'allaus d'Aragó", a: "Gobierno de Aragón · aludes.aragon.es", u: "https://aludes.aragon.es", p: true},
    // ---- altres dades ----
    {n: "OpenCelliD · Source Cooperative", d: "Antenes de telefonia", a: "© OpenCelliD · CC BY-SA 4.0", u: "https://opencellid.org"},
    {n: "Generalitat de Catalunya", d: "Cobertura teòrica del 112", u: "https://sig.gencat.cat"},
    {n: "Wikipedia / Wikidata / Wikivoyage / Wikimedia Commons", d: "CC BY-SA i CC0 (fotos: llicència de cada autor)", u: "https://wikimediafoundation.org"},
    {n: "Macrostrat", d: "Mapa geològic", a: "CC BY 4.0", u: "https://macrostrat.org"},
    {n: "iNaturalist", d: "Observacions d'espècies", u: "https://www.inaturalist.org"},
    {n: "Natural Earth", d: "Costes i fronteres · domini públic", u: "https://www.naturalearthdata.com"},
    // ---- serveis i programari ----
    {n: "Anthropic (Claude)", d: "IA opcional amb la clau de l'usuari", u: "https://www.anthropic.com/legal"},
    {n: "Pollinations.ai", d: "IA automàtica gratuïta", u: "https://pollinations.ai"},
    {n: "WebLLM · MLC", d: "IA al mòbil, sense connexió", a: "Apache-2.0", u: "https://github.com/mlc-ai/web-llm"},
    {n: "Qwen3-1.7B · Alibaba Cloud", d: "Model d'IA al mòbil", a: "Apache-2.0", u: "https://huggingface.co/Qwen/Qwen3-1.7B"},
    {n: "Lemon Squeezy", d: "Pagament, factures i claus de llicència", u: "https://www.lemonsqueezy.com"},
    {n: "Cloudflare", d: "Sincronització d'equip xifrada (opcional, servidors a la UE)", u: "https://www.cloudflare.com/cloudflare-customer-dpa/"},
    {n: "html2pdf.js", d: "Generació de PDF", a: "MIT", u: "https://github.com/eKoopmans/html2pdf.js"},
    {n: "qrcode.js", d: "Codis QR", a: "© Kazuhiko Arase · MIT", u: "https://github.com/kazuhikoarase/qrcode-generator"}
  ];
  const credit = c => `<div class="small" style="margin:3px 0"><a href="${c.u}" target="_blank" rel="noopener"><b>${esc(c.n)}</b></a>${c.d ? ` · <span class="mut">${esc(t(c.d))}</span>` : ""}${c.a ? ` · <span class="mut">${esc(c.a)}</span>` : ""}${c.p ? ` · <i class="mut">${t("només mode Personal")}</i>` : ""}</div>`;
  // avís de seguretat: es mostra al primer cop i a les condicions
  const avisSeguretat = () => `<p class="small">${t("Fita és una eina d'ajuda per a guies de muntanya. Els horaris, les hores límit, els plans B, A+ i C, la meteo, la cobertura i els textos són estimacions automàtiques a partir de dades públiques i poden contenir errors.")}</p>
      <p class="small"><b>${t("La decisió és sempre del guia.")}</b> ${t("Comprova els itineraris al terreny, consulta les previsions i els avisos oficials, i no facis servir Fita com a única font de seguretat. En cas d'emergència, truca al 112.")}</p>
      <p class="small">${t("Les estimacions de Fita (horaris, plans B, cobertura, resum del butlletí d'allaus i pendents) no substitueixen el criteri professional del guia ni els butlletins i avisos oficials complets.")}</p>`;
  function html() {
    return `<button class="btn sm ghost tanca" data-tanca="fLegal">${svgI("x")}</button><h1 class="titol" style="font-size:20px">${t("Avís legal, privacitat i crèdits")}</h1>
      <div class="sec">${t("Condicions d'ús")}</div>
      ${avisSeguretat()}
      <p class="small">${t("Els textos generats per IA s'han de revisar abans de fer-los servir amb clients.")}</p>
      <p class="small">${t("Fita cita les fonts oficials que fa servir (AEMET, ICGC, SLF, Météo-France i altres), però cap d'elles no participa en Fita, no la patrocina ni n'avala l'ús.")}</p>
      <div class="sec">${t("Privacitat")}</div>
      <p class="small">${t("Fita no té comptes d'usuari. Les rutes, les fitxes, els preus, les claus i la configuració es desen en aquest dispositiu, tret que activis la sincronització d'equip.")}</p>
      <p class="small">${t("Per preparar i seguir una ruta, l'app envia coordenades i noms de llocs (mai el teu nom ni el dels clients) als serveis de la llista de crèdits: mapes, meteo, allaus, OpenStreetMap i Viquipèdia. Com qualsevol web, aquests serveis veuen l'adreça IP de la connexió.")}</p>
      <p class="small">${t("Quan cerques un lloc, el text que escrius i la zona del mapa s'envien a Photon (komoot) i, si no respon, a Nominatim (Fundació OpenStreetMap). Per trobar el municipi i els aparcaments, també s'hi envien les coordenades de l'inici de la ruta.")}</p>
      <p class="small">${t("IA: si fas servir la IA automàtica, la ruta i el material públic recollit s'envien a Pollinations.ai; si poses una clau de Claude, a Anthropic. La IA al mòbil (WebLLM) es descarrega un cop de jsDelivr i Hugging Face i després funciona sense enviar res.")}</p>
      <p class="small">${t("Claus: les claus que poses (AEMET, Open-Meteo, Claude, Pollinations) es desen només en aquest dispositiu i només s'envien al seu servei. Si actives una llicència, la clau i el tipus de dispositiu van a Lemon Squeezy, que gestiona el pagament i la factura.")}</p>
      <p class="small">${t("Sincronització d'equip (opcional): les rutes es xifren al mòbil (AES-GCM, amb una clau derivada del codi d'equip) abans de pujar-les a un servidor de Cloudflare a la Unió Europea. El servidor només desa les dades xifrades, un identificador aleatori de cada ruta, la mida, la data i un identificador d'equip derivat del codi (mai el codi). Fita no desa adreces IP ni té comptes; Cloudflare, com a encarregat del tractament, pot conservar registres tècnics.")}</p>
      <p class="small">${t("Des d'Ajustos pots esborrar totes les dades de l'equip del servidor. Si es perd el codi d'equip, ningú (tampoc Fita) no pot recuperar ni llegir les dades: guarda'l en un lloc segur.")}</p>
      <p class="small">${t("Avisos de l'app: en obrir-se, Fita descarrega un fitxer d'avisos (avisos.json) del seu web. No s'hi envia cap dada teva.")}</p>
      <p class="small">${t("App per a mòbil: durant el seguiment d'una ruta, l'app pot fer servir la ubicació en segon pla, només mentre el seguiment està engegat. Les posicions no surten del mòbil.")}</p>
      <p class="small"><b>${t("No desis dades de salut dels clients (al·lèrgies, medicació, lesions) ni altres dades sensibles a Fita, ni a les notes, ni a les rutes que comparteixes o sincronitzes.")}</b></p>
      <div class="sec">${t("Crèdits de les dades")}</div>
      <p class="xs mut">${t("En mode Professional només es fan servir fonts que permeten l'ús comercial. Les marcades «només mode Personal» s'activen només en mode Personal, sense ànim de lucre (Ajustos → Dades i llicències).")}</p>
      ${CREDITS.map(credit).join("")}
      <p class="xs mut" style="margin-top:6px">${t("Només enllaç al web oficial (Fita no en llegeix dades): butlletins d'allaus d'Andorra i de Navarra, Meteocat, Meteoalarm, EFFIS, Windy, Meteoblue i, en mode Personal, el mapa de calor de Strava.")}</p>
      <p class="xs mut" style="margin-top:10px">Fita ${esc(typeof VERSIO_APP !== "undefined" ? VERSIO_APP : "")}</p>`;
  }
  function obre() { C("legalCos").innerHTML = html(); C("fLegal").classList.add("on"); }
  // avís el primer cop que s'obre l'app (2 = versió amb la sincronització i el nou avís d'estimacions: es torna a mostrar un cop)
  function primerCop() {
    if (store.get("avisAcceptat", 0) >= 2) return;
    C("legalCos").innerHTML = `<h1 class="titol" style="font-size:20px">${t("Benvingut a Fita")}</h1>
      ${avisSeguretat()}
      <p class="small">${t("Les teves rutes es desen només en aquest dispositiu: fes còpies de seguretat.")}</p>
      <div class="fila"><button class="btn ac" id="avisOk">${t("Entesos")}</button><button class="btn sm ghost" id="avisMes">${t("Llegir-ho tot")}</button></div>`;
    C("fLegal").classList.add("on");
    C("avisOk").onclick = () => { store.set("avisAcceptat", 2); C("fLegal").classList.remove("on"); };
    C("avisMes").onclick = () => { store.set("avisAcceptat", 2); obre(); };
  }
  // ---------- Fita Pro ----------
  function obrePro(motiu) {
    const l = llicencia.dades(), pro = llicencia.pro();
    C("legalCos").innerHTML = `<button class="btn sm ghost tanca" data-tanca="fLegal">${svgI("x")}</button><h1 class="titol" style="font-size:20px">Fita Pro</h1>
      ${motiu ? `<p class="small warn">${esc(motiu)}</p>` : ""}
      ${pro && l ? `<p class="small ok"><b>${t("Llicència activa")}</b>${l.client ? " · " + esc(l.client) : ""}${l.caduca ? " · " + t("fins al {0}", new Date(l.caduca).toLocaleDateString(LOCALE[LANG])) : ""}</p><p class="xs mut">${t("Última comprovació: {0}", new Date(l.revisat).toLocaleString(LOCALE[LANG]))}</p><button class="btn sm ghost" id="proTreu">${t("Desactivar en aquest dispositiu")}</button>`
      : `<p class="small">${t("Amb la versió gratuïta pots tenir {0} rutes. Fita Pro les desbloqueja totes.", FITA_CONFIG.rutesGratis)}</p>
        ${FITA_CONFIG.compra ? `<a class="btn ac" href="${esc(FITA_CONFIG.compra)}" target="_blank" rel="noopener">${t("Comprar Fita Pro")} ↗</a>` : ""}
        <label class="camp" style="margin-top:10px">${t("Clau de llicència (t'arriba per correu en comprar)")}<input type="text" id="proClau" autocomplete="off" placeholder="XXXXXXXX-XXXX-XXXX-XXXX-XXXXXXXXXXXX"></label>
        <button class="btn sm ac" id="proActiva">${t("Activar")}</button>`}
      <p class="xs mut" style="margin-top:10px">${t("La llicència funciona sense cobertura i es comprova un cop per setmana quan hi ha connexió.")}</p>`;
    C("fLegal").classList.add("on");
    if (C("proActiva")) C("proActiva").onclick = async () => { C("proActiva").disabled = true; try { await llicencia.activa(C("proClau").value); avis(t("Fita Pro activada. Gràcies!")); obrePro(); } catch (e) { avis(e.message, "bad"); C("proActiva").disabled = false; } };
    if (C("proTreu")) C("proTreu").onclick = async () => { if (!confirm(t("Desactivar la llicència en aquest dispositiu? La podràs activar en un altre."))) return; await llicencia.desactiva(); obrePro(); };
  }
  return {obre, primerCop, obrePro};
})();
