// Fita · butlletins d'allaus (EAWS, CAAMLv6) i creuament amb les pendents de la ruta.
// - Regions: micro-regions EAWS (regions.avalanches.org, CC0), simplificades a js/allaus-regions.json (funciona sense cobertura).
// - Butlletins: agregador EAWS https://static.avalanche.report/eaws_bulletins/{data}/{data}-{PROVEÏDOR}.json (CORS, sense clau).
//   Mode Professional: només Euregio (Tirol, Tirol del Sud, Trentino · CC BY 4.0), SLF (Suïssa) i Météo-France.
//   Mode Personal: a més, ICGC (Catalunya), Lauegi (Aran) i Aragó. La resta, només enllaç al web oficial.
// - AEMET (butlletí nivològic del Pirineu): només amb la clau OpenData de l'usuari (Ajustos).
// El resum mai substitueix el butlletí: es mostra sempre l'hora d'emissió, la validesa, la font i l'enllaç al butlletí complet.
"use strict";
const allaus = (() => {
  const BASE = "https://static.avalanche.report/eaws_bulletins/";
  const NIV = {low: 1, moderate: 2, considerable: 3, high: 4, very_high: 5, no_snow: 0, no_rating: null};
  // noms oficials dels nivells de l'escala europea (EAWS) a cada idioma; aquí i no al diccionari per no confondre'ls amb altres usos de «Moderat», «Fort»…
  const NOM_NIV = {ca: ["Sense neu", "Feble", "Moderat", "Marcat", "Fort", "Molt fort"], es: ["Sin nieve", "Débil", "Limitado", "Notable", "Fuerte", "Muy fuerte"], fr: ["Pas de neige", "Faible", "Limité", "Marqué", "Fort", "Très fort"],
    it: ["Senza neve", "Debole", "Moderato", "Marcato", "Forte", "Molto forte"], de: ["Kein Schnee", "gering", "mäßig", "erheblich", "groß", "sehr groß"], en: ["No snow", "Low", "Moderate", "Considerable", "High", "Very high"]};
  const nn = v => (NOM_NIV[LANG] || NOM_NIV.ca)[v];
  const COL = ["#d9d9d9", "#ccff66", "#ffff00", "#ff9900", "#ff0000", "#000000"];
  const PROB = {new_snow: "neu recent", wind_slab: "neu ventada", persistent_weak_layers: "capes febles persistents", wet_snow: "neu humida", gliding_snow: "lliscament basal",
    cornices: "cornises", no_distinct_avalanche_problem: "sense problema definit", favourable_situation: "situació favorable"};
  const ASP = ["N", "NE", "E", "SE", "S", "SW", "W", "NW"];
  // proveïdors: fitxer de l'agregador, crèdit obligatori, web del butlletí complet i en quin mode es pot fer servir
  const PROV = {
    "AT-07": {nom: "Euregio (Tirol)", credit: "© Lawinenwarndienst Tirol / Südtirol / Meteotrentino · avalanche.report · CC BY 4.0", web: d => "https://avalanche.report/bulletin/" + d, pro: true},
    "IT-32-BZ": {nom: "Euregio (Südtirol)", credit: "© Lawinenwarndienst Tirol / Südtirol / Meteotrentino · avalanche.report · CC BY 4.0", web: d => "https://avalanche.report/bulletin/" + d, pro: true},
    "IT-32-TN": {nom: "Euregio (Trentino)", credit: "© Lawinenwarndienst Tirol / Südtirol / Meteotrentino · avalanche.report · CC BY 4.0", web: d => "https://avalanche.report/bulletin/" + d, pro: true},
    "CH": {nom: "SLF", credit: "WSL-Institut für Schnee- und Lawinenforschung SLF", web: () => "https://www.slf.ch/", pro: true},
    "FR": {nom: "Météo-France", credit: "Source : Météo-France", web: () => "https://meteofrance.com/meteo-montagne", pro: true},
    "ES-CT-L": {nom: "Lauegi (Aran)", credit: "Lauegi · Conselh Generau d'Aran", web: () => "https://lauegi.report", pro: false},
    "ES-CT": {nom: "ICGC (BPA)", credit: "Institut Cartogràfic i Geològic de Catalunya (ICGC)", web: () => "https://bpa.icgc.cat", pro: false},
    "ES-AR": {nom: "Aragón (aludes)", credit: "Gobierno de Aragón · aludes.aragon.es", web: () => "https://aludes.aragon.es", pro: false},
    "AD": {nom: "Andorra", credit: "Servei Meteorològic Nacional d'Andorra", web: () => "https://www.meteo.ad/", pro: false, nomesEnllac: true},
    "ES-NA": {nom: "Navarra (AEMET)", credit: "AEMET", web: () => AEMET_WEB, pro: false, nomesEnllac: true}
  };
  const AEMET_WEB = "https://www.aemet.es/es/eltiempo/prediccion/montana/boletin_peligro_aludes";
  const provDe = id => { if (id.startsWith("CH-")) return "CH"; return Object.keys(PROV).filter(k => k !== "CH" && (id === k || id.startsWith(k + "-"))).sort((a, b) => b.length - a.length)[0] || null; };
  const permes = k => !!PROV[k] && !PROV[k].nomesEnllac && (PROV[k].pro || metno.personal());
  // zona AEMET del butlletí nivològic: 0 Pirineu català (i Aran), 1 Pirineu navarrès i aragonès (Andorra no hi és: només enllaç)
  const zonaAemet = id => /^ES-CT/.test(id) ? 0 : /^(ES-AR|ES-NA)/.test(id) ? 1 : null;
  const aemetClau = () => (store.get("aemetClau", "") || "").trim();
  const mode = () => store.get("allausMode", "auto");

  // ---------- regions ----------
  let REG = null;
  async function regions() {
    if (REG) return REG;
    const r = await fetch("js/allaus-regions.json"); if (!r.ok) throw new Error("regions " + r.status);
    REG = await r.json(); return REG;
  }
  function dins(lat, lon, f) { let ins = false; for (let i = 0, n = f.length / 2, j = n - 1; i < n; j = i++) { const yi = f[2 * i], xi = f[2 * i + 1], yj = f[2 * j], xj = f[2 * j + 1]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) ins = !ins; } return ins; }
  // regions que travessa un track (un punt cada ~150 m)
  async function regionsDe(pts) {
    const G = await regions(), ids = new Set(), cand = [];
    let s = 90, n = -90, w = 180, e = -180; pts.forEach(p => { s = Math.min(s, p[0]); n = Math.max(n, p[0]); w = Math.min(w, p[1]); e = Math.max(e, p[1]); });
    for (const [id, rs] of Object.entries(G.r)) { // descarta ràpid per caixa
      if (rs.some(f => { let a = 90, b = -90, c = 180, d = -180; for (let i = 0; i < f.length; i += 2) { a = Math.min(a, f[i]); b = Math.max(b, f[i]); c = Math.min(c, f[i + 1]); d = Math.max(d, f[i + 1]); } return !(b < s || a > n || d < w || c > e); })) cand.push([id, rs]);
    }
    if (!cand.length) return [];
    let last = -1e9; for (const p of pts) { if (p[3] != null && p[3] - last < 150 && p !== pts[pts.length - 1]) continue; last = p[3] ?? last + 150; for (const [id, rs] of cand) if (!ids.has(id) && rs.some(f => dins(p[0], p[1], f))) ids.add(id); }
    return [...ids];
  }
  const nomRegio = id => { const n = REG && REG.n && REG.n[id]; return n ? (n[LANG] || n.en) : id; };

  // ---------- butlletins ----------
  const MEM = new Map();
  async function fitxer(data, prov) {
    const ll = ["ca", "es", "fr", "it", "de"].includes(LANG) ? [prov + "." + LANG, prov] : [prov];
    for (const f of ll) {
      const u = `${BASE}${data}/${data}-${f}.json`;
      if (MEM.has(u)) { const v = await MEM.get(u); if (v) return v; continue; }
      const p = fetchT(u, 45000).then(r => r.ok ? r.json() : null).catch(() => null); MEM.set(u, p);
      const j = await p; MEM.delete(u); if (j && j.bulletins) return j; // MEM només evita baixades duplicades mentre una és en curs
    }
    return null;
  }
  const num = x => x == null ? null : /^\d+$/.test(String(x)) ? +x : String(x); // "treeline" es manté com a text
  const elev = e => ({lo: e ? num(e.lowerBound) : null, hi: e ? num(e.upperBound) : null});
  function resumeix(b, id, prov, data) {
    const P = PROV[prov], niv = (b.dangerRatings || []).map(r => ({v: NIV[r.mainValue], sub: r.customData && r.customData.CH && r.customData.CH.subdivision || null, ...elev(r.elevation), per: r.validTimePeriod || "all_day", asp: r.aspects || null}));
    const pr = (b.avalancheProblems || []).map(p => ({tipus: p.problemType, asp: p.aspects || [], ...elev(p.elevation), per: p.validTimePeriod || "all_day", v: p.dangerRatingValue ? NIV[p.dangerRatingValue] : null, mida: p.avalancheSize || null}));
    const tn = (b.tendency || []).find(x => x && (x.tendencyType || x.highlights || x.comment));
    const vs = niv.map(x => x.v).filter(x => x != null);
    return {id, nom: (b.regions || []).find(r => r.regionID === id)?.name || nomRegio(id), prov, font: P.nom, credit: P.credit + (prov === "FR" ? " · " + (b.publicationTime || "").slice(0, 10) : ""),
      web: P.web(data), pub: b.publicationTime || null, de: b.validTime && b.validTime.startTime || null, fins: b.validTime && b.validTime.endTime || null,
      niv, max: vs.length ? Math.max(...vs) : null, pr, tend: tn ? {tipus: tn.tendencyType || null, txt: tn.highlights || tn.comment || ""} : null,
      txt: (b.avalancheActivity && (b.avalancheActivity.highlights || "")) || "", lang: b.lang || ""};
  }
  // data del butlletí per a un dia de ruta: el del mateix dia si és avui o demà (si ja ha sortit); si no, el d'avui
  function dataPer(iso) { const av = isoAvui(); return iso && diesEntre(av, iso) >= 0 && diesEntre(av, iso) <= 1 ? iso : av; }
  async function perDia(ids, isoRuta) {
    let data = dataPer(isoRuta), nota = !isoRuta ? "sensedata" : data !== isoRuta ? (diesEntre(isoAvui(), isoRuta) > 1 ? "lluny" : "passat") : null;
    const out = {data, dataRuta: isoRuta, nota, regs: [], enllacos: []};
    const porta = async dt => {
      const regs = [], enl = [];
      for (const id of ids) {
        const pv = provDe(id); if (!pv) continue;
        if (!permes(pv)) { if (!enl.some(x => x.prov === pv)) enl.push({prov: pv, nom: PROV[pv].nom, web: PROV[pv].web(dt)}); continue; }
        let b = null; for (const f of pv === "ES-CT-L" ? ["ES-CT-L", "ES-CT"] : [pv]) { const j = await fitxer(dt, f); b = j && j.bulletins.find(x => (x.regions || []).some(r => r.regionID === id)); if (b) break; }
        if (b) regs.push(resumeix(b, id, pv, dt)); else regs.push({id, nom: nomRegio(id), prov: pv, font: PROV[pv].nom, credit: PROV[pv].credit, web: PROV[pv].web(dt), senseButlleti: true});
      }
      return {regs, enl};
    };
    let r = await porta(data);
    if (data !== isoAvui() && r.regs.length && r.regs.every(x => x.senseButlleti)) { data = isoAvui(); out.data = data; out.nota = "dema"; r = await porta(data); } // el de demà encara no ha sortit
    out.regs = r.regs; out.enllacos = r.enl;
    return out;
  }
  // ---------- AEMET: butlletí nivològic (dos passos; clau de l'usuari) ----------
  async function aemet(zona) {
    const k = aemetClau(); if (!k || zona == null) return null;
    const r = await fetchT(`https://opendata.aemet.es/opendata/api/prediccion/especifica/nivologica/${zona}?api_key=${encodeURIComponent(k)}`, 30000);
    if (!r.ok) throw new Error("AEMET " + r.status);
    const j = await r.json(); if (!j.datos) throw new Error("AEMET: " + (j.descripcion || j.estado));
    const r2 = await fetchT(j.datos, 30000); if (!r2.ok) throw new Error("AEMET " + r2.status);
    const text = new TextDecoder("iso-8859-15").decode(await r2.arrayBuffer()).trim();
    // nivell llegit del text oficial ("... LIMITADO (2) ..."): el més alt que s'esmenta
    const ns = [...text.matchAll(/\b(D[ÉE]BIL|LIMITADO|NOTABLE|FUERTE|MUY FUERTE)\s*\(([1-5])\)/gi)].map(m => +m[2]);
    const em = text.match(/(?:emitid[oa]|elaborad[oa])[^\n]*?(\d{1,2})[\/.-](\d{1,2})[\/.-](\d{4})[^\n]*?(\d{1,2})[:.](\d{2})/i);
    return {zona, nom: zona === 0 ? "Pirineo catalán" : "Pirineo navarro y aragonés", text, max: ns.length ? Math.max(...ns) : null, pub: em ? `${em[3]}-${pad2(em[2])}-${pad2(em[1])}T${pad2(em[4])}:${em[5]}:00` : null, ts: Date.now(), web: AEMET_WEB};
  }

  // ---------- desat (sense cobertura) ----------
  const clau = id => "allaus_" + id;
  // dades desades, filtrades pel mode actual (si es passa a Professional, els butlletins només personals passen a ser enllaços)
  function filtra(bd) {
    if (!bd) return bd; const no = bd.regs.filter(r => !permes(r.prov)), enl = [...bd.enllacos];
    no.forEach(r => { if (!enl.some(x => x.prov === r.prov)) enl.push({prov: r.prov, nom: PROV[r.prov] ? PROV[r.prov].nom : r.prov, web: r.web}); });
    return {...bd, regs: bd.regs.filter(r => permes(r.prov)), enllacos: enl};
  }
  const dades = id => { const D = store.get(clau(id), null); return D && {...D, dies: D.dies.map(filtra), aemet: D.aemet}; };
  const regsRuta = id => store.get("allausReg_" + id, null);
  async function prepara(ruta, ans) { // regions de la ruta (sense xarxa: el fitxer de regions és a l'app)
    const firma = ans.map(a => a ? a.pts.length + ":" + Math.round(a.total) : "-").join("|"), v = regsRuta(ruta.id);
    if (v && v.firma === firma) return v;
    const dies = []; for (const an of ans) dies.push(an ? await regionsDe(an.pts) : []);
    const o = {firma, dies, ids: [...new Set(dies.flat())]}; store.set("allausReg_" + ruta.id, o); return o;
  }
  const temporada = iso => { const m = +(iso || isoAvui()).slice(5, 7); return m === 12 || m <= 5; };
  // es mostra si: l'usuari ho demana; o (automàtic) la ruta és en una zona amb butlletí i és temporada (des.–maig) o hi ha un butlletí vigent amb neu
  function visible(ruta) {
    const m = mode(); if (m === "off" || !ruta) return false; if (m === "on") return true;
    const rg = regsRuta(ruta.id); if (!rg || !rg.ids.length) return false;
    if (ruta.dies.some(d => temporada(d.data)) || temporada()) return true;
    const D = dades(ruta.id); return !!(D && D.dies.some(x => x && x.regs.some(r => r.max > 0 && !caducat(r))));
  }
  async function actualitza(ruta, ans) {
    if (!navigator.onLine) throw new Error(t("Sense cobertura"));
    const rg = await prepara(ruta, ans), dies = [];
    for (let d = 0; d < ruta.dies.length; d++) dies.push(ans[d] ? await perDia(rg.dies[d] || [], ruta.dies[d].data) : null);
    let ae = null, aeErr = null; const z = [...new Set(rg.ids.map(zonaAemet).filter(x => x != null))];
    if (z.length && aemetClau()) { ae = []; for (const zz of z) { try { const x = await aemet(zz); if (x) ae.push(x); } catch (e) { aeErr = String(e.message || e); } } }
    const D = {ts: Date.now(), us: metno.us(), dies, aemet: ae, aemetErr: aeErr};
    if (!store.set(clau(ruta.id), D)) { D.aemet = ae && ae.map(x => ({...x, text: x.text.slice(0, 4000)})); store.set(clau(ruta.id), D); }
    return D;
  }
  // refresc automàtic en obrir la ruta (com a molt cada 3 h) i càlcul de pendents
  const enCurs = new Set(); // per ruta: obrir una altra ruta mentre una es refresca no se salta la nova
  async function auto(ruta, ans) {
    if (!ruta || enCurs.has(ruta.id)) return false; enCurs.add(ruta.id); let canvi = false;
    try {
      await prepara(ruta, ans);
      if (visible(ruta) && navigator.onLine) {
        const D = dades(ruta.id);
        if (!D || Date.now() - D.ts > 3 * 3600e3 || D.us !== metno.us()) { await actualitza(ruta, ans); canvi = true; }
        if (await pendents(ruta, ans)) canvi = true;
      }
    } catch (e) {} finally { enCurs.delete(ruta.id); }
    return canvi;
  }
  // ---------- pendents > 30° (adaptador sobre dem.js) ----------
  async function pendentsTracat(pts, {pas = 50, radi = 0, llindar = 30, z = 13} = {}) {
    if (typeof dem.pendentsTracat === "function") return dem.pendentsTracat(pts, {pas, radi, llindar, z});
    const mostres = [], fi = pts[pts.length - 1][3];
    for (let d = 0; d <= fi; d += pas) {
      const p = motor.puntA(pts, d), v = await dem.vessant(p[0], p[1]); if (!v) continue;
      mostres.push({d, lat: p[0], lon: p[1], graus: Math.atan(v.pend / 100) / RAD, asp: v.aspecte});
    }
    const trams = []; let cur = null;
    for (const m of mostres) {
      if (m.graus >= llindar) { if (cur && m.d - cur.d1 <= pas * 1.5) { cur.d1 = m.d; if (m.graus > cur.max) Object.assign(cur, {max: m.graus, lat: m.lat, lon: m.lon, asp: m.asp}); } else { cur = {d0: m.d, d1: m.d, max: m.graus, lat: m.lat, lon: m.lon, asp: m.asp}; trams.push(cur); } }
    }
    return {max: mostres.reduce((x, m) => Math.max(x, m.graus), 0), mostres, trams};
  }
  const clauP = id => "allausPend_" + id;
  async function pendents(ruta, ans) {
    const firma = ans.map(a => a ? a.pts.length + ":" + Math.round(a.total) : "-").join("|"), v = store.get(clauP(ruta.id), null);
    if (v && v.firma === firma) return false;
    const dies = [];
    for (const an of ans) {
      if (!an) { dies.push(null); continue; }
      const r = await pendentsTracat(an.pts, {pas: 50, llindar: 30});
      for (const tr of r.trams) { if (tr.asp == null) { const vv = await dem.vessant(tr.lat, tr.lon); tr.asp = vv ? vv.aspecte : null; } tr.ele = motor.puntA(an.pts, (tr.d0 + tr.d1) / 2)[2]; }
      dies.push({max: r.max, trams: r.trams.map(x => ({d0: x.d0, d1: x.d1, max: Math.round(x.max), asp: x.asp == null ? null : Math.round(x.asp), ele: x.ele == null ? null : Math.round(x.ele)}))});
    }
    store.set(clauP(ruta.id), {firma, ts: Date.now(), dies}); return true;
  }
  // octant EAWS d'un aspecte en graus
  const octant = g => ASP[Math.round(((g % 360) + 360) % 360 / 45) % 8];
  const dinsCota = (e, lo, hi) => e == null || ((typeof lo !== "number" || e >= lo) && (typeof hi !== "number" || e <= hi));
  // avisos de creuament: trams > 30° en orientacions i cotes marcades pel butlletí
  function creuaments(ruta, d) {
    const P = store.get(clauP(ruta.id), null), D = dades(ruta.id), pd = P && P.dies[d], bd = D && D.dies[d]; if (!pd || !bd) return [];
    const out = [];
    for (const r of bd.regs.filter(x => !x.senseButlleti)) {
      const zones = r.pr.filter(p => p.tipus !== "favourable_situation" && p.tipus !== "no_distinct_avalanche_problem").map(p => ({...p, etiqueta: t(PROB[p.tipus] || p.tipus)}));
      if (!zones.length) r.niv.filter(n => n.v >= 2).forEach(n => zones.push({asp: n.asp || ASP, lo: n.lo, hi: n.hi, per: n.per, etiqueta: t("nivell {0}", n.v)}));
      for (const z of zones) {
        const asp = z.asp && z.asp.length ? z.asp : ASP;
        const tr = pd.trams.filter(x => x.asp != null && asp.includes(octant(x.asp)) && dinsCota(x.ele, z.lo, z.hi));
        if (!tr.length) continue;
        const km = [...new Set(tr.map(x => { const a = fmtNum(x.d0 / 1000, 1), b = fmtNum(x.d1 / 1000, 1); return a === b ? a : a + "–" + b; }))].join(", ");
        const txt = t("{0} trams >30° en orientació {1} {2} (problema: {3}), km {4}", tr.length, txtAsp([...new Set(tr.map(x => octant(x.asp)))]), txtCota(z.lo, z.hi), z.etiqueta, km);
        if (!out.some(o => o.txt === txt)) out.push({txt, regio: r.nom, n: tr.length, trams: tr});
      }
    }
    return out;
  }
  // ---------- textos ----------
  const nomNiv = v => v == null ? t("sense valoració") : v === 0 ? nn(0) : v + " · " + nn(v);
  const txtCota = (lo, hi) => { const f = x => typeof x === "number" ? x + " m" : t("límit del bosc"); return lo != null && hi != null ? t("entre {0} i {1}", f(lo), f(hi)) : lo != null ? t("per sobre de {0}", f(lo)) : hi != null ? t("per sota de {0}", f(hi)) : t("a totes les cotes"); };
  function txtAsp(a) {
    if (!a || !a.length || a.length >= 8) return t("totes les orientacions");
    const on = ASP.map(x => a.includes(x)), C = (CARDS[LANG] || CARDS.es), runs = [];
    let st = on.findIndex((x, i) => x && !on[(i + 7) % 8]); if (st < 0) st = 0;
    for (let k = 0; k < 8; k++) { const i = (st + k) % 8; if (!on[i]) continue; if (runs.length && runs[runs.length - 1].fi === (i + 7) % 8) runs[runs.length - 1].fi = i; else runs.push({ini: i, fi: i}); }
    return runs.map(r => r.ini === r.fi ? C[r.ini] : C[r.ini] + "–" + C[r.fi]).join(", ");
  }
  const per = p => p === "earlier" ? t("matí") : p === "later" ? t("tarda") : "";
  const hora = iso => iso ? new Date(iso).toLocaleString(LOCALE[LANG], {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}) : "--";
  const edatH = iso => iso ? (Date.now() - new Date(iso)) / 3600e3 : null;
  const caducat = r => r.fins && Date.now() > new Date(r.fins).getTime();
  const vell = r => edatH(r.pub) > 24;
  const TEND = {increasing: "en augment", steady: "estable", decreasing: "en descens"};
  const badge = (v, sub) => { const c = v == null ? "#9ca3af" : COL[v], fg = v >= 4 ? "#fff" : "#111", bg = v === 5 ? "repeating-conic-gradient(#e00 0 25%,#000 0 50%) 50%/10px 10px" : c;
    return `<span style="display:inline-flex;align-items:center;justify-content:center;min-width:26px;height:26px;padding:0 4px;border-radius:6px;background:${bg};color:${fg};font-weight:800;border:1px solid rgba(0,0,0,.25);text-shadow:${v === 5 ? "0 0 2px #000" : "none"}">${v == null ? "–" : v}${sub === "minus" ? "−" : sub === "plus" ? "+" : ""}</span>`; };
  const AVIS = "Butlletí oficial resumit: no substitueix la lectura completa ni el criteri del guia";
  function estatChips(r) {
    const o = []; if (caducat(r)) o.push(`<span class="chip bad">${t("caducat")}</span>`); else if (vell(r)) o.push(`<span class="chip warn">${t("de fa més de 24 h")}</span>`);
    return o.join(" ");
  }
  const notaDia = bd => bd.nota === "lluny" ? t("La ruta és d'aquí a més d'un dia: es mostra el butlletí d'avui (situació actual, no la del dia de la ruta).") : bd.nota === "dema" ? t("El butlletí del dia de la ruta encara no ha sortit (sol sortir cap a les 17 h): es mostra el d'avui.") : bd.nota === "passat" ? t("Ruta ja passada: es mostra el butlletí d'avui.") : bd.nota === "sensedata" ? t("Ruta sense data: es mostra el butlletí d'avui.") : "";
  function regioHtml(r) {
    if (r.senseButlleti) return `<div class="wp"><b>${esc(r.nom)}</b> <span class="xs mut">${esc(r.id)}</span><p class="small mut" style="margin:4px 0">${t("Sense butlletí publicat per a aquesta data a l'agregador EAWS.")} <a href="${r.web}" target="_blank" rel="noopener">${esc(r.font)} ↗</a></p></div>`;
    const niv = r.niv.length > 1 ? r.niv.map(n => `<span class="fila nw" style="gap:6px;margin:2px 0">${badge(n.v, n.sub)} <span class="small">${nomNiv(n.v)} · ${txtCota(n.lo, n.hi)}${n.per !== "all_day" ? " · " + per(n.per) : ""}</span></span>`).join("") : "";
    return `<div class="wp"><div class="fila nw" style="gap:8px">${badge(r.max, r.niv.length === 1 ? r.niv[0].sub : null)}<span class="esp"><b>${esc(r.nom)}</b> <span class="xs mut">${esc(r.id)}</span><br><span class="small">${t("Perill d'allaus")}: <b>${nomNiv(r.max)}</b></span></span>${estatChips(r)}</div>
      ${niv ? `<div style="margin:6px 0 0 34px">${niv}</div>` : ""}
      ${r.pr.length ? `<div class="small" style="margin:6px 0 0 34px">${r.pr.map(p => `• <b>${t(PROB[p.tipus] || p.tipus)}</b>: ${txtAsp(p.asp)} · ${txtCota(p.lo, p.hi)}${p.per !== "all_day" ? " · " + per(p.per) : ""}${p.mida ? " · " + t("mida {0}", p.mida) : ""}`).join("<br>")}</div>` : ""}
      ${r.tend ? `<p class="small" style="margin:6px 0 0 34px"><b>${t("Tendència")}:</b> ${r.tend.tipus ? t(TEND[r.tend.tipus] || r.tend.tipus) : ""}${r.tend.txt ? (r.tend.tipus ? ". " : "") + esc(r.tend.txt) : ""}</p>` : ""}
      ${r.txt ? `<p class="small" style="margin:6px 0 0 34px"><i>${esc(r.txt)}</i>${r.lang && r.lang !== LANG ? ` <span class="xs mut">(${esc(r.lang)})</span>` : ""}</p>` : ""}
      <p class="xs mut" style="margin:6px 0 0 34px">${t("Emès {0} · vàlid fins {1}", hora(r.pub), hora(r.fins))} · ${esc(r.credit)} · <a href="${r.web}" target="_blank" rel="noopener">${t("Butlletí complet")} ↗</a></p></div>`;
  }
  // targeta per a la fitxa, Meteo i el briefing
  function card(ruta, d, {botons = true} = {}) {
    if (!ruta || !visible(ruta)) return "";
    const D = dades(ruta.id), bd = D && D.dies[d], rg = regsRuta(ruta.id), cr = creuaments(ruta, d), ids = rg && rg.dies[d] || [];
    let h = `<div class="card" id="allausCard"><h2>❄ ${t("Allaus")} ${botons ? `<span class="dreta"><button class="btn sm ghost" data-allaus="act">${t("Actualitzar")}</button></span>` : ""}</h2>
      <p class="xs warn" style="margin-top:0"><b>${t(AVIS)}.</b></p>`;
    if (!ids.length) h += `<p class="small mut">${t("La ruta no passa per cap zona amb butlletí d'allaus EAWS conegut per Fita. Consulta el servei de predicció de la zona.")} <a href="https://www.avalanches.org/" target="_blank" rel="noopener">avalanches.org ↗</a></p>`;
    else if (!bd) h += `<p class="small mut">${t("Zones: {0}. Prem «Actualitzar» amb cobertura per baixar el butlletí; queda desat per consultar-lo sense cobertura.", ids.map(x => esc(nomRegio(x))).join(", "))}</p>`;
    else {
      h += `<p class="xs mut" style="margin:0 0 6px">${t("Butlletí del {0} · baixat {1}", dataLlarga(bd.data), edatTxt(D))}${notaDia(bd) ? ` · <b class="warn">${notaDia(bd)}</b>` : ""}</p>`;
      h += bd.regs.map(regioHtml).join("");
      if (bd.enllacos.length) h += `<p class="small" style="margin:8px 0 0">${metno.personal() ? "" : t("En mode Professional, aquests butlletins només s'obren al web oficial:")} ${bd.enllacos.map(x => `<a class="btn sm ghost" href="${x.web}" target="_blank" rel="noopener">${esc(x.nom)} ↗</a>`).join(" ")}</p>`;
    }
    if (D && D.aemet && D.aemet.length) h += D.aemet.map(a => `<div class="wp"><div class="fila nw" style="gap:8px">${a.max ? badge(a.max) : ""}<b class="esp">AEMET · ${esc(a.nom)}</b></div><details><summary class="small" style="color:var(--blue);font-weight:700">${t("Text del butlletí nivològic")}</summary><p class="small" style="white-space:pre-wrap">${esc(a.text)}</p></details><p class="xs mut" style="margin:4px 0 0">${a.max ? t("Nivell màxim esmentat al text: {0}.", a.max) + " " : ""}${a.pub ? t("Emès {0}", hora(a.pub)) + " · " : ""}${t("baixat {0}", edatTxt({ts: a.ts}))} · ${t("Font: AEMET")} · <a href="${a.web}" target="_blank" rel="noopener">${t("Butlletí complet")} ↗</a></p></div>`).join("");
    else if (ids.some(x => zonaAemet(x) != null)) h += `<p class="small" style="margin:8px 0 0">${aemetClau() ? (D && D.aemetErr ? `<span class="warn">${esc(D.aemetErr)}</span> · ` : "") : t("Amb la teva clau d'AEMET OpenData (Ajustos) també veuràs aquí el butlletí nivològic d'AEMET.") + " "}<a href="${AEMET_WEB}" target="_blank" rel="noopener">AEMET ↗</a></p>`;
    if (cr.length) h += `<div class="alerta warn" style="margin-top:10px">${typeof svgI === "function" ? svgI("alerta") : ""}<span><b>${t("Pendents de més de 30° a les zones marcades pel butlletí")}</b>${cr.map(c => `<div>${esc(c.txt)}</div>`).join("")}<div class="xs">${t("Estimació de Fita amb el model del terreny (~30 m): no forma part del butlletí. Comprova-ho al mapa de pendents i al terreny.")}</div></span></div>`;
    else if (bd && store.get(clauP(ruta.id), null)) h += `<p class="xs mut" style="margin:8px 0 0">${t("Fita no ha trobat trams de més de 30° a les orientacions i cotes del butlletí (estimació amb el model del terreny, ~30 m).")}</p>`;
    return h + `</div>`;
  }
  // línia compacta per a «Ara»
  function liniaAra(ruta, d) {
    if (!ruta || !visible(ruta)) return "";
    const D = dades(ruta.id), bd = D && D.dies[d];
    const ae = D && D.aemet && D.aemet.find(a => a.max), enl = bd && bd.enllacos.length ? bd.enllacos.map(x => `<a href="${x.web}" target="_blank" rel="noopener">${esc(x.nom)} ↗</a>`).join(" ") : "";
    if ((!bd || !bd.regs.some(r => !r.senseButlleti)) && ae) return `<div class="card" style="padding:8px 10px;margin-bottom:10px;border-left:6px solid ${COL[ae.max]}"><div class="fila nw" style="gap:8px">${badge(ae.max)}<span class="small esp"><b>${t("Allaus")}: AEMET · ${esc(ae.nom)}</b><br><span class="xs mut">${t("Nivell màxim esmentat al text: {0}.", ae.max)} ${t("Font: AEMET")} · ${t("baixat {0}", edatTxt({ts: ae.ts}))}</span> ${enl}</span></div></div>`;
    if (!bd || !bd.regs.some(r => !r.senseButlleti)) return `<div class="alerta info" style="padding:8px 10px"><span class="small">❄ ${enl ? t("Allaus: butlletí al web oficial") + " " + enl : t("Allaus: sense butlletí desat.") + ` <button class="btn sm ghost" data-ves="fitxa">${t("Veure")}</button>`}</span></div>`;
    const rs = bd.regs.filter(r => !r.senseButlleti), r = rs.reduce((a, b) => (b.max ?? -1) > (a.max ?? -1) ? b : a), cr = creuaments(ruta, d), pr = [...new Set(rs.flatMap(x => x.pr.map(p => t(PROB[p.tipus] || p.tipus))))].slice(0, 2);
    const sub = r.niv.length === 1 ? r.niv[0].sub : null;
    return `<div class="card" style="padding:8px 10px;margin-bottom:10px;border-left:6px solid ${r.max == null ? "#9ca3af" : r.max === 5 ? "#000" : COL[r.max]}"><div class="fila nw" style="gap:8px">${badge(r.max, sub)}<span class="small esp"><b>${t("Allaus")} ${nomNiv(r.max)}</b>${pr.length ? " · " + pr.join(", ") : ""}${cr.length ? ` · <b class="warn">${cr.length === 1 ? t("1 avís de pendent") : t("{0} avisos de pendent", cr.length)}</b>` : ""}<br><span class="xs mut">${esc(r.font)} · ${t("emès {0}", hora(r.pub))}</span></span>${estatChips(r)}</div></div>`;
  }
  // text pla per al briefing, l'assistent i el PDF
  function text(ruta, d) {
    if (!ruta || !visible(ruta)) return "";
    const D = dades(ruta.id), bd = D && D.dies[d]; if (!bd) return t("Allaus: sense butlletí desat.");
    const o = bd.regs.filter(r => !r.senseButlleti).map(r => `${r.nom}: ${r.max === 0 ? nomNiv(0) : t("perill") + " " + nomNiv(r.max)}${r.niv.length > 1 ? " (" + r.niv.map(n => n.v + " " + txtCota(n.lo, n.hi)).join("; ") + ")" : ""}${r.pr.length ? ". " + t("Problemes") + ": " + r.pr.map(p => `${t(PROB[p.tipus] || p.tipus)} (${txtAsp(p.asp)}, ${txtCota(p.lo, p.hi)})`).join("; ") : ""}${r.tend && r.tend.tipus ? ". " + t("Tendència") + ": " + t(TEND[r.tend.tipus] || r.tend.tipus) : ""}. ${r.font}, ${t("emès {0}", hora(r.pub))}${caducat(r) ? " · " + t("caducat") : vell(r) ? " · " + t("de fa més de 24 h") : ""}.`);
    (D.aemet || []).forEach(a => o.push(`AEMET ${a.nom}: ${a.max ? t("nivell màxim esmentat {0}", a.max) : t("vegeu el text")}.`));
    if (!o.length) o.push(t("Butlletins de la zona només al web oficial: {0}.", bd.enllacos.map(x => x.nom).join(", ") || "avalanches.org"));
    creuaments(ruta, d).forEach(c => o.push("⚠ " + c.txt + " (" + t("estimació de Fita") + ")"));
    return o.join("\n") + "\n" + t(AVIS) + ".";
  }
  // HTML per a la fitxa del guia en PDF
  function pdf(ruta, d) {
    const tx = text(ruta, d); if (!tx) return "";
    const D = dades(ruta.id), bd = D && D.dies[d], fonts = bd ? [...new Set(bd.regs.filter(r => !r.senseButlleti).map(r => `${r.credit} (${r.web})`))] : [];
    return `<h2>${t("Allaus")}</h2><p>${esc(tx).replace(/\n/g, "<br>")}</p>${fonts.length ? `<p class="xs mut">${fonts.map(esc).join(" · ")}</p>` : ""}`;
  }
  const edatTxt = d => meteo.edatTxt(d);
  // enllaça els botons de la targeta
  function lliga(el, ruta, ans, repinta) {
    $$("[data-allaus=act]", el).forEach(b => b.onclick = async () => {
      b.disabled = true; avis(t("Baixant el butlletí d'allaus…"));
      try { await actualitza(ruta, ans); await pendents(ruta, ans); avis(t("Butlletí d'allaus actualitzat")); } catch (e) { avis(t("No s'ha pogut actualitzar") + (e && e.message ? ": " + e.message : ""), "bad"); }
      repinta();
    });
  }
  return {regions, regionsDe, prepara, visible, actualitza, auto, dades, card, liniaAra, text, pdf, lliga, creuaments, pendentsTracat, pendents, mode, aemetClau, txtAsp, txtCota, PROV, COL};
})();
