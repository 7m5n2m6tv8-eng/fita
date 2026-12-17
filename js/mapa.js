// Fita · mapa en canvas, sense llibreries.
// Capes: ICGC topogràfic (Catalunya), IGN MTN i ortofoto PNOA (Espanya) i OpenTopoMap (resta del món, només en línia).
// Track pintat per pendent o per dia, punts, plans B, track gravat, GPS i marcador sincronitzat amb el perfil.
// Capes superposades: senders GR / PR / SL (relacions d'OpenStreetMap via Overpass, dibuixats aquí) i pendents de més de 30° calculats amb el model del terreny.
"use strict";
const mapa = (() => {
  const CAPES = {
    icgc: {nom: "ICGC topogràfic", url: "https://geoserveis.icgc.cat/servei/catalunya/mapa-base/wmts/topografic/MON3857NW/{z}/{x}/{y}.png", max: 18, offline: true, cors: true, atr: "© Institut Cartogràfic i Geològic de Catalunya (CC BY 4.0)"},
    ign: {nom: "IGN MTN (Espanya)", url: "https://www.ign.es/wmts/mapa-raster?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=MTN&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg", max: 17, offline: true, cors: true, atr: "© Instituto Geográfico Nacional (CC BY 4.0)"},
    pnoa: {nom: "Ortofoto PNOA", url: "https://www.ign.es/wmts/pnoa-ma?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=OI.OrthoimageCoverage&STYLE=default&TILEMATRIXSET=GoogleMapsCompatible&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}&FORMAT=image/jpeg", max: 19, offline: true, cors: true, atr: "© PNOA · Instituto Geográfico Nacional (CC BY 4.0)"},
    ignfr: {nom: "Plan IGN (França)", url: "https://data.geopf.fr/wmts?SERVICE=WMTS&REQUEST=GetTile&VERSION=1.0.0&LAYER=GEOGRAPHICALGRIDSYSTEMS.PLANIGNV2&STYLE=normal&FORMAT=image/png&TILEMATRIXSET=PM&TILEMATRIX={z}&TILEROW={y}&TILECOL={x}", max: 18, offline: true, cors: true, atr: "© IGN France (Licence Ouverte Etalab)"},
    swiss: {nom: "swisstopo (Suïssa)", url: "https://wmts.geo.admin.ch/1.0.0/ch.swisstopo.pixelkarte-farbe/default/current/3857/{z}/{x}/{y}.jpeg", max: 18, offline: true, cors: true, atr: "© swisstopo"},
    bmat: {nom: "basemap.at (Àustria)", url: "https://mapsneu.wien.gv.at/basemap/geolandbasemap/normal/google3857/{z}/{y}/{x}.png", max: 18, offline: true, cors: true, atr: "© basemap.at (CC BY 4.0)"},
    topplus: {nom: "TopPlusOpen (Alemanya i Europa)", url: "https://sgx.geodatenzentrum.de/wmts_topplus_open/tile/1.0.0/web/default/WEBMERCATOR/{z}/{y}/{x}.png", max: 18, offline: true, cors: true, atr: "© BKG TopPlusOpen (dl-de/by-2-0)"},
    kartv: {nom: "Kartverket (Noruega)", url: "https://cache.kartverket.no/v1/wmts/1.0.0/topo/default/webmercator/{z}/{y}/{x}.png", max: 18, offline: true, cors: true, atr: "© Kartverket (CC BY 4.0)"},
    // Esri World Imagery: només en mode personal (les condicions d'Esri no permeten el servei comercial sense compte)
    esri: {nom: "Foto aèria Esri (món)", url: "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}", max: 18, offline: false, personal: true, atr: "Foto © Esri, Maxar, Earthstar Geographics"},
    otm: {nom: "OpenTopoMap (món)", url: "https://tile.opentopomap.org/{z}/{x}/{y}.png", max: 17, offline: false, atr: "Kartendaten: © OpenStreetMap-Mitwirkende, SRTM | Kartendarstellung: © OpenTopoMap (CC-BY-SA)"}
  };
  // senders senyalitzats: colors convencionals de les marques (GR vermell i blanc, PR groc i blanc, SL verd i blanc)
  const SEND_COL = {GR: "#d6201f", PR: "#f2c200", SL: "#1e9e3a"}, SEND_Z = 10, SEND_CACHE = "fita-senders-v1", SEND_ATR = "Senders: © OpenStreetMap contributors (ODbL)";
  // capa de pendents calculada amb el model del terreny (js/dem.js): colors del terreny d'allaus
  const PEND_COL = [[30, [240, 214, 0, 150]], [35, [245, 140, 0, 165]], [40, [220, 30, 30, 175]], [45, [130, 40, 170, 185]]];
  const PEND_T2 = PEND_COL.map(([g]) => Math.tan(g * RAD) ** 2), PEND_ZMIN = 11.5;
  // cors: el servidor envia Access-Control-Allow-Origin (es descarreguen amb CORS; les respostes opaques ocupen ~4 MB cadascuna a la quota)
  const CACHE = "fita-teselles-v1", TZ0 = 12, TZ1 = 16, BUF = {12: 2500, 13: 1600, 14: 900, 15: 500, 16: 300};
  const COL_DIA = ["#7b3fbf", "#1f6fd1", "#0f8a6a", "#c2410c"];
  let cv, ctx, W = 0, H = 0, dpr = 1, cLat = 41.6, cLon = 1.8, Z = 8, capa = store.get("capa", null), estil = store.get("estilTrack", "pendent");
  let perEncaixar = false, R = null, ANS = [], diaAct = 0, plaAct = null, pos = null, rastre = null, marcaM = null, seguir = false, pendent = false, vist = false;
  const tiles = new Map();
  let senders = store.get("capaSenders", false), pendOn = store.get("capaPendents", false), cercat = null;
  // capa base efectiva: les capes només personals (Esri) no es fan servir en mode professional
  const capaEf = () => { const c = capa && CAPES[capa] ? capa : "otm"; return CAPES[c].personal && !metno.personal() ? (ANS[diaAct] ? capaDefecte(ANS[diaAct].bbox) : "otm") : c; };
  const wx = (lon, z) => (lon + 180) / 360 * 256 * 2 ** z;
  const wy = (lat, z) => { const s = Math.sin(lat * RAD); return (0.5 - Math.log((1 + s) / (1 - s)) / (4 * Math.PI)) * 256 * 2 ** z; };
  const lonOf = (x, z) => x / (256 * 2 ** z) * 360 - 180;
  const latOf = (y, z) => { const n = Math.PI - 2 * Math.PI * y / (256 * 2 ** z); return 180 / Math.PI * Math.atan(Math.sinh(n)); };
  // rotació: rot = graus que gira el mapa en sentit horari (0 = nord amunt). mode: nord | rumb (el rumb amunt) | lliure (girat a mà)
  let radarRefresc = null, radarPlay = null;
  // desa a la memòria cau els fotogrames de radar de la zona visible (fins al zoom 7) per veure'ls sense cobertura
  async function radarDesa() {
    if (!radar || !navigator.onLine || !("caches" in window)) return;
    try { const c = await caches.open("fita-radar"), zt = Math.max(3, Math.min(7, Math.round(Z))), n = 2 ** zt, cx = Math.floor((cLon + 180) / 360 * n), sn = Math.sin(cLat * RAD), cy = Math.floor((.5 - Math.log((1 + sn) / (1 - sn)) / (4 * Math.PI)) * n), urls = [];
      for (const f of radar.frames) for (let dx = -1; dx <= 1; dx++) for (let dy = -1; dy <= 1; dy++) urls.push(f.url.replace("{z}", zt).replace("{x}", (cx + dx + n) % n).replace("{y}", cy + dy));
      const vigents = new Set(urls); for (const r of await c.keys()) if (!radar.frames.some(f => r.url.startsWith(f.url.split("/256/")[0]))) await c.delete(r);
      for (const u of urls) { if (await c.match(u)) continue; try { const r = await fetch(u); if (r.ok) await c.put(u, r); } catch (e) {} } } catch (e) {}
  }
  let radar = null, opac = store.get("opacMapa", 1), toc = null, edicio = null, amagats = new Set(store.get("plansAmagats", [])), destacat = null;
  const colPla = p => p.tipus === "C" ? "#1f6fd1" : p.tipus === "A+" ? "#2e7d32" : "#e67e22";
  let rot = 0, cr = 1, sr = 0, mode = store.get("mapMode", "nord"), hdg = null, cob = null, cobCat = store.get("cobCat", false), llocs = null;
  const nrm = a => ((a % 360) + 540) % 360 - 180;
  function setRot(r) { rot = nrm(r); cr = Math.cos(rot * RAD); sr = Math.sin(rot * RAD); const b = $("#mNord"); if (b) b.querySelector("svg").style.transform = `rotate(${rot}deg)`; }
  const scr = (lat, lon) => { const dx = wx(lon, Z) - wx(cLon, Z), dy = wy(lat, Z) - wy(cLat, Z); return [W / 2 + dx * cr - dy * sr, H / 2 + dx * sr + dy * cr]; };
  const unrot = (dx, dy) => [dx * cr + dy * sr, -dx * sr + dy * cr];
  const capaDefecte = bb => {
    const la = (bb.s + bb.n) / 2, lo = (bb.w + bb.e) / 2;
    if (la > 57.9 && la < 71.5 && lo > 4.5 && lo < 12.4) return "kartv";
    const p = typeof ia !== "undefined" ? ia.paisDe(la, lo) : "es";
    if (p === "fr") return "ignfr"; if (p === "ch") return "swiss"; if (p === "at") return "bmat"; if (p === "de") return "topplus";
    if (la > 40.5 && la < 42.9 && lo > 0.15 && lo < 3.35 || p === "ad") return "icgc";
    if (p === "es" && la > 35.9 && la < 43.9 && lo > -9.5 && lo < 4.4) return "ign";
    return la > 45 && la < 56 && lo > 2 && lo < 24 ? "topplus" : "otm";
  };
  const urlTesela = (c, z, x, y) => CAPES[c].url.replace("{z}", z).replace("{x}", x).replace("{y}", y);

  function dibuixa() { if (!pendent) { pendent = true; requestAnimationFrame(pinta); } }
  function pinta() {
    pendent = false; if (!ctx || !W) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    ctx.fillStyle = "#e9e6dc"; ctx.fillRect(0, 0, W, H);
    ctx.save(); ctx.translate(W / 2, H / 2); ctx.rotate(rot * RAD); ctx.translate(-W / 2, -H / 2);
    pintaTeselles(); if (pendOn) pintaPendents(); if (cobCat) pintaTeselles("cat112"); if (radar) pintaTeselles("radar"); ctx.restore();
    if (senders) pintaSenders(); pintaCob(); pintaRuta(); etiquetes.forEach(f => f()); pintaEdicio(); pintaRastre(); pintaCercat(); pintaGps(); pintaMarca(); pintaEscala(); pintaLlegenda();
  }
  function tile(c, z, x, y) {
    const k = (c === "radar" ? "radar" + radar.i : c) + "/" + z + "/" + x + "/" + y; let t = tiles.get(k);
    if (t && t.err && navigator.onLine && Date.now() - t.err > 30e3) { tiles.delete(k); t = null; } // es torna a provar en recuperar la connexió
    if (!t) { t = {img: new Image(), ok: false}; t.img.onload = () => { t.ok = true; dibuixa(); }; t.img.onerror = () => { t.err = Date.now(); dibuixa(); }; t.img.src = c === "cat112" ? cobertura.wmsCat(z, x, y) : c === "radar" ? radar.frames[radar.i].url.replace("{z}", z).replace("{x}", x).replace("{y}", y) : urlTesela(c, z, x, y); tiles.set(k, t); if (tiles.size > 600) tiles.delete(tiles.keys().next().value); }
    return t;
  }
  function pintaTeselles(sobre) {
    const c = sobre || capaEf(), zt = Math.max(1, Math.min(sobre === "radar" ? 7 : sobre ? 17 : CAPES[c].max, Math.round(Z))), s = 2 ** (Z - zt) * 256, Rr = Math.hypot(W, H) / 2;
    ctx.globalAlpha = sobre === "radar" ? .7 : sobre ? .5 : opac;
    const x0 = wx(cLon, zt) - W / 2 / 2 ** (Z - zt), y0 = wy(cLat, zt) - H / 2 / 2 ** (Z - zt), sc = 2 ** (Z - zt);
    const tx0 = Math.floor((wx(cLon, zt) - Rr / sc) / 256), ty0 = Math.floor((wy(cLat, zt) - Rr / sc) / 256), tx1 = Math.floor((wx(cLon, zt) + Rr / sc) / 256), ty1 = Math.floor((wy(cLat, zt) + Rr / sc) / 256);
    for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) {
      const t = tile(c, zt, x, y), px = (x * 256 - x0) * 2 ** (Z - zt), py = (y * 256 - y0) * 2 ** (Z - zt);
      if (t.ok) ctx.drawImage(t.img, px, py, s + .5, s + .5);
      else if (!sobre) { const p = tile(c, zt - 1, x >> 1, y >> 1); if (p.ok) ctx.drawImage(p.img, (x & 1) * 128, (y & 1) * 128, 128, 128, px, py, s + .5, s + .5);
        else if (t.err && !navigator.onLine) foraZona(px, py, s); }
    }
    ctx.globalAlpha = 1;
  }
  // ---------- Senders senyalitzats GR / PR / SL ----------
  // Relacions route=hiking d'OpenStreetMap (Overpass, js/osm.js) per cel·les de la graella z10 (~30 km). Cada cel·la es desa a la
  // memòria cau del navegador (fita-senders-v1) i serveix sense cobertura; es renova si té més de 60 dies. Una consulta cada vegada.
  const sendC = new Map(), sendQ = []; let sendTreb = false, sendVist = new Set(), sendTot = 0;
  const cellBB = (x, y) => ({w: lonOf(x * 256, SEND_Z), e: lonOf((x + 1) * 256, SEND_Z), n: latOf(y * 256, SEND_Z), s: latOf((y + 1) * 256, SEND_Z)});
  const prepSend = L => L.map(r => ({...r, linies: r.linies.map(g => { let s = 90, n = -90, w = 180, e = -180; for (const p of g) { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); } return {g, bb: [s, w, n, e]}; })}));
  async function cel(x, y) {
    const u = `https://fita.invalid/senders/${SEND_Z}/${x}/${y}.json`; let c = null, desat = null;
    try { c = await caches.open(SEND_CACHE); const r = await c.match(u); if (r) desat = await r.json(); } catch (e) {}
    if (desat && (Date.now() - desat.ts < 60 * 864e5 || !navigator.onLine)) return desat.L;
    if (!navigator.onLine) throw new Error("offline");
    try { const L = await osm.senders(cellBB(x, y)); if (c) await c.put(u, new Response(JSON.stringify({ts: Date.now(), L}), {headers: {"Content-Type": "application/json"}})); return L; }
    catch (e) { if (desat) return desat.L; throw e; }
  }
  function demanaCel(x, y) {
    const k = x + "/" + y; sendVist.add(k); const c = sendC.get(k);
    if (c && (c.L || c.carregant || (c.err && Date.now() - c.err < 60e3))) return c.L;
    sendC.set(k, {carregant: true}); sendQ.push([x, y, k]); sendTot++; if (!sendTreb) { sendTreb = true; seguentSend(); }
    return null;
  }
  async function seguentSend() {
    let it; while ((it = sendQ.shift()) && (!senders || !sendVist.has(it[2]))) { sendC.delete(it[2]); }
    if (!it) { sendTreb = false; sendTot = 0; progres(null); return; }
    progres(t("Carregant senders {0}/{1}", sendTot - sendQ.length, sendTot), (sendTot - sendQ.length - 1) / sendTot);
    try { sendC.set(it[2], {L: prepSend(await cel(it[0], it[1]))}); } catch (e) { sendC.set(it[2], {err: Date.now()}); }
    dibuixa(); seguentSend();
  }
  // desa els senders de la ruta per anar sense cobertura (en descarregar el mapa)
  async function desaSendersRuta() {
    const cs = new Set(); ANS.forEach(an => { if (!an) return; const b = an.bbox; for (let x = Math.floor(wx(b.w, SEND_Z) / 256); x <= Math.floor(wx(b.e, SEND_Z) / 256); x++) for (let y = Math.floor(wy(b.n, SEND_Z) / 256); y <= Math.floor(wy(b.s, SEND_Z) / 256); y++) cs.add(x + "/" + y); });
    let i = 0, errs = 0; for (const k of cs) { progres(t("Carregant senders {0}/{1}", ++i, cs.size), i / cs.size); const [x, y] = k.split("/").map(Number); try { sendC.set(k, {L: prepSend(await cel(x, y))}); } catch (e) { errs++; } }
    progres(null); return {total: cs.size, errs};
  }
  function pintaSenders() {
    if (Z < 10) return;
    // caixa visible (amb la rotació) i cel·les que hi toquen
    let s = 90, n = -90, w = 180, e = -180; for (const [px, py] of [[0, 0], [W, 0], [0, H], [W, H]]) { const [la, lo] = llocDe(px, py); s = Math.min(s, la); n = Math.max(n, la); w = Math.min(w, lo); e = Math.max(e, lo); }
    sendVist = new Set(); const vis = [];
    if (Z >= 11) for (let x = Math.floor(wx(w, SEND_Z) / 256); x <= Math.floor(wx(e, SEND_Z) / 256); x++) for (let y = Math.floor(wy(n, SEND_Z) / 256); y <= Math.floor(wy(s, SEND_Z) / 256); y++) { const L = demanaCel(x, y); if (L) vis.push(L); }
    else for (const c of sendC.values()) if (c.L) vis.push(c.L); // allunyat: només el que ja hi ha
    const toca = bb => bb[0] <= n && bb[2] >= s && bb[1] <= e && bb[3] >= w, et = [];
    ctx.lineJoin = ctx.lineCap = "round";
    for (const tp of ["SL", "PR", "GR"]) {
      ctx.beginPath(); let hi = false;
      for (const L of vis) for (const r of L) { if (r.tipus !== tp) continue; let llarg = null;
        for (const l of r.linies) { if (!toca(l.bb)) continue; hi = true; l.g.forEach((p, i) => { const [x, y] = scr(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); }); if (!llarg || l.g.length > llarg.length) llarg = l.g; }
        if (llarg && Z >= 12.5) et.push([r, llarg[Math.floor(llarg.length / 2)]]); }
      if (!hi) continue;
      ctx.setLineDash([]); ctx.strokeStyle = "rgba(255,255,255,.95)"; ctx.lineWidth = Z >= 14 ? 6 : 5; ctx.stroke();
      ctx.setLineDash([9, 6]); ctx.strokeStyle = SEND_COL[tp]; ctx.lineWidth = Z >= 14 ? 3.5 : 3; ctx.stroke(); ctx.setLineDash([]);
    }
    // sigles (una per sender i zona de 220 px)
    ctx.font = "800 10.5px system-ui,sans-serif"; ctx.textBaseline = "middle"; ctx.textAlign = "center"; const posats = [];
    for (const [r, p] of et) { const txt = r.ref || r.tipus, [x, y] = scr(p[0], p[1]); if (x < 0 || y < 0 || x > W || y > H || posats.some(q => q[0] === txt && Math.hypot(q[1] - x, q[2] - y) < 220) || posats.length > 40) continue; posats.push([txt, x, y]);
      const tw = ctx.measureText(txt).width + 8; ctx.fillStyle = "#fff"; ctx.fillRect(x - tw / 2 - 1.5, y - 8.5, tw + 3, 17); ctx.fillStyle = SEND_COL[r.tipus]; ctx.fillRect(x - tw / 2, y - 7, tw, 14); ctx.fillStyle = r.tipus === "PR" ? "#222" : "#fff"; ctx.fillText(txt, x, y + .5); }
    ctx.textAlign = "start"; ctx.textBaseline = "alphabetic";
    if (sendC.size > 40) for (const k of sendC.keys()) { if (!sendVist.has(k) && !sendC.get(k).carregant) { sendC.delete(k); if (sendC.size <= 40) break; } }
  }
  // ---------- Pendents (terreny d'allaus) ----------
  // Cada tesela es calcula una sola vegada a partir de la tesela del model del terreny del mateix z/x/y (z12 o z13), fora del fotograma:
  // una tesela per torn (requestIdleCallback) i desada com a imatge. Es compara el gradient al quadrat amb tan² del llindar (sense atan).
  const pendC = new Map(), pendQ = []; let pendTreb = false, pendVist = new Set();
  function calcPend(e, z, ty) {
    const cv = document.createElement("canvas"); cv.width = cv.height = 256;
    const cx = cv.getContext("2d"), im = cx.createImageData(256, 256), d = im.data;
    for (let r = 0; r < 256; r++) {
      const res = 156543.03 * Math.cos(latOf(ty * 256 + r + .5, z) * RAD) / 2 ** z, r0 = r ? r - 1 : r, r1 = r < 255 ? r + 1 : r, dy = (r1 - r0) * res;
      for (let c = 0; c < 256; c++) {
        const c0 = c ? c - 1 : c, c1 = c < 255 ? c + 1 : c, gx = (e[r * 256 + c1] - e[r * 256 + c0]) / ((c1 - c0) * res), gy = (e[r1 * 256 + c] - e[r0 * 256 + c]) / dy, g = gx * gx + gy * gy;
        let k = -1; for (let j = 3; j >= 0; j--) if (g >= PEND_T2[j]) { k = j; break; }
        if (k < 0) continue; const col = PEND_COL[k][1], i = (r * 256 + c) * 4; d[i] = col[0]; d[i + 1] = col[1]; d[i + 2] = col[2]; d[i + 3] = col[3];
      }
    }
    cx.putImageData(im, 0, 0); return cv;
  }
  function tesPend(z, x, y) {
    const k = z + "/" + x + "/" + y; pendVist.add(k); const c = pendC.get(k); if (c) return c.cv;
    pendC.set(k, {cv: null}); pendQ.push([z, x, y, k]);
    if (!pendTreb) { pendTreb = true; setTimeout(seguentPend, 0); }
    return null;
  }
  async function seguentPend() {
    let it; while ((it = pendQ.shift()) && (!pendOn || !pendVist.has(it[3]))) pendC.delete(it[3]); // les que ja no es veuen es tornaran a demanar
    if (!it) { pendTreb = false; progres(null); return; }
    progres(t("Calculant pendents… {0}", pendQ.length + 1));
    try { const e = await dem.tesela(it[0], it[1], it[2]); const c = pendC.get(it[3]); if (c) { if (e) c.cv = calcPend(e, it[0], it[2]); else c.err = true; } } catch (er) {}
    dibuixa();
    (window.requestIdleCallback ? f => requestIdleCallback(f, {timeout: 120}) : f => setTimeout(f, 16))(seguentPend);
  }
  function pintaPendents() {
    if (Z < PEND_ZMIN) { pendVist = new Set(); return; } const zt = Z < 12.5 ? 12 : 13, sc = 2 ** (Z - zt), s = sc * 256, Rr = Math.hypot(W, H) / 2;
    const x0 = wx(cLon, zt) - W / 2 / sc, y0 = wy(cLat, zt) - H / 2 / sc;
    const tx0 = Math.floor((wx(cLon, zt) - Rr / sc) / 256), ty0 = Math.floor((wy(cLat, zt) - Rr / sc) / 256), tx1 = Math.floor((wx(cLon, zt) + Rr / sc) / 256), ty1 = Math.floor((wy(cLat, zt) + Rr / sc) / 256);
    pendVist = new Set();
    for (let x = tx0; x <= tx1; x++) for (let y = ty0; y <= ty1; y++) { const cv = tesPend(zt, x, y); if (cv) ctx.drawImage(cv, (x * 256 - x0) * sc, (y * 256 - y0) * sc, s + .5, s + .5); }
    if (pendC.size > 96) for (const k of pendC.keys()) { if (!pendVist.has(k)) { pendC.delete(k); if (pendC.size <= 96) break; } } // memòria limitada (~25 MB)
  }
  // llegenda petita de les capes superposades i atribució visible (a sota a la dreta, sense girar)
  function pintaLlegenda() {
    ctx.font = "600 10.5px system-ui,sans-serif"; ctx.textBaseline = "middle";
    // atribució de la capa base (sempre) i de les superposades, a baix a la dreta; es parteix en línies si no hi cap
    ctx.font = "600 9.5px system-ui,sans-serif";
    const maxW = Math.max(180, W - 125), linies = [];
    for (const a of [CAPES[capaEf()].atr, senders ? SEND_ATR : "", pendOn ? t("Pendents: model del terreny (Terrarium)") : ""].filter(Boolean)) {
      let cur = ""; for (const p of a.split(/(?<=[|·]) /)) { const prova = cur ? cur + " " + p : p; if (cur && ctx.measureText(prova).width > maxW) { linies.push(cur); cur = p; } else cur = prova; } if (cur) linies.push(cur);
    }
    linies.reverse().forEach((a, i) => { const w = ctx.measureText(a).width + 8, y = H - 9 - i * 13; ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(W - w - 2, y - 6.5, w, 13); ctx.fillStyle = "#222"; ctx.fillText(a, W - w + 2, y); });
    ctx.font = "600 10.5px system-ui,sans-serif";
    if (!pendOn) return;
    const y = H - 48; let x = 10; ctx.fillStyle = "rgba(255,255,255,.88)"; ctx.fillRect(6, y - 9, Z < PEND_ZMIN ? 190 : 176, 18);
    if (Z < PEND_ZMIN) { ctx.fillStyle = "#222"; ctx.fillText(t("Pendents: apropa el mapa"), x, y); return; }
    for (const [g, c] of PEND_COL) { ctx.fillStyle = `rgba(${c[0]},${c[1]},${c[2]},.9)`; ctx.fillRect(x, y - 5, 10, 10); ctx.fillStyle = "#222"; const s = g === 45 ? ">45°" : g + "°"; ctx.fillText(s, x + 13, y); x += 17 + ctx.measureText(s).width + 8; }
  }
  // lloc trobat amb el cercador
  function pintaCercat() {
    if (!cercat) return; const [x, y] = scr(cercat.lat, cercat.lon);
    ctx.save(); ctx.translate(x, y); ctx.beginPath(); ctx.moveTo(0, 0); ctx.bezierCurveTo(-9, -12, -9, -24, 0, -24); ctx.bezierCurveTo(9, -24, 9, -12, 0, 0); ctx.fillStyle = "#e11d48"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, -16, 3.2, 0, 7); ctx.fillStyle = "#fff"; ctx.fill();
    if (cercat.nom) { ctx.font = "700 12px system-ui,sans-serif"; ctx.textBaseline = "middle"; const w = ctx.measureText(cercat.nom).width + 10; ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.fillRect(10, -24, w, 18); ctx.fillStyle = "#111"; ctx.fillText(cercat.nom, 15, -15); }
    ctx.restore();
  }
  // progrés de les tasques llargues damunt del mapa («Descarregant mapes 120/800», «Carregant camins 7/12»); f entre 0 i 1 (opcional)
  function progres(txt, f) {
    const el = $("#mProg"); if (!el) return;
    if (!txt) { el.style.display = "none"; return; }
    el.style.display = ""; el.querySelector("span").textContent = txt; const b = el.querySelector("b"); b.style.width = f == null ? "100%" : Math.round(f * 100) + "%"; b.classList.toggle("ind", f == null);
  }
  // sense connexió i sense tesela desada: avís a la tesela en lloc del fons buit
  function foraZona(px, py, s) {
    ctx.fillStyle = "#d8d4c8"; ctx.fillRect(px, py, s + .5, s + .5); ctx.strokeStyle = "rgba(0,0,0,.08)"; ctx.lineWidth = 1; ctx.beginPath();
    for (let d = 16; d < 2 * s; d += 16) { ctx.moveTo(px + Math.min(d, s), py + Math.max(0, d - s)); ctx.lineTo(px + Math.max(0, d - s), py + Math.min(d, s)); } ctx.stroke();
    if (s >= 140) { ctx.globalAlpha = 1; ctx.font = "700 12px system-ui,sans-serif"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillStyle = "#6b6657"; ctx.fillText(t("Fora de la zona desada"), px + s / 2, py + s / 2); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic"; ctx.globalAlpha = opac; }
  }
  // cobertura estimada: track pintat (verd bona, groc possible, vermell sense) i antenes
  function pintaCob() {
    if (!cob || cob.dia !== diaAct) return;
    for (const s of cob.mostres) { const [x, y] = scr(s.lat, s.lon); ctx.beginPath(); ctx.arc(x, y, Z > 14 ? 9 : 7, 0, 7); ctx.fillStyle = s.e === 2 ? "rgba(34,197,94,.55)" : s.e === 1 ? "rgba(234,179,8,.6)" : "rgba(220,38,38,.6)"; ctx.fill(); }
    for (const l of cob.llocs || []) { const [x, y] = scr(l.lat, l.lon); if (x < -20 || y < -20 || x > W + 20 || y > H + 20) continue; ctx.strokeStyle = "#111"; ctx.fillStyle = "#fff"; ctx.lineWidth = 1.5; ctx.beginPath(); ctx.moveTo(x, y - 9); ctx.lineTo(x - 5, y + 5); ctx.lineTo(x + 5, y + 5); ctx.closePath(); ctx.fill(); ctx.stroke(); ctx.beginPath(); ctx.arc(x, y - 10, 2.5, 0, 7); ctx.fillStyle = "#e11d48"; ctx.fill(); }
  }
  const colPend = p => { const a = Math.abs(p); return a < 8 ? "#2e9d57" : a < 15 ? "#c8b400" : a < 25 ? "#e67e22" : a < 35 ? "#d63a2a" : "#7a1d6e"; };
  function linia(pts, col, w, dash = [], halo = true) {
    if (!pts || pts.length < 2) return;
    ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = scr(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.lineJoin = ctx.lineCap = "round";
    if (halo) { ctx.setLineDash([]); ctx.strokeStyle = "rgba(255,255,255,.85)"; ctx.lineWidth = w + 4; ctx.stroke(); }
    ctx.setLineDash(dash); ctx.strokeStyle = col; ctx.lineWidth = w; ctx.stroke(); ctx.setLineDash([]);
  }
  let etiquetes = [];
  function pintaRuta() {
    etiquetes = [];
    if (!R) return;
    ANS.forEach((an, d) => { if (d !== diaAct && an) linia(an.pts, COL_DIA[d % 4], 3, [], true); });
    // plans B: discontinu taronja; el que se segueix, més gruixut
    for (const p of R.plansCalc || []) {
      if (p.dia !== diaAct || amagats.has(p.codi)) continue;
      const act = plaAct && plaAct === p.codi || destacat === p.codi, pts = p.pts || p.linia;
      linia(pts, colPla(p), act ? 6 : 3, p.pts && !p.linia ? (p.tipus === "C" ? [10, 4, 2, 4] : p.tipus === "A+" ? [2, 7] : [10, 6]) : [3, 6], true);
      // etiqueta amb el codi al mig del pla
      if (pts && pts.length > 1 && Z >= 11) etiquetes.push(() => { const q = pts[Math.floor(pts.length / (p.tipus === "A+" || p.tipus === "C" ? 4 : 2))], [x, y] = scr(q[0], q[1]); ctx.font = "800 11px system-ui,sans-serif"; const w = ctx.measureText(p.codi).width + 10;
        ctx.fillStyle = colPla(p); ctx.beginPath(); ctx.roundRect ? ctx.roundRect(x - w / 2, y - 9, w, 18, 6) : ctx.rect(x - w / 2, y - 9, w, 18); ctx.fill(); ctx.fillStyle = "#fff"; ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText(p.codi, x, y + .5); ctx.textAlign = "start"; ctx.textBaseline = "alphabetic"; });
    }
    const an = ANS[diaAct]; if (!an) return;
    // track del dia
    const pts = an.pts;
    ctx.lineJoin = ctx.lineCap = "round";
    ctx.beginPath(); pts.forEach((p, i) => { const [x, y] = scr(p[0], p[1]); i ? ctx.lineTo(x, y) : ctx.moveTo(x, y); });
    ctx.strokeStyle = "rgba(255,255,255,.9)"; ctx.lineWidth = 8; ctx.stroke();
    if (estil === "pendent" && !an.senseCota) {
      ctx.lineWidth = 4.5;
      for (let i = 1; i < pts.length; i++) { const [x0, y0] = scr(pts[i - 1][0], pts[i - 1][1]), [x1, y1] = scr(pts[i][0], pts[i][1]); ctx.strokeStyle = colPend(an.pend[i]); ctx.beginPath(); ctx.moveTo(x0, y0); ctx.lineTo(x1, y1); ctx.stroke(); }
    } else { ctx.strokeStyle = COL_DIA[diaAct % 4]; ctx.lineWidth = 4.5; ctx.stroke(); }
    // fletxes de sentit
    ctx.fillStyle = "#fff";
    for (let m = 600; m < an.total; m += Math.max(600, an.total / 12)) { const a = motor.puntA(pts, m), b = motor.puntA(pts, m + 25), [x0, y0] = scr(a[0], a[1]), [x1, y1] = scr(b[0], b[1]), ang = Math.atan2(y1 - y0, x1 - x0); ctx.save(); ctx.translate(x0, y0); ctx.rotate(ang); ctx.beginPath(); ctx.moveTo(5, 0); ctx.lineTo(-3, -3.5); ctx.lineTo(-3, 3.5); ctx.closePath(); ctx.fill(); ctx.restore(); }
    // punts
    ctx.font = "700 12px system-ui,sans-serif"; ctx.textBaseline = "middle";
    for (const w of an.wpts) {
      const [x, y] = scr(w.lat, w.lon);
      if (x < -40 || y < -40 || x > W + 40 || y > H + 40) continue;
      if (w.decisio) { ctx.save(); ctx.translate(x, y); ctx.rotate(Math.PI / 4); ctx.fillStyle = "#e67e22"; ctx.fillRect(-6.5, -6.5, 13, 13); ctx.strokeStyle = "#fff"; ctx.lineWidth = 2; ctx.strokeRect(-6.5, -6.5, 13, 13); ctx.restore(); }
      else { ctx.beginPath(); ctx.arc(x, y, 6, 0, 7); ctx.fillStyle = w.cat === "inici" ? "#2e9d57" : w.cat === "final" ? "#c62828" : "#fff"; ctx.fill(); ctx.lineWidth = 2.5; ctx.strokeStyle = "#1b2a1e"; ctx.stroke(); }
      if (Z >= 12.5 || w.decisio) { const t = w.codi, tw = ctx.measureText(t).width; ctx.fillStyle = "rgba(255,255,255,.92)"; ctx.fillRect(x + 9, y - 9, tw + 8, 18); ctx.fillStyle = "#111"; ctx.fillText(t, x + 13, y); }
    }
    for (const w of an.fora || []) { const [x, y] = scr(w.lat, w.lon); ctx.beginPath(); ctx.arc(x, y, 4, 0, 7); ctx.fillStyle = "#888"; ctx.fill(); }
  }
  function pintaRastre() { if (rastre && rastre.length > 1) linia(rastre, "#e11d48", 3, [], true); }
  function pintaGps() {
    if (!pos) return; const [x, y] = scr(pos.lat, pos.lon), mpp = 156543.03 * Math.cos(pos.lat * RAD) / 2 ** Z, r = Math.max(8, (pos.acc || 10) / mpp);
    ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.fillStyle = "rgba(37,99,235,.14)"; ctx.fill();
    const h = hdg != null ? hdg : pos.hdg; if (h != null && isFinite(h)) { ctx.save(); ctx.translate(x, y); ctx.rotate((h + rot) * RAD); const g = ctx.createRadialGradient(0, 0, 4, 0, 0, 46); g.addColorStop(0, "rgba(37,99,235,.55)"); g.addColorStop(1, "rgba(37,99,235,0)"); ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, 46, -Math.PI / 2 - .45, -Math.PI / 2 + .45); ctx.closePath(); ctx.fillStyle = g; ctx.fill(); ctx.restore(); }
    ctx.beginPath(); ctx.arc(x, y, 8, 0, 7); ctx.fillStyle = "#2563eb"; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = "#fff"; ctx.stroke();
  }
  // editor de plans: el traçat que s'està dibuixant i els punts tocats
  function pintaEdicio() {
    if (!edicio) return;
    const col = edicio.col || "#e67e22";
    linia(edicio.pts, col, 5, [], true);
    if (edicio.marc) linia(edicio.marc, "#d63a2a", 8, [8, 6], false);
    if (edicio.extra) linia(edicio.extra, "#1f6fd1", 3, [4, 5], true);
    (edicio.tocs || []).forEach((q, i) => { const [x, y] = scr(q[0], q[1]); ctx.beginPath(); ctx.arc(x, y, i ? 6 : 8, 0, 7); ctx.fillStyle = i ? "#fff" : col; ctx.fill(); ctx.lineWidth = 3; ctx.strokeStyle = col; ctx.stroke(); });
  }
  const llocDe = (px, py) => { const [ux, uy] = unrot(px - W / 2, py - H / 2); return [latOf(wy(cLat, Z) + uy, Z), lonOf(wx(cLon, Z) + ux, Z)]; };
  function pintaMarca() {
    const an = ANS[diaAct]; if (marcaM == null || !an) return; const p = motor.puntA(an.pts, marcaM), [x, y] = scr(p[0], p[1]);
    ctx.beginPath(); ctx.arc(x, y, 9, 0, 7); ctx.fillStyle = "rgba(225,29,72,.25)"; ctx.fill(); ctx.beginPath(); ctx.arc(x, y, 5, 0, 7); ctx.fillStyle = "#e11d48"; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = "#fff"; ctx.stroke();
  }
  function pintaEscala() {
    const mpp = 156543.03 * Math.cos(cLat * RAD) / 2 ** Z, opts = [50, 100, 200, 500, 1000, 2000, 5000, 10000, 20000]; let m = opts[0]; for (const o of opts) if (o / mpp < 110) m = o;
    const px = m / mpp; ctx.fillStyle = "rgba(255,255,255,.85)"; ctx.fillRect(10, H - 28, px + 16, 20); ctx.fillStyle = "#111"; ctx.fillRect(18, H - 14, px, 3);
    ctx.font = "600 11px system-ui"; ctx.textBaseline = "alphabetic"; ctx.fillText(m >= 1000 ? m / 1000 + " km" : m + " m", 18, H - 17);
  }

  // ---------- Gestos ----------
  function zoomA(nz, px, py) { nz = Math.max(3, Math.min(19, nz)); const [ux, uy] = unrot(px - W / 2, py - H / 2), la = latOf(wy(cLat, Z) + uy, Z), lo = lonOf(wx(cLon, Z) + ux, Z); Z = nz; cLon = lonOf(wx(lo, Z) - ux, Z); cLat = latOf(wy(la, Z) - uy, Z); dibuixa(); }
  function mou(dx, dy) { const [a, b] = unrot(dx, dy); cLon = lonOf(wx(cLon, Z) - a, Z); cLat = latOf(wy(cLat, Z) - b, Z); }
  function posaMode(m) { mode = m; store.set("mapMode", m); const b = $("#mNord"); if (b) { b.classList.toggle("on", m === "rumb"); b.title = m === "rumb" ? t("Rumb amunt") : t("Nord amunt"); } if (m === "nord") setRot(0); if (m === "rumb") { posaSeguir(true); aplicaRumb(); } dibuixa(); }
  function aplicaRumb() { if (mode !== "rumb") return; const h = hdg != null ? hdg : pos && pos.hdg; if (h != null && isFinite(h)) setRot(-h); }
  function events() {
    const pt = new Map(); let last = null, pinch = null, tap = 0, ini = null;
    cv.addEventListener("pointerdown", e => { cv.setPointerCapture(e.pointerId); ini = pt.size ? null : {x: e.offsetX, y: e.offsetY, t: Date.now()}; pt.set(e.pointerId, [e.offsetX, e.offsetY]); last = [e.offsetX, e.offsetY]; if (pt.size === 2) { const [a, b] = [...pt.values()]; pinch = {d: Math.hypot(a[0] - b[0], a[1] - b[1]), z: Z, ang: Math.atan2(b[1] - a[1], b[0] - a[0]), rot, girat: false}; }
      const n = Date.now(); if (!toc && n - tap < 300 && pt.size === 1) zoomA(Z + 1, e.offsetX, e.offsetY); tap = n; });
    cv.addEventListener("pointermove", e => {
      if (!pt.has(e.pointerId)) return; pt.set(e.pointerId, [e.offsetX, e.offsetY]);
      if (pt.size === 2 && pinch) { const [a, b] = [...pt.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), da = nrm((Math.atan2(b[1] - a[1], b[0] - a[0]) - pinch.ang) / RAD);
        if (Math.abs(da) > 12) pinch.girat = true; if (pinch.girat) { if (mode !== "lliure") { mode = "lliure"; store.set("mapMode", "lliure"); const bt = $("#mNord"); if (bt) bt.classList.remove("on"); } setRot(pinch.rot + da); }
        zoomA(pinch.z + Math.log2(d / pinch.d), (a[0] + b[0]) / 2, (a[1] + b[1]) / 2); return; }
      if (pt.size === 1 && last) { mou(e.offsetX - last[0], e.offsetY - last[1]); last = [e.offsetX, e.offsetY]; if (seguir) posaSeguir(false); dibuixa(); }
    });
    const fi = e => { if (toc && ini && e.type === "pointerup" && pt.size === 1 && Date.now() - ini.t < 450 && Math.hypot(e.offsetX - ini.x, e.offsetY - ini.y) < 9) toc(...llocDe(e.offsetX, e.offsetY)); if (pt.size > 1) ini = null;
      pt.delete(e.pointerId); if (pt.size < 2) pinch = null; if (pt.size === 1) last = [...pt.values()][0]; store.set("mapVista", [cLat, cLon, Z]); };
    cv.addEventListener("pointerup", fi); cv.addEventListener("pointercancel", fi);
    cv.addEventListener("wheel", e => { e.preventDefault(); zoomA(Z - Math.sign(e.deltaY) * .5, e.offsetX, e.offsetY); }, {passive: false});
    window.addEventListener("resize", mida);
  }
  function mida() { if (!cv) return; const r = cv.getBoundingClientRect(); if (!r.width) return; dpr = window.devicePixelRatio || 1; W = r.width; H = r.height; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); dibuixa(); }
  function encaixa(bb) {
    if (!bb) return; if (!W) { perEncaixar = true; return; } perEncaixar = false; const marg = 40;
    for (let z = 17; z >= 3; z -= .25) { if (wx(bb.e, z) - wx(bb.w, z) < W - 2 * marg && wy(bb.s, z) - wy(bb.n, z) < H - 2 * marg) { Z = z; break; } }
    cLat = (bb.s + bb.n) / 2; cLon = (bb.w + bb.e) / 2; dibuixa();
  }
  let offY = 0;
  // centra el mapa perquè el punt quedi offY píxels per sobre del centre (respectant la rotació)
  function centraGps(p) { const gx = wx(p.lon, Z), gy = wy(p.lat, Z); cLon = lonOf(gx + offY * sr, Z); cLat = latOf(gy + offY * cr, Z); }
  function posaSeguir(on) { seguir = on; const b = $("#mSeguir"); if (b) b.classList.toggle("on", on); if (on && pos) { if (Z < 14) Z = 15; centraGps(pos); dibuixa(); } }

  // ---------- Teselles sense cobertura ----------
  function llistaTeselles(c) {
    const set = new Set(), pts = [];
    ANS.forEach(an => { if (an) for (let i = 0; i < an.pts.length; i += 3) pts.push(an.pts[i]); });
    for (const p of R ? R.plansCalc || [] : []) for (const q of (p.pts || p.linia || [])) pts.push(q);
    for (let z = TZ0; z <= TZ1; z++) for (const p of pts) {
      const b = BUF[z], dl = b / 110540, dn = b / (111320 * Math.cos(p[0] * RAD));
      const xa = Math.floor(wx(p[1] - dn, z) / 256), xb = Math.floor(wx(p[1] + dn, z) / 256), ya = Math.floor(wy(p[0] + dl, z) / 256), yb = Math.floor(wy(p[0] - dl, z) / 256);
      for (let x = xa; x <= xb; x++) for (let y = ya; y <= yb; y++) set.add(z + "/" + x + "/" + y);
    }
    return [...set].map(k => { const [z, x, y] = k.split("/"); return urlTesela(c, z, x, y); });
  }
  async function estatOffline() {
    if (!R || !("caches" in window)) return {fetes: 0, total: 0, capa};
    const c = capaEf(), cfg = CAPES[c]; if (!cfg.offline) return {fetes: 0, total: 0, capa: c, noOffline: true};
    const urls = llistaTeselles(c), cache = await caches.open(CACHE), keys = new Set((await cache.keys()).map(r => r.url));
    return {fetes: urls.filter(u => keys.has(u)).length, total: urls.length, capa: c};
  }
  let baixant = false;
  async function descarregaOffline(prog) {
    if (baixant || !R) return; const c = capaEf(); if (!CAPES[c].offline) throw new Error(t("Aquesta capa no es pot desar (condicions d'ús). Tria un mapa oficial (ICGC, IGN, swisstopo…)."));
    if (!navigator.onLine) throw new Error(t("Cal connexió (millor wifi)."));
    baixant = true;
    try { if (navigator.storage && navigator.storage.persist) await navigator.storage.persist(); } catch (e) {}
    const urls = llistaTeselles(c), cache = await caches.open(CACHE), keys = new Set((await cache.keys()).map(r => r.url));
    // les teselles desades abans en mode opac (no-cors) es tornen a baixar amb CORS: alliberen molta quota
    if (CAPES[c].cors) for (const u of urls) if (keys.has(u)) { const r = await cache.match(u); if (r && r.type === "opaque") { await cache.delete(u); keys.delete(u); } }
    const falta = urls.filter(u => !keys.has(u));
    let fet = urls.length - falta.length, errs = 0, i = 0, senseEspai = false;
    const avanc = () => { if (prog) prog(fet, urls.length); progres(t("Descarregant mapes {0}/{1}", fet, urls.length), fet / Math.max(1, urls.length)); };
    // amb CORS i només respostes bones (no opaques); si el servidor no admet CORS, la tesela no es desa (compta com a error)
    const w = async () => { while (i < falta.length && !senseEspai) { const u = falta[i++];
      try { const r = await fetch(u, {mode: "cors"}); if (!r.ok) throw new Error(r.status); await cache.put(u, r); fet++; }
      catch (e) { if (e && (e.name === "QuotaExceededError" || /quota/i.test(e.message || ""))) senseEspai = true; else errs++; }
      if (fet % 8 === 0) avanc(); } };
    avanc(); try { await Promise.all([1, 2, 3, 4, 5, 6].map(w)); if (!senseEspai) await desaSendersRuta().catch(() => {}); } finally { baixant = false; progres(null); } if (prog) prog(fet, urls.length);
    if (senseEspai) { let lliure = ""; try { const q = await navigator.storage.estimate(); lliure = " " + t("(n'hi ha {0} MB lliures per a l'app)", Math.max(0, Math.round((q.quota - q.usage) / 1048576))); } catch (e) {}
      throw new Error(t("Falta espai al mòbil: s'han desat {0} de {1} teselles. Allibera espai (fotos, vídeos, altres apps) i torna-ho a provar.", fet, urls.length) + lliure); }
    return {fet, total: urls.length, errs};
  }

  return {
    CAPES,
    init(canvas) { cv = canvas; ctx = cv.getContext("2d"); const v = store.get("mapVista", null); if (v) [cLat, cLon, Z] = v; events(); if (mode === "lliure") mode = "nord"; },
    mostra() { vist = true; mida(); if (perEncaixar && ANS[diaAct]) encaixa(ANS[diaAct].bbox); },
    setRuta(ruta, ans, d = 0, encaixar = false) {
      const nova = !R || R.id !== ruta?.id; R = ruta; ANS = ans || []; diaAct = d;
      if (ruta && ANS[d] && (!capa || nova && !store.get("capa", null))) capa = capaDefecte(ANS[d].bbox);
      if (ruta && (nova || encaixar) && ANS[d]) encaixa(ANS[d].bbox); else dibuixa();
    },
    setPla(codi) { plaAct = codi; dibuixa(); },
    setGps(p) { pos = p; aplicaRumb(); if (seguir && p) centraGps(p); dibuixa(); },
    posaOffY(px) { offY = px || 0; if (seguir && pos) centraGps(pos); dibuixa(); },
    setRumb(h) { hdg = h; aplicaRumb(); dibuixa(); },
    mode: () => mode, posaMode, nord() { posaMode(mode === "nord" ? "rumb" : "nord"); },
    setCob(c) { cob = c; dibuixa(); },
    posaToc(f) { toc = f; }, setEdicio(e) { edicio = e; dibuixa(); }, colPla,
    amagat: c => amagats.has(c), amaga(c, v) { v ? amagats.add(c) : amagats.delete(c); store.set("plansAmagats", [...amagats]); dibuixa(); },
    destaca(c) { destacat = c; dibuixa(); },
    encaixaPts(pts) { if (!pts || !pts.length) return; let s = 90, n = -90, w = 180, e = -180; for (const p of pts) { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); } encaixa({s, n, w, e}); },
    radar: () => radar, opac: () => opac, posaOpac(v) { opac = v; store.set("opacMapa", v); dibuixa(); },
    // radar de pluja (RainViewer, només en ús personal): últims 6 fotogrames + previsió immediata; es desen per veure'ls sense cobertura
    async posaRadar(on) {
      clearInterval(radarRefresc); clearInterval(radarPlay); radarPlay = null;
      if (!on || !metno.personal()) { radar = null; dibuixa(); return null; }
      let fr = null;
      try { const j = await (await fetchT("https://api.rainviewer.com/public/weather-maps.json", 12000)).json();
        fr = [...(j.radar && j.radar.past || []).slice(-6), ...(j.radar && j.radar.nowcast || []).slice(0, 2)].map(f => ({url: j.host + f.path + "/256/{z}/{x}/{y}/2/1_1.png", ts: f.time * 1000, prev: f.time * 1000 > Date.now()}));
        store.set("radarMeta", fr); }
      catch (e) { fr = store.get("radarMeta", null); if (!fr) throw new Error(t("Radar no disponible ara mateix")); }
      if (!fr.length) throw new Error(t("Radar no disponible ara mateix"));
      for (const k of [...tiles.keys()]) if (k.startsWith("radar")) tiles.delete(k);
      radar = {frames: fr, i: fr.filter(f => !f.prev).length - 1, ts: fr[fr.filter(f => !f.prev).length - 1].ts, offline: !navigator.onLine};
      dibuixa(); radarDesa();
      radarRefresc = setInterval(() => { if (radar && navigator.onLine) this.posaRadar(true).catch(() => {}); }, 6 * 60e3);
      return radar;
    },
    radarPas(i) { if (!radar) return; radar.i = Math.max(0, Math.min(radar.frames.length - 1, i)); radar.ts = radar.frames[radar.i].ts; dibuixa(); return radar; },
    radarAnima(cb) { if (!radar) return; if (radarPlay) { clearInterval(radarPlay); radarPlay = null; return false; } radarPlay = setInterval(() => { radar.i = (radar.i + 1) % radar.frames.length; radar.ts = radar.frames[radar.i].ts; dibuixa(); cb && cb(radar); }, 700); return true; }, cobCat: () => cobCat, posaCobCat(v) { cobCat = v; store.set("cobCat", v); dibuixa(); },
    setRastre(r) { rastre = r; dibuixa(); },
    marca(m) { marcaM = m; dibuixa(); },
    encaixa() { if (ANS[diaAct]) encaixa(ANS[diaAct].bbox); },
    centra(lat, lon, z = 15) { cLat = lat; cLon = lon; Z = z; dibuixa(); }, centre: () => [cLat, cLon],
    zoom(d) { zoomA(Z + d, W / 2, H / 2); },
    seguir: posaSeguir, esSeguir: () => seguir,
    capa: () => capaEf(), posaCapa(c) { capa = c; store.set("capa", c); dibuixa(); },
    estil: () => estil, posaEstil(e) { estil = e; store.set("estilTrack", e); dibuixa(); },
    // capes superposades: senders senyalitzats (OpenStreetMap) i pendents (terreny d'allaus)
    SEND_COL, SEND_ATR, capaEf, senders: () => senders, posaSenders(v) { senders = !!v; store.set("capaSenders", senders); dibuixa(); },
    pendents: () => pendOn, posaPendents(v) { pendOn = !!v; store.set("capaPendents", pendOn); if (!pendOn) { pendQ.length = 0; progres(null); } dibuixa(); },
    posaCercat(l) { cercat = l || null; if (l) { cLat = l.lat; cLon = l.lon; Z = Math.max(Z, l.z || 14); } dibuixa(); },
    progres, estatOffline, descarregaOffline, dibuixa, mida
  };
})();
