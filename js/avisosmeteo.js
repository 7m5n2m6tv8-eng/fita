// Fita · avisos meteorològics oficials de la zona de la ruta.
// - AEMET Meteoalerta (OpenData, CAP): només amb la clau de l'usuari (Ajustos). L'API respon en dos passos i les dades són
//   un .tar.gz de fitxers XML CAP: es descomprimeix amb DecompressionStream i el tar es llegeix aquí mateix, sense llibreries.
//   Es filtren els avisos amb polígon que toca la ruta. «Font: AEMET», sense donar a entendre cap aval.
// - Meteocat: només enllaç al web (la seva API és per a servidor i l'ús comercial no és clar). Sense clau d'AEMET, enllaç al web d'avisos.
"use strict";
const avisosMeteo = (() => {
  const clauA = () => (store.get("aemetClau", "") || "").trim();
  const clau = id => "avisos_" + id;
  const dades = id => store.get(clau(id), null);
  const COL = {amarillo: "#f5d000", naranja: "#ff8c00", rojo: "#e00000"};
  const NOM = {amarillo: "groc", naranja: "taronja", rojo: "vermell"};
  const webAemet = () => `https://www.aemet.es/${["ca", "en"].includes(LANG) ? LANG : "es"}/eltiempo/prediccion/avisos`;
  // Espanya peninsular aproximada (lon, lat), sense Portugal, Andorra ni el vessant francès dels Pirineus; i Balears i Canàries per caixa
  const PEN = [[-9.3, 43.2], [-8, 43.75], [-5, 43.55], [-1.78, 43.38], [-1.4, 43.05], [-.7, 42.8], [0, 42.7], [.62, 42.69], [.68, 42.8], [.72, 42.87], [.85, 42.83], [1, 42.7], [1.42, 42.6], [1.42, 42.43], [1.98, 42.45], [2.5, 42.35], [3.2, 42.43],
    [3.3, 41.9], [2.2, 41.3], [.9, 41], [0, 39.8], [.2, 38.7], [-.7, 37.6], [-2.1, 36.7], [-4.4, 36.7], [-5.6, 36], [-6.4, 36.8], [-7.4, 37.2], [-7.5, 37.6], [-7, 38.2], [-7.3, 38.5], [-7, 39],
    [-7.5, 39.6], [-6.9, 40.2], [-6.9, 41], [-6.2, 41.6], [-6.6, 41.95], [-8.2, 41.85], [-8.9, 41.9]];
  const dinsPol = (pol, x, y) => { let c = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [xi, yi] = pol[i], [xj, yj] = pol[j]; if ((yi > y) !== (yj > y) && x < (xj - xi) * (y - yi) / (yj - yi) + xi) c = !c; } return c; };
  const espanya = (lat, lon) => dinsPol(PEN, lon, lat) || lat > 38.6 && lat < 40.1 && lon > 1.1 && lon < 4.4 || lat > 27.5 && lat < 29.5 && lon > -18.3 && lon < -13.3;
  const catalunya = (lat, lon) => espanya(lat, lon) && lat > 40.5 && lat < 42.9 && lon > .15 && lon < 3.4;
  const tocaEspanya = ans => (ans || []).some(a => a && a.pts && a.pts.some((p, i) => i % 25 === 0 && espanya(p[0], p[1])));
  // ---------- tar.gz → fitxers ----------
  async function gunzip(buf) { return new Response(new Blob([buf]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer(); }
  function tar(buf) {
    const u = new Uint8Array(buf), dec = new TextDecoder(), out = []; let o = 0;
    const camp = (a, b) => dec.decode(u.subarray(o + a, o + b)).replace(/\0[\s\S]*$/, "").trim();
    while (o + 512 <= u.length) {
      const nom = camp(0, 100); if (!nom) break;
      const mida = parseInt(camp(124, 136) || "0", 8) || 0, tipus = String.fromCharCode(u[o + 156] || 48);
      o += 512; if (tipus === "0" || tipus === "\0") out.push({nom, data: u.slice(o, o + mida)});
      o += Math.ceil(mida / 512) * 512;
    }
    return out;
  }
  async function fitxersXml(buf) {
    let u = new Uint8Array(buf);
    if (u[0] === 0x1f && u[1] === 0x8b) { buf = await gunzip(buf); u = new Uint8Array(buf); }
    const cap = new TextDecoder().decode(u.subarray(0, 64)).trimStart();
    if (cap.startsWith("<")) return [new TextDecoder().decode(u)]; // un sol XML
    return tar(buf).filter(f => /\.xml$/i.test(f.nom)).map(f => new TextDecoder().decode(f.data));
  }
  // ---------- CAP ----------
  const tx = (el, n) => { const x = el.getElementsByTagNameNS("*", n)[0]; return x ? x.textContent.trim() : ""; };
  function llegeixCap(xml) {
    const doc = new DOMParser().parseFromString(xml, "application/xml"); if (doc.getElementsByTagName("parsererror").length) return [];
    const al = doc.documentElement; if (tx(al, "msgType") === "Cancel") return [];
    const infos = [...al.getElementsByTagNameNS("*", "info")], pref = LANG === "es" || LANG === "ca" ? "es" : "en";
    const inf = infos.find(i => tx(i, "language").startsWith(pref)) || infos.find(i => tx(i, "language").startsWith("es")) || infos[0]; if (!inf) return [];
    const par = {}; [...inf.getElementsByTagNameNS("*", "parameter")].forEach(p => { par[tx(p, "valueName")] = tx(p, "value"); });
    const nivell = (par["AEMET-Meteoalerta nivel"] || "").toLowerCase(); if (!COL[nivell]) return [];
    const fen = (par["AEMET-Meteoalerta fenomeno"] || "").split(";").pop() || tx(inf, "event");
    return [...inf.getElementsByTagNameNS("*", "area")].map(a => ({
      id: tx(al, "identifier"), sent: tx(al, "sent"), nivell, fenomen: fen, event: tx(inf, "event"), titol: tx(inf, "headline"), desc: tx(inf, "description"), instr: tx(inf, "instruction"),
      inici: tx(inf, "onset") || tx(inf, "effective"), fi: tx(inf, "expires"), zona: tx(a, "areaDesc"), prob: par["AEMET-Meteoalerta probabilidad"] || "",
      pol: [...a.getElementsByTagNameNS("*", "polygon")].map(p => p.textContent.trim().split(/\s+/).map(c => c.split(",").map(Number)))}));
  }
  const dins = (lat, lon, pol) => { let ins = false; for (let i = 0, j = pol.length - 1; i < pol.length; j = i++) { const [yi, xi] = pol[i], [yj, xj] = pol[j]; if ((yi > lat) !== (yj > lat) && lon < (xj - xi) * (lat - yi) / (yj - yi) + xi) ins = !ins; } return ins; };
  function toca(av, pts) { return av.pol.some(pol => pts.some(p => dins(p[0], p[1], pol))); }
  async function actualitza(ruta, ans) {
    const k = clauA(); if (!k) throw new Error(t("Cal la clau d'AEMET OpenData (Ajustos)"));
    if (!navigator.onLine) throw new Error(t("Sense cobertura"));
    if (ans && !tocaEspanya(ans)) return dades(ruta.id); // fora d'Espanya AEMET no hi té avisos: no es baixa res
    const r = await fetchT(`https://opendata.aemet.es/opendata/api/avisos_cap/ultimoelaborado/area/esp?api_key=${encodeURIComponent(k)}`, 30000);
    if (!r.ok) throw new Error("AEMET " + r.status);
    const j = await r.json(); if (!j.datos) throw new Error("AEMET: " + (j.descripcion || j.estado));
    const r2 = await fetchT(j.datos, 60000); if (!r2.ok) throw new Error("AEMET " + r2.status);
    const tots = (await fitxersXml(await r2.arrayBuffer())).flatMap(llegeixCap);
    const mostra = ans.filter(Boolean).flatMap(an => an.pts.filter((p, i) => i % 15 === 0 || i === an.pts.length - 1));
    const ara = Date.now(), llista = tots.filter(a => (!a.fi || new Date(a.fi) > ara) && toca(a, mostra)).map(({pol, ...a}) => a)
      .sort((a, b) => ["rojo", "naranja", "amarillo"].indexOf(a.nivell) - ["rojo", "naranja", "amarillo"].indexOf(b.nivell) || String(a.inici).localeCompare(String(b.inici)));
    const sent = tots.map(a => a.sent).filter(Boolean).sort().pop() || null;
    const D = {ts: Date.now(), sent, llista: llista.slice(0, 30), total: tots.length, font: "AEMET"};
    store.set(clau(ruta.id), D); return D;
  }
  const hora = iso => iso ? new Date(iso).toLocaleString(LOCALE[LANG], {weekday: "short", day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}) : "--";
  const solapa = (a, iso) => { if (!iso) return false; const d0 = new Date(iso + "T00:00").getTime(), d1 = d0 + 864e5; return (!a.inici || new Date(a.inici) < d1) && (!a.fi || new Date(a.fi) > d0); };
  function enllacos(lat, lon) {
    const o = espanya(lat, lon) ? [[t("Avisos AEMET"), webAemet()]] : [["Meteoalarm", "https://meteoalarm.org/"]];
    if (catalunya(lat, lon)) o.push([t("Avisos Meteocat"), "https://www.meteo.cat/"]);
    return o;
  }
  // targeta per a la fitxa i Meteo
  function card(ruta, ans, d, {botons = true} = {}) {
    const an = ans[d] || ans.find(Boolean); if (!an) return "";
    const p = an.pts[0], D = dades(ruta.id), ok = espanya(p[0], p[1]);
    let h = `<div class="card" id="avisosCard"><h2>⚠ ${t("Avisos meteorològics oficials")}${botons && ok && clauA() ? ` <span class="dreta"><button class="btn sm ghost" data-avisos="act">${t("Actualitzar")}</button></span>` : ""}</h2>`;
    if (ok && clauA() && D) {
      const vell = D.sent && (Date.now() - new Date(D.sent)) > 24 * 3600e3;
      h += `<p class="xs mut" style="margin-top:0">${t("Dades d'AEMET elaborades {0} · baixades {1}", hora(D.sent), meteo.edatTxt(D))}${vell ? ` <span class="chip warn">${t("de fa més de 24 h")}</span>` : ""}</p>`;
      const vig = D.llista.filter(a => !a.fi || new Date(a.fi) > Date.now());
      h += vig.length ? vig.map(a => `<div class="wp"><div class="fila nw" style="gap:8px"><span style="display:inline-block;width:14px;height:26px;border-radius:4px;background:${COL[a.nivell]}"></span><span class="esp"><b>${esc(a.fenomen)}</b> · ${t("nivell {0}", t(NOM[a.nivell]))}${solapa(a, ruta.dies[d] && ruta.dies[d].data) ? ` <span class="chip warn">${t("dia de la ruta")}</span>` : ""}<br><span class="small">${esc(a.zona)}</span><br><span class="xs mut">${t("de {0} a {1}", hora(a.inici), hora(a.fi))}</span></span></div>${a.desc ? `<p class="small" style="margin:4px 0 0 22px">${esc(a.desc)}</p>` : ""}</div>`).join("")
        : `<p class="small">${t("Cap avís vigent d'AEMET a les zones que travessa la ruta.")}</p>`;
      h += `<p class="xs mut" style="margin:6px 0 0">${t("Font: AEMET")}. ${t("Avisos copiats tal com els publica AEMET; el guia decideix al terreny.")}</p>`;
    } else if (ok && clauA()) h += `<p class="small mut">${t("Prem «Actualitzar» amb cobertura per baixar els avisos d'AEMET de la zona; queden desats amb la seva hora.")}</p>`;
    else if (ok) h += `<p class="small mut" style="margin-top:0">${t("Amb la teva clau d'AEMET OpenData (Ajustos) veuràs aquí els avisos que toquen la ruta, amb l'hora de les dades. Mentrestant, consulta'ls al web oficial:")}</p>`;
    else h += `<p class="small mut" style="margin-top:0">${t("Consulta els avisos oficials del país al web del servei meteorològic:")}</p>`;
    h += `<div class="enll" style="margin-top:6px">${enllacos(p[0], p[1]).map(([n, u]) => `<a href="${u}" target="_blank" rel="noopener">${esc(n)} ↗</a>`).join("")}</div></div>`;
    return h;
  }
  function text(ruta, d) {
    const D = dades(ruta.id); if (!D || !clauA()) return "";
    const v = D.llista.filter(a => solapa(a, ruta.dies[d] && ruta.dies[d].data));
    return v.length ? t("Avisos AEMET el dia de la ruta") + ": " + v.map(a => `${a.fenomen} (${t(NOM[a.nivell])}, ${a.zona})`).join("; ") + "." : "";
  }
  function lliga(el, ruta, ans, repinta) {
    $$("[data-avisos=act]", el).forEach(b => b.onclick = async () => {
      b.disabled = true; avis(t("Baixant els avisos d'AEMET…"));
      try { const D = await actualitza(ruta, ans); avis(t("Avisos actualitzats: {0} a la zona", D.llista.length)); } catch (e) { avis(t("No s'ha pogut actualitzar") + ": " + (e.message || e), "bad"); }
      repinta();
    });
  }
  return {actualitza, dades, card, text, lliga, tar, fitxersXml, llegeixCap};
})();
