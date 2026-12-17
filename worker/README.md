# Fita · sincronització de rutes (Cloudflare Worker + R2 a la UE)

Servidor mínim perquè els guies d'un mateix equip tinguin les mateixes rutes a tots els mòbils. Cap compte ni correu: un **codi d'equip** aleatori de 26 caràcters (130 bits) que genera l'app i que només coneixen els mòbils de l'equip.

## Privacitat (xifratge d'extrem a extrem)
- L'app deriva del codi, amb **HKDF-SHA256**, dues coses: l'**identificador d'equip** (el que veu el servidor) i una **clau AES-GCM-256**. El codi no surt mai del mòbil.
- Cada ruta (i el seu nom) es comprimeix i es **xifra al mòbil** abans de pujar-la. El servidor només guarda blobs xifrats: ni Cloudflare ni qui gestiona el servidor poden llegir les rutes.
- Al bucket, les rutes es desen sota el SHA-256 de l'identificador (ni tan sols l'identificador queda escrit).
- Les dades es desen a **Cloudflare R2 amb jurisdicció UE** (`--jurisdiction eu`): s'emmagatzemen i es processen dins de la Unió Europea. No es fa servir KV, que replica les dades arreu del món.
- No es desa cap dada personal: ni IP, ni noms de persona, ni dispositius. En clar només queden l'identificador de cada ruta (aleatori), la mida i l'hora de pujada.
- A l'app hi ha un botó per **esborrar totes les dades de l'equip del servidor** (Ajustos → Sincronitzar entre mòbils → Sortir de l'equip o esborrar-ne les dades).
- CORS limitat als orígens de `ORIGENS`. Límits de mida per ruta (`MAX_MIDA`), rutes per equip (`MAX_RUTES`), espai per equip (`MAX_TOTAL`), peticions per minut (`PETICIONS_MIN`) i equips nous per hora i IP (`EQUIPS_HORA`).

> Si es perd el codi d'equip, les rutes del servidor no es poden recuperar (però cada mòbil conserva les seves). Si es filtra, esborra les dades de l'equip i crea'n un de nou.

## Què necessites
- Una compte gratuïta de **Cloudflare** (https://dash.cloudflare.com/sign-up). El pla gratuït n'hi ha prou per començar: Workers 100.000 peticions al dia; R2 10 GB, 1 milió d'escriptures i 10 milions de lectures al mes, sense cost de sortida. R2 demana afegir un mitjà de pagament encara que no passis del gratuït.
- **Node.js 20 o més nou** a l'ordinador (https://nodejs.org).

## Publicar-lo (10 minuts)
Des d'aquesta carpeta (`worker/`):

1. Inicia sessió a Cloudflare des del terminal:
   ```sh
   npx wrangler login
   ```
2. Activa R2 al tauler de Cloudflare (R2 Object Storage → Activa) i crea el bucket **amb jurisdicció UE**:
   ```sh
   npx wrangler r2 bucket create fita-rutes --jurisdiction eu
   ```
   (Al tauler: R2 → Create bucket → Location: *Specify jurisdiction* → *European Union (EU)*.) La jurisdicció no es pot canviar després: si el crees sense, esborra'l i torna-hi.
   A `wrangler.toml` ja hi ha `bucket_name = "fita-rutes"` i `jurisdiction = "eu"`.
3. A `wrangler.toml`, posa a `ORIGENS` la direcció de la teva app, sense camí ni «/» final (p. ex. `https://7m5n2m6tv8-eng.github.io` o `https://fita.app`). Si publiques l'app nativa (vegeu `NATIU.md`), deixa també `capacitor://localhost` (iPhone) i `https://localhost` (Android).
4. (Opcional) Descomenta `[[ratelimits]]` per fer servir el límit de freqüència de Cloudflare, més fiable que el comptador en memòria.
5. Publica:
   ```sh
   npx wrangler deploy
   ```
   Et donarà una adreça com `https://fita-sync.EL-TEU-USUARI.workers.dev`.
6. A l'app, obre `js/config.js` i posa aquesta adreça a `sync`:
   ```js
   sync: "https://fita-sync.EL-TEU-USUARI.workers.dev",
   ```
   Actualitza la política de privacitat (`js/legal.js`) i publica l'app (cal pujar `VERSIO` a `sw.js` i `js/app.js`). A **Rutes → Ajustos → Sincronitzar entre mòbils** apareixerà «Crear un equip». És una funció de Guia Pro (`js/plans.js`, `sincronitzar`).

Comprovació ràpida:
```sh
curl https://fita-sync.EL-TEU-USUARI.workers.dev/v1/salut      # {"ok":true}
```

## Provar-lo a l'ordinador
- Sense Cloudflare ni wrangler (R2 de mentida en memòria): `node prova.mjs`
- Amb wrangler (R2 local): `npx wrangler dev` i posa `http://localhost:8787` a `sync` de `js/config.js`, i l'adreça on serveixis l'app (p. ex. `http://localhost:8094`) a `ORIGENS`.

## API
L'identificador d'equip (64 caràcters hexadecimals derivats del codi) va a `Authorization: Bearer <id>`. Les rutes viatgen xifrades (`application/octet-stream`).

| Mètode i camí | Què fa |
|---|---|
| `GET /v1/salut` | Comprova que el worker funciona |
| `POST /v1/equips` | Registra un equip nou amb aquest identificador (201; 409 si ja existeix) |
| `GET /v1/equip` | Llista les rutes: `{"rutes": [{"id","nomX","mod","pujat","mida"}], "total", "max"}` (`nomX`: nom xifrat) |
| `DELETE /v1/equip` | Esborra **totes** les dades de l'equip del servidor |
| `PUT /v1/rutes/:id` | Puja o substitueix una ruta xifrada; capçaleres `X-Fita-Nom` (nom xifrat, base64) i `X-Fita-Mod` |
| `GET /v1/rutes/:id` | Baixa la ruta xifrada (capçaleres `X-Fita-Pujat`, `X-Fita-Nom`, `X-Fita-Mod`) |
| `DELETE /v1/rutes/:id` | Esborra una ruta de l'equip |

Format del blob: 1 byte de versió (1 = sense comprimir, 2 = gzip) + 12 bytes d'IV + text xifrat AES-GCM amb l'etiqueta. Dades addicionals autenticades: `ruta:<id>` (o `nom:<id>` per al nom), perquè el servidor no pugui canviar una ruta per una altra.

Errors: `{"error": "codi", "missatge": "…"}` amb 400, 401, 403 (origen no permès), 404 (equip o ruta inexistent), 409, 413 (massa gran o sense espai) o 429 (massa peticions).
