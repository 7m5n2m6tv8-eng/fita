// Fita · prepara la carpeta www/ per a l'app nativa (Capacitor): hi copia l'app web tal qual, sense compilar res.
//   npm run natiu:prepara      (després: npx cap sync)
// - Copia index.html, el manifest, les icones, js/ i gpx/. No copia sw.js: a l'app nativa els fitxers ja són dins del paquet.
// - Afegeix el nucli de Capacitor (node_modules/@capacitor/core/dist/capacitor.js) abans de la resta de scripts.
// - Crea js/natiu-config.js amb l'adreça pública de la web (package.json → fita.web) per als avisos remots i els QR d'equip.
import {cpSync, mkdirSync, rmSync, readFileSync, writeFileSync, existsSync} from "node:fs";
import {join, dirname} from "node:path";
import {fileURLToPath} from "node:url";

const arrel = join(dirname(fileURLToPath(import.meta.url)), ".."), www = join(arrel, "www");
const pkg = JSON.parse(readFileSync(join(arrel, "package.json"), "utf8")), web = ((pkg.fita && pkg.fita.web) || "").replace(/\/?$/, "/");
const nucli = join(arrel, "node_modules/@capacitor/core/dist/capacitor.js");
if (!existsSync(nucli)) { console.error("Falta @capacitor/core: executa primer «npm install»."); process.exit(1); }

rmSync(www, {recursive: true, force: true}); mkdirSync(www, {recursive: true});
for (const f of ["index.html", "manifest.webmanifest", "fita-180.png", "fita-192.png", "fita-512.png", "js", "gpx"]) cpSync(join(arrel, f), join(www, f), {recursive: true});
cpSync(nucli, join(www, "js/vendor/capacitor.js"));
writeFileSync(join(www, "js/natiu-config.js"), `// Generat per scripts/prepara-natiu.mjs: no l'editis.
"use strict";
if (!FITA_CONFIG.avisos) FITA_CONFIG.avisos = ${JSON.stringify(web + "avisos.json")};
if (!FITA_CONFIG.web) FITA_CONFIG.web = ${JSON.stringify(web)};
`);
let html = readFileSync(join(www, "index.html"), "utf8");
const ancora = '<script src="js/config.js"></script>';
if (!html.includes(ancora)) { console.error("No trobo " + ancora + " a index.html"); process.exit(1); }
html = html.replace(ancora, '<script src="js/vendor/capacitor.js"></script>\n' + ancora + '\n<script src="js/natiu-config.js"></script>');
writeFileSync(join(www, "index.html"), html);
console.log("www/ preparada (" + web + "). Ara: npx cap sync");
