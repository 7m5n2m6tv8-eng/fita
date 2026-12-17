// Fita · sincronització de rutes entre els mòbils d'un equip (servidor propi: worker/, Cloudflare Worker + R2 a la UE).
// Xifratge d'extrem a extrem: l'equip té un codi aleatori de 26 caràcters (130 bits) que només coneixen els mòbils de l'equip.
// Del codi se'n deriva (HKDF-SHA256) l'identificador que veu el servidor i la clau AES-GCM-256 que xifra cada ruta i el seu nom.
// El servidor només desa blobs xifrats: sense el codi ningú (tampoc qui gestiona el servidor) pot llegir les rutes.
// Mentre FITA_CONFIG.sync sigui buit, la secció d'Ajustos explica que no està activa i l'app funciona com sempre (rutes només al mòbil).
// Cada ruta es puja tal com la desa db.js (el mateix JSON que «Còpia completa»), comprimida i xifrada; sense les dades comercials si no es marca.
// Sincronitzar: es puja el que ha canviat al mòbil, es baixa el que ha canviat al núvol; si ha canviat als dos llocs, es pregunta.
"use strict";
const sync = (() => {
  const ALF = "0123456789ABCDEFGHJKMNPQRSTVWXYZ";
  const url = () => String((typeof FITA_CONFIG !== "undefined" && FITA_CONFIG.sync) || "").replace(/\/+$/, "");
  const st = () => ({codi: null, darrera: 0, coneguts: {}, auto: true, com: false, totes: true, ...store.get("sync", {})});
  const posa = canvi => store.set("sync", {...st(), ...canvi});
  let remotes = null, ocupat = false, estat = "";
  const normalitza = c => { const s = String(c || "").toUpperCase().replace(/[\s-]/g, "").replace(/O/g, "0").replace(/[IL]/g, "1"); return s.length === 26 && [...s].every(x => ALF.includes(x)) ? s : null; };
  const agrupa = c => c.match(/.{1,4}/g).join("-");
  function nouCodi() { const b = crypto.getRandomValues(new Uint8Array(26)); return [...b].map(x => ALF[x & 31]).join(""); } // 256 és múltiple de 32: sense biaix
  // ---------- xifratge (WebCrypto) ----------
  const enc = s => new TextEncoder().encode(s), b64 = u => btoa(String.fromCharCode(...u)), deB64 = s => Uint8Array.from(atob(s), c => c.charCodeAt(0));
  const cauClaus = new Map();
  async function claus(codi) {
    if (cauClaus.has(codi)) return cauClaus.get(codi);
    const base = await crypto.subtle.importKey("raw", enc(codi), "HKDF", false, ["deriveBits", "deriveKey"]), sal = enc("fita-sync-v1");
    const bits = await crypto.subtle.deriveBits({name: "HKDF", hash: "SHA-256", salt: sal, info: enc("identificador")}, base, 256);
    const clau = await crypto.subtle.deriveKey({name: "HKDF", hash: "SHA-256", salt: sal, info: enc("xifratge")}, base, {name: "AES-GCM", length: 256}, false, ["encrypt", "decrypt"]);
    const k = {id: [...new Uint8Array(bits)].map(x => x.toString(16).padStart(2, "0")).join(""), clau}; cauClaus.set(codi, k); return k;
  }
  const flux = async (bytes, T) => new Uint8Array(await new Response(new Blob([bytes]).stream().pipeThrough(new T("gzip"))).arrayBuffer());
  // format: 1 byte de versió (1 = sense comprimir, 2 = gzip) + 12 bytes d'IV + text xifrat amb l'etiqueta GCM. aad lliga el blob a la ruta
  async function xifra(clau, bytes, aad) {
    let v = 1; if (typeof CompressionStream !== "undefined") { bytes = await flux(bytes, CompressionStream); v = 2; }
    const iv = crypto.getRandomValues(new Uint8Array(12)), ct = new Uint8Array(await crypto.subtle.encrypt({name: "AES-GCM", iv, additionalData: enc(aad)}, clau, bytes));
    const out = new Uint8Array(13 + ct.length); out[0] = v; out.set(iv, 1); out.set(ct, 13); return out;
  }
  async function desxifra(clau, blob, aad) {
    const b = new Uint8Array(blob); if (b.length < 29 || (b[0] !== 1 && b[0] !== 2)) throw new Error(t("No és una còpia de Fita"));
    let pt; try { pt = new Uint8Array(await crypto.subtle.decrypt({name: "AES-GCM", iv: b.slice(1, 13), additionalData: enc(aad)}, clau, b.slice(13))); }
    catch (e) { throw new Error(t("No s'ha pogut desxifrar la ruta (codi d'equip diferent?)")); }
    return b[0] === 2 ? flux(pt, DecompressionStream) : pt;
  }
  const xifraNom = async (clau, id, nom) => b64(await xifra(clau, enc(String(nom || "").slice(0, 100)), "nom:" + id));
  const desxifraNom = async (clau, id, x) => { try { return x ? new TextDecoder().decode(await desxifra(clau, deB64(x), "nom:" + id)) : ""; } catch (e) { return ""; } };
  // ---------- servidor ----------
  const ERRORS = {codi: () => t("El codi d'equip no és vàlid"), equip: () => t("Aquest equip no existeix (o s'ha esborrat)"), massa: () => t("Massa peticions: espera un minut"),
    mida: () => t("La ruta és massa gran per sincronitzar-la"), rutes: () => t("L'equip ja té el màxim de rutes"), total: () => t("L'equip ja no té més espai"), origen: () => t("Aquest servidor no accepta aquesta app (revisa ORIGENS)")};
  async function api(metode, cami, {cos, codi = st().codi, cap = {}} = {}) {
    if (!crypto.subtle) throw new Error(t("Aquest navegador no pot xifrar les rutes"));
    const {id} = await claus(codi); let r;
    try { r = await fetchT(url() + cami, 30000, {method: metode, headers: {Authorization: "Bearer " + id, ...(cos ? {"Content-Type": "application/octet-stream"} : {}), ...cap}, body: cos, cache: "no-store"}); }
    catch (e) { throw new Error(navigator.onLine === false ? t("Sense connexió") : t("No s'ha pogut connectar amb el servidor de l'equip")); }
    if (!r.ok) { let e = {}; try { e = await r.json(); } catch (x) {} throw Object.assign(new Error((ERRORS[e.error] || (() => e.missatge || t("Error del servidor ({0})", r.status)))()), {codi: e.error, estat: r.status}); }
    return r;
  }
  // ---------- operacions ----------
  async function crea() { const codi = nouCodi(); await api("POST", "/v1/equips", {codi}); posa({codi, darrera: 0, coneguts: {}}); remotes = []; return codi; }
  async function uneix(c) { const codi = normalitza(c); if (!codi) throw new Error(t("El codi d'equip no és vàlid")); await api("GET", "/v1/equip", {codi}); posa({codi, darrera: 0, coneguts: {}, totes: false}); remotes = null; await llista(); return codi; }
  async function llista() {
    const {clau} = await claus(st().codi), rs = (await (await api("GET", "/v1/equip")).json()).rutes || [];
    remotes = await Promise.all(rs.map(async x => ({...x, nom: await desxifraNom(clau, x.id, x.nomX)}))); return remotes;
  }
  async function puja(id) {
    const r = await db.una(id); if (!r) return;
    const c = JSON.parse(JSON.stringify(r)); if (!st().com) delete c.com; // preus, empresa i telèfon: només si es marca
    const {clau} = await claus(st().codi), blob = await xifra(clau, enc(JSON.stringify(c)), "ruta:" + id);
    const x = await (await api("PUT", "/v1/rutes/" + encodeURIComponent(id), {cos: blob, cap: {"X-Fita-Nom": await xifraNom(clau, id, r.nom), "X-Fita-Mod": String(r.mod || 0)}})).json();
    const s = st(); s.coneguts[id] = {l: r.mod || 0, r: x.pujat}; posa({coneguts: s.coneguts});
  }
  async function baixa(id) {
    const resp = await api("GET", "/v1/rutes/" + encodeURIComponent(id)), pujat = +resp.headers.get("X-Fita-Pujat") || Date.now(), {clau} = await claus(st().codi);
    let r; try { r = JSON.parse(new TextDecoder().decode(await desxifra(clau, await resp.arrayBuffer(), "ruta:" + id))); } catch (e) { throw new Error(e.message || t("No és una còpia de Fita")); }
    if (!r || !Array.isArray(r.dies) || r.id !== id) throw new Error(t("No és una còpia de Fita"));
    const local = await db.una(id);
    if (!local && !subs.potCrear((await db.totes()).length)) { subs.bloqueja("rutesIlimitades"); return false; }
    if (local && local.com && !r.com) r.com = local.com; // les teves dades comercials no es perden
    r.creat = r.creat || Date.now(); await db.desa(r);
    const s = st(); s.coneguts[id] = {l: r.mod, r: pujat}; posa({coneguts: s.coneguts});
    return true;
  }
  async function esborra(id) { await api("DELETE", "/v1/rutes/" + encodeURIComponent(id)); const s = st(); delete s.coneguts[id]; posa({coneguts: s.coneguts}); if (remotes) remotes = remotes.filter(x => x.id !== id); }
  // estat de cada ruta: «igual», «pujar» (canvis al mòbil), «baixar» (canvis al núvol), «conflicte», «nomesNuvol», «nomesMobil»
  function estatRuta(local, remot, con) {
    if (local && !remot) return con ? "esborradaNuvol" : "nomesMobil";
    if (!local && remot) return "nomesNuvol";
    const canviL = !con || (local.mod || 0) !== con.l, canviR = !con || remot.pujat !== con.r;
    if (!con) return remot.mod && remot.mod === local.mod ? "igual" : "conflicte"; // la mateixa ruta als dos llocs sense haver-la sincronitzat mai
    return canviL && canviR ? "conflicte" : canviL ? "pujar" : canviR ? "baixar" : "igual";
  }
  // sincronització completa. auto = sense preguntar (en obrir l'app): els conflictes i la ruta oberta en ruta es deixen per a més tard
  async function sincronitza(auto = false) {
    if (ocupat || !url() || !st().codi) return null; ocupat = true; const res = {pujades: 0, baixades: 0, pendents: 0, errors: []};
    try {
      await llista();
      const locals = await db.totes(), s = st(), perId = new Map(remotes.map(x => [x.id, x])), ids = new Set([...locals.map(x => x.id), ...perId.keys()]);
      const oberta = typeof R !== "undefined" && R ? R.id : null;
      for (const id of ids) {
        const local = locals.find(x => x.id === id), remot = perId.get(id), e = estatRuta(local, remot, s.coneguts[id]);
        try {
          if (e === "igual" && !s.coneguts[id]) { const c = st(); c.coneguts[id] = {l: local.mod || 0, r: remot.pujat}; posa({coneguts: c.coneguts}); }
          else if (e === "pujar" || (e === "nomesMobil" && s.totes)) { await puja(id); res.pujades++; }
          else if (e === "baixar" || e === "nomesNuvol") {
            if (auto && id === oberta && seguiment.actiu()) { res.pendents++; continue; }
            if (await baixa(id)) res.baixades++; else res.pendents++;
          } else if (e === "conflicte") {
            if (auto) { res.pendents++; continue; }
            if (confirm(t("La ruta «{0}» ha canviat en aquest mòbil i al núvol. Acceptar: et quedes la del núvol. Cancel·lar: puges la teva.", local.nom))) { if (await baixa(id)) res.baixades++; }
            else { await puja(id); res.pujades++; }
          } else if (e === "esborradaNuvol") { const c = st(); delete c.coneguts[id]; posa({coneguts: c.coneguts}); } // algú l'ha treta de l'equip: al mòbil es queda
        } catch (er) { res.errors.push(er.message); if (er.codi === "equip" || er.codi === "massa") break; }
      }
      posa({darrera: Date.now()}); await llista().catch(() => {});
      if (res.baixades) await refrescaApp();
    } finally { ocupat = false; }
    return res;
  }
  async function refrescaApp() {
    try {
      if (typeof carregaLlista === "function") await carregaLlista();
      if (typeof R !== "undefined" && R && typeof obre === "function") await obre(R.id); else if (typeof pintaLlista === "function") pintaLlista();
    } catch (e) {}
  }
  // ---------- interfície (Ajustos) ----------
  const quan = ms => ms ? new Date(ms).toLocaleString(LOCALE[LANG], {day: "numeric", month: "short", hour: "2-digit", minute: "2-digit"}) : t("mai");
  const C$ = id => document.getElementById(id);
  async function pinta() {
    const el = C$("syncCos"); if (!el) return;
    const cap = `<h2>🔄 <span>${t("Sincronitzar entre mòbils")}</span></h2>`;
    if (!url()) { el.innerHTML = cap + `<p class="small" style="margin-top:0">${t("Tenir les mateixes rutes a tots els mòbils de l'equip, amb un codi d'equip.")}</p><p class="small mut">${t("Encara no està activa: falta publicar el servidor de l'equip. Mentrestant, les rutes es desen només en aquest mòbil i es poden enviar amb «Enviar».")}</p>`; return; }
    if (typeof subs !== "undefined" && !subs.te("sincronitzar")) { el.innerHTML = cap + `<p class="small" style="margin-top:0">${t("Tenir les mateixes rutes a tots els mòbils de l'equip, amb un codi d'equip.")}</p><p class="small mut">🔒 ${t("És una funció de Guia Pro.")}</p><button class="btn sm" id="syPlans">${t("Veure els plans")}</button>`; C$("syPlans").onclick = () => subs.bloqueja("sincronitzar"); return; }
    const s = st();
    if (!s.codi) {
      el.innerHTML = cap + `<p class="small" style="margin-top:0">${t("Tenir les mateixes rutes a tots els mòbils de l'equip. Un mòbil crea l'equip i els altres s'hi uneixen amb el codi o el QR. Sense comptes ni correus.")}</p>
        <p class="xs mut">🔒 ${t("Les rutes es xifren al mòbil abans de sortir (AES-256) amb una clau que surt del codi d'equip: el servidor, a la UE, només guarda dades xifrades que no pot llegir.")}</p>
        <p class="xs warn">${t("No hi escriguis dades de salut dels clients (al·lèrgies, lesions, medicació) si no és imprescindible, encara que vagin xifrades.")}</p>
        <button class="btn ac" id="syCrea">${t("Crear un equip")}</button>
        <label class="camp" style="margin-top:10px"><span>${t("Codi d'un equip que ja existeix")}</span><input id="syCodi" autocomplete="off" autocapitalize="characters" spellcheck="false" placeholder="XXXX-XXXX-XXXX-XXXX-XXXX-XXXX-XX"></label>
        <button class="btn" id="syUneix">${t("Unir-me a l'equip")}</button><p class="xs mut" id="syEstat">${esc(estat)}</p>`;
      C$("syCrea").onclick = () => fes(C$("syCrea"), async () => { await crea(); await sincronitza(); return t("Equip creat: comparteix el codi amb els altres guies"); });
      C$("syUneix").onclick = () => fes(C$("syUneix"), async () => { await uneix(C$("syCodi").value); const r = await sincronitza(); return t("T'has unit a l'equip") + resum(r); });
      return;
    }
    const locals = await db.totes().catch(() => []), perId = new Map((remotes || []).map(x => [x.id, x]));
    const ETQ = {igual: ["ok", t("Al dia")], pujar: ["warn", t("Canvis per pujar")], baixar: ["warn", t("Canvis per baixar")], conflicte: ["bad", t("Canvis als dos llocs")], nomesNuvol: ["ac", t("Només al núvol")], nomesMobil: ["", t("Només al mòbil")], esborradaNuvol: ["", t("Treta de l'equip")]};
    const files = remotes ? [...new Set([...locals.map(x => x.id), ...perId.keys()])].map(id => { const l = locals.find(x => x.id === id), r = perId.get(id), e = estatRuta(l, r, s.coneguts[id]); return {id, nom: (l || r).nom, e, r}; }) : [];
    el.innerHTML = cap + `<p class="small" style="margin-top:0">${t("Equip")}: <b style="font-family:ui-monospace,monospace;letter-spacing:.04em">${esc(agrupa(s.codi).slice(0, 9))}-…</b> · ${t("Darrera sincronització: {0}", quan(s.darrera))}</p>
      <div class="fila" style="gap:6px"><button class="btn ac" id="sySinc">${t("Sincronitzar ara")}</button><button class="btn sm ghost" id="syComp">${t("Codi i QR per a un altre mòbil")}</button></div>
      <div id="syQr" style="margin-top:8px"></div>
      <p class="xs mut" id="syEstat" style="margin:6px 0">${esc(estat)}</p>
      ${remotes ? `<div class="small">${files.length ? files.map(f => `<div class="fila" style="justify-content:space-between;gap:6px;border-top:1px solid var(--line);padding:6px 0;flex-wrap:nowrap"><span style="min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap">${esc(f.nom || f.id)}<br><span class="chip ${ETQ[f.e][0]}">${ETQ[f.e][1]}</span>${f.r && f.r.mida ? ` <span class="xs mut">${fmtNum(f.r.mida / 1048576, 1)} MB</span>` : ""}</span>
        <span class="fila" style="gap:4px;flex-wrap:nowrap">${f.e !== "nomesNuvol" && f.e !== "igual" ? `<button class="btn sm" data-sypuja="${esc(f.id)}" title="${esc(t("Pujar"))}">⬆</button>` : ""}${f.r && f.e !== "igual" && f.e !== "pujar" ? `<button class="btn sm" data-sybaixa="${esc(f.id)}" title="${esc(t("Baixar"))}">⬇</button>` : ""}${f.r ? `<button class="btn sm ghost" data-syesborra="${esc(f.id)}" title="${esc(t("Treure de l'equip"))}">🗑</button>` : ""}</span></div>`).join("") : `<p class="mut">${t("Encara no hi ha cap ruta.")}</p>`}</div>` : ""}
      <label class="fila small" style="margin-top:8px"><input type="checkbox" id="syAuto" style="width:20px;height:20px" ${s.auto ? "checked" : ""}> <span>${t("Sincronitzar en obrir l'app (amb connexió)")}</span></label>
      <label class="fila small"><input type="checkbox" id="syTotes" style="width:20px;height:20px" ${s.totes ? "checked" : ""}> <span>${t("Pujar també les rutes noves d'aquest mòbil (si no, només amb ⬆)")}</span></label>
      <label class="fila small"><input type="checkbox" id="syCom" style="width:20px;height:20px" ${s.com ? "checked" : ""}> <span>${t("Incloure també els teus preus, empresa i telèfon")}</span></label>
      <p class="xs mut">🔒 ${t("Les rutes es xifren al mòbil abans de sortir (AES-256) amb una clau que surt del codi d'equip: el servidor, a la UE, només guarda dades xifrades que no pot llegir.")}</p>
        <p class="xs warn">${t("No hi escriguis dades de salut dels clients (al·lèrgies, lesions, medicació) si no és imprescindible, encara que vagin xifrades.")}</p>
      <details style="margin-top:6px"><summary class="small" style="color:var(--blue);font-weight:700">${t("Sortir de l'equip o esborrar-ne les dades")}</summary>
        <div class="fila" style="gap:6px;margin-top:8px"><button class="btn sm ghost" id="sySurt">${t("Sortir de l'equip en aquest mòbil")}</button><button class="btn sm ghost bad" id="syEsborraEq">🗑 ${t("Esborrar totes les dades de l'equip del servidor")}</button></div>
        <p class="xs mut">${t("Sortir no esborra res. Esborrar l'equip treu totes les seves rutes del núvol (no dels mòbils). Si el codi s'ha filtrat, esborra l'equip i crea'n un de nou.")}</p></details>`;
    C$("sySinc").onclick = () => fes(C$("sySinc"), async () => t("Sincronitzat") + resum(await sincronitza()));
    C$("syComp").onclick = () => { const q = C$("syQr"); if (q.innerHTML) { q.innerHTML = ""; return; } const link = ((typeof FITA_CONFIG !== "undefined" && FITA_CONFIG.web) || location.origin + location.pathname) + "#equip=" + s.codi;
      q.innerHTML = `<p class="small" style="margin:0 0 6px">${t("Escaneja el QR amb la càmera de l'altre mòbil, o escriu-hi el codi a «Codi d'un equip que ja existeix»:")}</p>
        <p style="font-family:ui-monospace,monospace;font-size:16px;font-weight:800;letter-spacing:.04em;margin:0 0 6px;word-break:break-all">${esc(agrupa(s.codi))}</p>
        <div style="background:#fff;padding:6px;border-radius:12px;max-width:260px">${enllac.qrSvg(link)}</div>
        <div class="fila" style="margin-top:6px"><button class="btn sm" id="syCopia">${t("Copiar el codi")}</button></div>
        <p class="xs warn">${t("Qui tingui aquest codi pot veure, canviar i esborrar les rutes de l'equip. Passa'l només als teus guies.")}</p>`;
      C$("syCopia").onclick = () => navigator.clipboard ? navigator.clipboard.writeText(agrupa(s.codi)).then(() => avis(t("Copiat"))).catch(() => avis(t("No s'ha pogut copiar"), "bad")) : avis(t("No s'ha pogut copiar"), "bad"); };
    C$("syAuto").onchange = e => posa({auto: e.target.checked});
    C$("syCom").onchange = e => posa({com: e.target.checked});
    C$("syTotes").onchange = e => posa({totes: e.target.checked});
    C$("sySurt").onclick = () => { if (!confirm(t("Sortir de l'equip en aquest mòbil? Les rutes es queden al mòbil i al núvol."))) return; posa({codi: null, coneguts: {}, darrera: 0}); remotes = null; estat = ""; pinta(); };
    C$("syEsborraEq").onclick = () => { if (!confirm(t("Esborrar totes les dades de l'equip del servidor (totes les rutes)? Els mòbils es queden les seves còpies. No es pot desfer."))) return;
      fes(C$("syEsborraEq"), async () => { await api("DELETE", "/v1/equip"); posa({codi: null, coneguts: {}, darrera: 0}); remotes = null; return t("Dades de l'equip esborrades del servidor"); }); };
    el.querySelectorAll("[data-sypuja]").forEach(b => b.onclick = () => fes(b, async () => { await puja(b.dataset.sypuja); await llista(); return t("Ruta pujada"); }));
    el.querySelectorAll("[data-sybaixa]").forEach(b => b.onclick = () => fes(b, async () => { const id = b.dataset.sybaixa, l = await db.una(id);
      if (l && !confirm(t("Substituir la ruta «{0}» d'aquest mòbil per la del núvol?", l.nom))) return ""; if (await baixa(id)) { await refrescaApp(); return t("Ruta baixada"); } return ""; }));
    el.querySelectorAll("[data-syesborra]").forEach(b => b.onclick = () => { const f = files.find(x => x.id === b.dataset.syesborra); if (!confirm(t("Treure «{0}» de l'equip? Es queda en aquest mòbil.", f ? f.nom : ""))) return; fes(b, async () => { await esborra(b.dataset.syesborra); return t("Ruta treta de l'equip"); }); });
    if (!remotes && navigator.onLine !== false && !ocupat) llista().then(pinta).catch(e => { estat = e.message; const x = C$("syEstat"); if (x) x.textContent = estat; });
  }
  const resum = r => r ? " · " + t("{0} pujades, {1} baixades", r.pujades, r.baixades) + (r.pendents ? " · " + t("{0} pendents", r.pendents) : "") + (r.errors.length ? " · " + r.errors[0] : "") : "";
  async function fes(bt, fn) {
    if (bt) bt.disabled = true; estat = t("Connectant…"); const x = C$("syEstat"); if (x) x.textContent = estat;
    try { const m = await fn(); estat = m || ""; if (m) avis(m); } catch (e) { estat = e.message; avis(e.message, "bad"); }
    if (bt) bt.disabled = false; pinta();
  }
  // enllaç d'un QR d'equip: …#equip=CODI
  function llegeixHash() {
    const m = /^#equip=([0-9A-Za-z-]+)$/.exec(location.hash); if (!m) return;
    history.replaceState(null, "", location.pathname + location.search);
    if (!url()) { avis(t("La sincronització encara no està activa en aquesta app"), "warn"); return; }
    const codi = normalitza(m[1]); if (!codi) { avis(t("El codi d'equip no és vàlid"), "bad"); return; }
    if (st().codi === codi) { avis(t("Ja ets en aquest equip")); return; }
    if (!confirm(t("Unir-te a l'equip {0}? Veuràs i podràs canviar les rutes de l'equip.", agrupa(codi).slice(0, 9) + "-…") + "\n" + t("Les rutes d'aquest mòbil no es pugen a l'equip fins que ho triïs (⬆ o la casella «Pujar també les rutes noves»).") + (st().codi ? "\n" + t("Sortiràs de l'equip actual.") : ""))) return;
    fes(null, async () => { await uneix(codi); const r = await sincronitza(); return t("T'has unit a l'equip") + resum(r); });
  }
  function inicia() {
    pinta(); llegeixHash(); window.addEventListener("hashchange", llegeixHash);
    const sel = C$("cfgLang"); if (sel) sel.addEventListener("change", () => setTimeout(pinta, 0));
    // en obrir l'app: sincronització automàtica sense preguntes, uns segons després perquè no endarrereixi l'arrencada
    const s = st(); if (url() && s.codi && s.auto && navigator.onLine !== false && (typeof subs === "undefined" || subs.te("sincronitzar")))
      setTimeout(() => sincronitza(true).then(r => { if (r && r.baixades) avis(t("Rutes de l'equip actualitzades") + resum(r)); pinta(); }).catch(() => {}), 6000);
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", inicia); else inicia();
  return {sincronitza, pinta, estatRuta, normalitza, actiu: () => !!(url() && st().codi)};
})();
