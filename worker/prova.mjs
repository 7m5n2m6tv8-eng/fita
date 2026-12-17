// Prova local del worker sense wrangler ni Cloudflare: node worker/prova.mjs
// Fa servir un R2 de mentida en memòria i comprova tots els camins.
import worker from "./src/index.js";
import assert from "node:assert/strict";

class R2 {
  constructor() { this.m = new Map(); }
  async head(k) { return this.m.has(k) ? {key: k} : null; }
  async get(k) { const o = this.m.get(k); return o ? {body: o.body, customMetadata: o.customMetadata, size: o.body.byteLength} : null; }
  async put(k, v, o = {}) { const body = typeof v === "string" ? new TextEncoder().encode(v).buffer : v; this.m.set(k, {body, customMetadata: o.customMetadata || {}}); }
  async delete(k) { for (const x of [].concat(k)) this.m.delete(x); }
  async list({prefix = "", include = []} = {}) {
    const objects = [...this.m.keys()].filter(k => k.startsWith(prefix)).sort().map(key => ({key, size: this.m.get(key).body.byteLength, ...(include.includes("customMetadata") ? {customMetadata: this.m.get(key).customMetadata} : {})}));
    return {objects, truncated: false};
  }
}
const ORIGEN = "https://app.exemple";
const env = {RUTES: new R2(), ORIGENS: ORIGEN + ", capacitor://localhost", MAX_MIDA: "200000", MAX_RUTES: "3", EQUIPS_HORA: "3"};
const hex = () => [...crypto.getRandomValues(new Uint8Array(32))].map(x => x.toString(16).padStart(2, "0")).join("");
const blob = n => { const b = new Uint8Array(n); for (let i = 0; i < n; i += 65536) crypto.getRandomValues(b.subarray(i, i + 65536)); return b; };
const crida = (metode, cami, {id, cos, origen = ORIGEN, ip = "1.2.3.4", cap = {}} = {}) => worker.fetch(new Request("https://w.exemple" + cami, {method: metode, body: cos,
  headers: {...(origen ? {Origin: origen} : {}), ...(id ? {Authorization: "Bearer " + id} : {}), "CF-Connecting-IP": ip, ...cap}}), env);

let r = await crida("GET", "/v1/salut"); assert.equal(r.status, 200); assert.equal(r.headers.get("Access-Control-Allow-Origin"), ORIGEN);
r = await crida("OPTIONS", "/v1/equip"); assert.equal(r.status, 204);
r = await crida("GET", "/v1/salut", {origen: "https://dolent.exemple"}); assert.equal(r.status, 403, "origen no permès");

const eq = hex();
r = await crida("POST", "/v1/equips", {id: eq}); assert.equal(r.status, 201);
r = await crida("POST", "/v1/equips", {id: eq}); assert.equal(r.status, 409, "ja existeix");
assert.ok(![...env.RUTES.m.keys()].some(k => k.includes(eq)), "l'identificador no es desa en clar");

r = await crida("GET", "/v1/equip"); assert.equal(r.status, 401);
r = await crida("GET", "/v1/equip", {id: "abc"}); assert.equal(r.status, 401);
r = await crida("GET", "/v1/equip", {id: hex()}); assert.equal(r.status, 404, "equip inexistent");
r = await crida("GET", "/v1/equip", {id: eq}); assert.equal(r.status, 200); assert.deepEqual((await r.json()).rutes, []);

const b1 = blob(500);
r = await crida("PUT", "/v1/rutes/abcd1", {id: eq, cos: b1, cap: {"X-Fita-Nom": "bm9tWGlmcmF0", "X-Fita-Mod": "123"}}); assert.equal(r.status, 200); const pujada = await r.json(); assert.ok(pujada.pujat > 0);
r = await crida("PUT", "/v1/rutes/abcd2", {id: eq, cos: blob(10)}); assert.equal(r.status, 400, "massa curt per ser xifrat");
r = await crida("PUT", "/v1/rutes/abcd2", {id: eq, cos: blob(100), cap: {"X-Fita-Nom": "<script>"}}); assert.equal(r.status, 400, "nom no vàlid");
r = await crida("PUT", "/v1/rutes/..%2Fx", {id: eq, cos: blob(100)}); assert.equal(r.status, 400);
r = await crida("PUT", "/v1/rutes/gran1", {id: eq, cos: blob(250000)}); assert.equal(r.status, 413, "massa gran");

r = await crida("GET", "/v1/equip", {id: eq}); const llista = (await r.json()).rutes; assert.equal(llista.length, 1);
assert.deepEqual({id: llista[0].id, nomX: llista[0].nomX, mod: llista[0].mod, mida: llista[0].mida}, {id: "abcd1", nomX: "bm9tWGlmcmF0", mod: 123, mida: 500});
r = await crida("GET", "/v1/rutes/abcd1", {id: eq}); assert.equal(r.status, 200);
assert.deepEqual(new Uint8Array(await r.arrayBuffer()), b1); assert.equal(r.headers.get("X-Fita-Pujat"), String(pujada.pujat)); assert.equal(r.headers.get("X-Fita-Nom"), "bm9tWGlmcmF0");
r = await crida("PUT", "/v1/rutes/abcd2", {id: eq, cos: blob(100)}); assert.equal(r.status, 200);
r = await crida("PUT", "/v1/rutes/abcd3", {id: eq, cos: blob(100)}); assert.equal(r.status, 200);
r = await crida("PUT", "/v1/rutes/abcd4", {id: eq, cos: blob(100)}); assert.equal(r.status, 413, "màxim de rutes");
r = await crida("PUT", "/v1/rutes/abcd3", {id: eq, cos: blob(120)}); assert.equal(r.status, 200, "substituir sí que es pot");

// un altre equip no veu res del primer
const eq2 = hex(); await crida("POST", "/v1/equips", {id: eq2, ip: "5.6.7.8"});
r = await crida("GET", "/v1/rutes/abcd1", {id: eq2}); assert.equal(r.status, 404);

r = await crida("DELETE", "/v1/rutes/abcd1", {id: eq}); assert.equal(r.status, 200);
r = await crida("GET", "/v1/rutes/abcd1", {id: eq}); assert.equal(r.status, 404);
r = await crida("DELETE", "/v1/equip", {id: eq}); assert.equal(r.status, 200); assert.equal((await r.json()).esborrades, 2);
r = await crida("GET", "/v1/equip", {id: eq}); assert.equal(r.status, 404, "equip esborrat");
assert.equal([...env.RUTES.m.keys()].length, 1, "només queda l'altre equip");

// límit d'equips nous per IP
for (let i = 0; i < 3; i++) await crida("POST", "/v1/equips", {id: hex(), ip: "9.9.9.9"});
r = await crida("POST", "/v1/equips", {id: hex(), ip: "9.9.9.9"}); assert.equal(r.status, 429);

console.log("Worker de Fita: totes les proves han passat ✓");
