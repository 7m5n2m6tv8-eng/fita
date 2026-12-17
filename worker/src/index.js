// Fita · sincronització de rutes entre mòbils (Cloudflare Worker + R2 a la UE).
//
// Xifratge d'extrem a extrem: el servidor no veu mai ni el codi d'equip ni el contingut de les rutes.
// - L'app genera el codi d'equip (26 caràcters base32, 130 bits) i en deriva amb HKDF-SHA256 dues coses:
//   · l'«identificador d'equip» (64 hex) que envia al servidor a «Authorization: Bearer <id>»;
//   · la clau AES-GCM-256 amb què xifra cada ruta (i el seu nom) abans de pujar-la.
// - El servidor desa blobs xifrats a R2 (bucket amb jurisdicció «eu») sota SHA-256(identificador): ni tan sols l'identificador
//   queda escrit al bucket. Sense el codi no es pot llegir cap ruta.
// - No hi ha comptes, ni correus, ni IP desades.
//
// Rutes (JSON; l'identificador d'equip va a «Authorization: Bearer <id>»):
//   GET    /v1/salut            → {ok: true}
//   POST   /v1/equips           → 201 {ok: true}          (registra un equip nou amb aquest identificador)
//   GET    /v1/equip            → {rutes: [{id, nomX, mod, pujat, mida}], total, max}
//   DELETE /v1/equip            → {ok: true, esborrades}  (esborra TOTES les dades de l'equip del servidor)
//   PUT    /v1/rutes/:id        → {id, pujat, mida}       (cos: blob xifrat, application/octet-stream; capçaleres X-Fita-Nom i X-Fita-Mod)
//   GET    /v1/rutes/:id        → el blob xifrat, amb X-Fita-Pujat, X-Fita-Nom i X-Fita-Mod
//   DELETE /v1/rutes/:id        → {ok: true}
//
// Configuració a wrangler.toml: binding R2 «RUTES» (jurisdicció eu) i [vars] ORIGENS, MAX_MIDA, MAX_RUTES, MAX_TOTAL, PETICIONS_MIN, EQUIPS_HORA.
// Freqüència: binding de Rate Limiting de Cloudflare (LIMITADOR, opcional) i un comptador en memòria de cada instància.

const ID_EQUIP = /^[0-9a-f]{64}$/;
const ID_RUTA = /^[A-Za-z0-9_-]{4,64}$/;
const NOM_X = /^[A-Za-z0-9+/=_-]{0,700}$/; // nom xifrat en base64 (les metadades d'R2 tenen un límit de 2 KB)

const num = (v, d) => { const n = Number(v); return Number.isFinite(n) && n > 0 ? n : d; };
function config(env) {
  return {
    origens: String(env.ORIGENS || "").split(",").map(s => s.trim().replace(/\/+$/, "")).filter(Boolean),
    maxMida: num(env.MAX_MIDA, 20 * 1024 * 1024),     // bytes per ruta (xifrada i comprimida)
    maxRutes: num(env.MAX_RUTES, 300),                 // rutes per equip
    maxTotal: num(env.MAX_TOTAL, 500 * 1024 * 1024),   // bytes per equip
    peticionsMin: num(env.PETICIONS_MIN, 120),         // peticions per minut i equip
    equipsHora: num(env.EQUIPS_HORA, 5)                // equips nous per hora i IP
  };
}
async function sha(s) {
  const d = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("fita-servidor:" + s));
  return [...new Uint8Array(d)].map(x => x.toString(16).padStart(2, "0")).join("");
}

