// Fita · avisos remots: en obrir l'app es llegeix avisos.json (a la mateixa web, o FITA_CONFIG.avisos) i es mostren els vigents
// com una franja discreta a dalt que es pot tancar. Els tancats es recorden. Sense connexió o si el fitxer falla, no passa res.
// Format d'avisos.json: vegeu el README («Avisos remots»). Mai bloqueja l'arrencada: espera curta i tot dins de try.
"use strict";
const avisos = (() => {
  const ESPERA = 4000, NIVELLS = {info: "info", avis: "warn", "avís": "warn", aviso: "warn", warn: "warn", urgent: "bad"};
  let llista = [];
  const tancats = () => store.get("avisosTancats", []);
  // versió «3.10.2» → [3, 10, 2] i comparació numèrica
  const cmp = (a, b) => { const x = String(a).split(".").map(n => parseInt(n, 10) || 0), y = String(b).split(".").map(n => parseInt(n, 10) || 0); for (let i = 0; i < Math.max(x.length, y.length); i++) { const d = (x[i] || 0) - (y[i] || 0); if (d) return d; } return 0; };
  // «2026-12-24» = tot el dia (hora local); també admet data i hora ISO
  const moment = (s, fi) => { if (!s) return null; const m = /^(\d{4})-(\d\d)-(\d\d)$/.exec(s); if (m) return fi ? new Date(+m[1], m[2] - 1, +m[3], 23, 59, 59, 999).getTime() : new Date(+m[1], m[2] - 1, +m[3]).getTime(); const t0 = Date.parse(s); return isNaN(t0) ? null : t0; };
  function vigent(a, ara = Date.now(), versio = window.VERSIO_APP || "") {
    if (!a || typeof a !== "object" || !a.id || !a.text) return false;
    const txt = typeof a.text === "string" ? a.text : a.text.ca; if (!txt) return false;
    const des = moment(a.des || a.desde, false), fins = moment(a.fins || a.hasta, true);
    if (des != null && ara < des) return false; if (fins != null && ara > fins) return false;
    if (versio && a.versioMin && cmp(versio, a.versioMin) < 0) return false;
    if (versio && a.versioMax && cmp(versio, a.versioMax) > 0) return false;
    return !tancats().includes(String(a.id));
  }
  const text = a => typeof a.text === "string" ? a.text : a.text[LANG] || a.text.ca;
  const enllac = a => { try { const u = new URL(a.enllac || a.enlace || "", location.href); return /^https?:$/.test(u.protocol) && (a.enllac || a.enlace) ? u.href : ""; } catch (e) { return ""; } };
  function pinta() {
    let cos = document.getElementById("avisos");
    const vis = llista.filter(a => vigent(a));
    if (!vis.length) { if (cos) cos.remove(); return; }
    if (!cos) { cos = document.createElement("div"); cos.id = "avisos"; cos.setAttribute("role", "status"); cos.style.cssText = "margin:0 0 10px"; const main = document.querySelector("main"); if (!main) return; main.prepend(cos); }
    cos.innerHTML = vis.map(a => { const u = enllac(a), niv = NIVELLS[String(a.nivell || a.nivel || "info").toLowerCase()] || "info";
      return `<div class="alerta ${niv}" style="margin:0 0 6px;padding:8px 10px;font-size:13.5px;align-items:center">${niv === "info" ? "ℹ️" : niv === "warn" ? "⚠️" : "🚨"}<span class="esp" style="flex:1;min-width:0">${esc(text(a))}${u ? ` <a href="${esc(u)}" target="_blank" rel="noopener" style="color:inherit;font-weight:800">${t("Més informació")}</a>` : ""}</span><button class="btn sm ghost" data-avistanca="${esc(a.id)}" title="${esc(t("Tancar"))}" aria-label="${esc(t("Tancar"))}" style="min-height:44px;min-width:44px;padding:2px 8px">✕</button></div>`; }).join("");
    cos.querySelectorAll("[data-avistanca]").forEach(b => b.onclick = () => { const id = b.dataset.avistanca, tc = tancats().filter(x => llista.some(a => String(a.id) === x)); tc.push(id); store.set("avisosTancats", tc); pinta(); });
  }
  async function carrega() {
    try {
      const base = (typeof FITA_CONFIG !== "undefined" && FITA_CONFIG.avisos) || "avisos.json";
      const url = new URL(base, location.href); url.searchParams.set("t", Math.floor(Date.now() / 60000)); // sense memòria cau del navegador
      const r = await fetchT(url.href, ESPERA, {cache: "no-store"}); if (!r.ok) return;
      const d = await r.json(), a = Array.isArray(d) ? d : d && Array.isArray(d.avisos) ? d.avisos : [];
      llista = a.filter(x => x && typeof x === "object"); store.set("avisosDarrers", llista.slice(0, 20)); store.set("avisosLlegit", Date.now());
      pinta();
    } catch (e) {} // sense connexió o fitxer malmès: es queden els darrers llegits
  }
  function inicia() {
    llista = store.get("avisosDarrers", []); // els darrers llegits, per si ara no hi ha connexió
    setTimeout(() => { pinta(); carrega(); }, 300);
    window.addEventListener("online", carrega);
    document.addEventListener("visibilitychange", () => { if (document.visibilityState === "visible" && Date.now() - store.get("avisosLlegit", 0) > 6 * 3600e3) carrega(); });
    const sel = document.getElementById("cfgLang"); if (sel) sel.addEventListener("change", () => setTimeout(pinta, 0));
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inicia); else inicia();
  return {carrega, pinta, vigent, cmp};
})();