// ---------- límit de freqüència ----------
const finestres = new Map(); // en memòria de la instància: aproximat, però no desa res
function dinsLimit(clau, max, ms) {
  const ara = Date.now(), f = finestres.get(clau);
  if (!f || ara - f.t > ms) { finestres.set(clau, {t: ara, n: 1}); if (finestres.size > 5000) for (const [k, v] of finestres) if (ara - v.t > ms) finestres.delete(k); return true; }
  return ++f.n <= max;
}
async function limita(env, clau, max, ms) {
  if (!dinsLimit(clau, max, ms)) return false;
  if (env.LIMITADOR && typeof env.LIMITADOR.limit === "function") { try { const r = await env.LIMITADOR.limit({key: clau}); if (!r.success) return false; } catch (e) {} }
  return true;
}

// ---------- respostes ----------
const EXPOSA = "X-Fita-Pujat, X-Fita-Nom, X-Fita-Mod";
function capCors(req, cfg) {
  const o = (req.headers.get("Origin") || "").replace(/\/+$/, "");
  if (!o || !cfg.origens.includes(o)) return {};
  return {"Access-Control-Allow-Origin": o, "Access-Control-Allow-Methods": "GET, PUT, POST, DELETE, OPTIONS", "Access-Control-Allow-Headers": "Authorization, Content-Type, X-Fita-Nom, X-Fita-Mod",
    "Access-Control-Expose-Headers": EXPOSA, "Access-Control-Max-Age": "86400", "Vary": "Origin"};
}
const json = (cors, cos, estat = 200) => new Response(JSON.stringify(cos), {status: estat, headers: {"Content-Type": "application/json; charset=utf-8", "Cache-Control": "no-store", ...cors}});
const error = (cors, estat, codi, msg) => json(cors, {error: codi, missatge: msg}, estat);

// ---------- emmagatzematge (R2) ----------
const clauEquip = h => `e/${h}/equip`;
const prefixRutes = h => `e/${h}/r/`;
async function llistaRutes(env, h) {
  const out = []; let cursor;
  do {
    const r = await env.RUTES.list({prefix: prefixRutes(h), cursor, include: ["customMetadata"]});
    for (const o of r.objects) { const m = o.customMetadata || {}; out.push({id: o.key.slice(prefixRutes(h).length), nomX: m.nomX || "", mod: Number(m.mod) || 0, pujat: Number(m.pujat) || 0, mida: o.size}); }
    cursor = r.truncated ? r.cursor : null;
  } while (cursor);
  return out;
}

async function gestiona(req, env) {
  const cfg = config(env), cors = capCors(req, cfg), url = new URL(req.url), cami = url.pathname.replace(/\/+$/, "") || "/";
  if (req.method === "OPTIONS") return new Response(null, {status: cors["Access-Control-Allow-Origin"] ? 204 : 403, headers: cors});
  if (req.headers.get("Origin") && !cors["Access-Control-Allow-Origin"]) return error({}, 403, "origen", "Origen no permès");
  if (!env.RUTES) return error(cors, 500, "config", "Falta el bucket R2 «RUTES» a wrangler.toml");
  if (cami === "/v1/salut" && req.method === "GET") return json(cors, {ok: true});

  const m = /^Bearer\s+([0-9a-f]{64})$/i.exec(req.headers.get("Authorization") || ""), id = m && m[1].toLowerCase();
  if (!id || !ID_EQUIP.test(id)) return error(cors, 401, "codi", "Falta l'identificador d'equip o no és vàlid");
  const h = await sha(id), ip = req.headers.get("CF-Connecting-IP") || "local"; // la IP només es fa servir en memòria per al límit

  if (cami === "/v1/equips" && req.method === "POST") {
    if (!await limita(env, "crea:" + ip, cfg.equipsHora, 3600e3)) return error(cors, 429, "massa", "Massa equips nous: torna-ho a provar d'aquí a una hora");
    if (await env.RUTES.head(clauEquip(h))) return error(cors, 409, "existeix", "Aquest equip ja existeix");
    await env.RUTES.put(clauEquip(h), "{}", {customMetadata: {creat: String(Date.now())}});
    return json(cors, {ok: true}, 201);
  }

  if (!await limita(env, "eq:" + h, cfg.peticionsMin, 60e3) || !await limita(env, "ip:" + ip, cfg.peticionsMin * 2, 60e3)) return error(cors, 429, "massa", "Massa peticions: espera un minut");
  if (!await env.RUTES.head(clauEquip(h))) return error(cors, 404, "equip", "Aquest equip no existeix");

  if (cami === "/v1/equip") {
    if (req.method === "GET") {
      const rutes = await llistaRutes(env, h);
      return json(cors, {rutes, total: rutes.reduce((s, r) => s + r.mida, 0), max: {mida: cfg.maxMida, rutes: cfg.maxRutes, total: cfg.maxTotal}});
    }
    if (req.method === "DELETE") { // esborra totes les dades de l'equip
      const claus = (await llistaRutes(env, h)).map(r => prefixRutes(h) + r.id);
      for (let i = 0; i < claus.length; i += 1000) await env.RUTES.delete(claus.slice(i, i + 1000));
      await env.RUTES.delete(clauEquip(h));
      return json(cors, {ok: true, esborrades: claus.length});
    }
    return error(cors, 405, "metode", "Mètode no permès");
  }

  const mr = /^\/v1\/rutes\/([^/]+)$/.exec(cami);
  if (!mr) return error(cors, 404, "cami", "No existeix");
  const rid = decodeURIComponent(mr[1]);
  if (!ID_RUTA.test(rid)) return error(cors, 400, "id", "Identificador de ruta no vàlid");
  const clau = prefixRutes(h) + rid;

  if (req.method === "GET") {
    const o = await env.RUTES.get(clau);
    if (!o) return error(cors, 404, "ruta", "Aquesta ruta no és a l'equip");
    const md = o.customMetadata || {};
    return new Response(o.body, {headers: {"Content-Type": "application/octet-stream", "Cache-Control": "no-store", "X-Fita-Pujat": md.pujat || "0", "X-Fita-Nom": md.nomX || "", "X-Fita-Mod": md.mod || "0", ...cors}});
  }
  if (req.method === "DELETE") { await env.RUTES.delete(clau); return json(cors, {ok: true}); }
  if (req.method === "PUT") {
    if (Number(req.headers.get("Content-Length") || 0) > cfg.maxMida) return error(cors, 413, "mida", "La ruta és massa gran");
    const buf = await req.arrayBuffer(), mida = buf.byteLength;
    if (mida < 29) return error(cors, 400, "buida", "Falta la ruta xifrada"); // 1 (versió) + 12 (IV) + 16 (etiqueta GCM) com a mínim
    if (mida > cfg.maxMida) return error(cors, 413, "mida", "La ruta és massa gran");
    const nomX = req.headers.get("X-Fita-Nom") || "", mod = Number(req.headers.get("X-Fita-Mod")) || 0;
    if (!NOM_X.test(nomX)) return error(cors, 400, "nom", "Nom xifrat no vàlid");
    const totes = await llistaRutes(env, h), abans = totes.find(r => r.id === rid);
    if (!abans && totes.length >= cfg.maxRutes) return error(cors, 413, "rutes", "L'equip ja té el màxim de rutes");
    if (totes.reduce((s, r) => s + (r.id === rid ? 0 : r.mida), 0) + mida > cfg.maxTotal) return error(cors, 413, "total", "L'equip ja no té més espai");
    const pujat = Date.now();
    await env.RUTES.put(clau, buf, {httpMetadata: {contentType: "application/octet-stream"}, customMetadata: {nomX, mod: String(mod), pujat: String(pujat)}});
    return json(cors, {id: rid, pujat, mida});
  }
  return error(cors, 405, "metode", "Mètode no permès");
}

export default {
  async fetch(req, env) {
    try { return await gestiona(req, env); }
    catch (e) { return new Response(JSON.stringify({error: "intern", missatge: "Error intern"}), {status: 500, headers: {"Content-Type": "application/json", ...capCors(req, config(env))}}); }
  }
};
