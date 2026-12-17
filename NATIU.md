# Fita · app nativa (iPhone i Android) amb Capacitor

La web de Fita continua sent l'app principal (sense compilar res). Aquesta carpeta ja està preparada perquè, el dia que vulguis, l'empaquetis com a app nativa per a l'App Store i Google Play. L'avantatge principal: **GPS en segon pla**, és a dir, l'hora d'arribada, l'avís de fora de ruta i la gravació continuen amb la pantalla apagada o amb una altra app oberta (a la web, l'iPhone atura el GPS quan la pantalla s'apaga).

Què hi ha fet:
- `package.json`: Capacitor 9 (`@capacitor/core`, `@capacitor/cli`, `@capacitor/ios`, `@capacitor/android`) i el connector de GPS en segon pla `@capacitor-community/background-geolocation` 2.x.
- `capacitor.config.json`: `appId` d'exemple **`es.fita.app`** (canvia'l pel teu, p. ex. el teu domini al revés, abans del primer `npx cap add`; després ja no es pot canviar a les botigues), `webDir: "www"`.
- `scripts/prepara-natiu.mjs` (`npm run natiu:prepara`): copia l'app web a `www/` (sense `sw.js`), hi afegeix el nucli de Capacitor i crea `js/natiu-config.js` amb l'adreça pública de la web (`package.json` → `fita.web`) per als avisos remots i el QR d'equip.
- `js/natiu.js`: només fa res si l'app corre dins de Capacitor. Llavors `seguiment.engega()` fa servir el GPS en segon pla en lloc de `navigator.geolocation`.
- `js/seguiment.js`: **punt d'entrada únic de posicions `rep(coords)`** (també exposat com `seguiment.rep`). El GPS del navegador i el natiu hi entren igual (`{latitude, longitude, accuracy, altitude, heading, speed, time}`), de manera que l'hora d'arribada, l'alarma i la gravació funcionen igual.

## Per què `@capacitor-community/background-geolocation`
| Connector | Llicència | Estat (des. 2026) | Comentari |
|---|---|---|---|
| **@capacitor-community/background-geolocation** | MIT, gratuït | 2.0.0 per a Capacitor 9 (des. 2026), ~680.000 baixades/mes | El més fet servir dels gratuïts, mantingut per la comunitat de Capacitor. API simple (`addWatcher`/`removeWatcher`), notificació persistent a Android i indicador blau a l'iPhone. **Triat.** |
| @transistorsoft/capacitor-background-geolocation | Comercial (llicència de pagament per a Android en producció) | 9.x, molt actiu | El més complet (geotanques, detecció de moviment, estalvi de bateria), però de pagament i molt més complex del que cal. Alternativa si algun dia cal estalviar més bateria. |
| @capgo/background-geolocation | MPL-2.0 | 9.x | Derivat del de la comunitat; menys usat. |
| @capacitor/geolocation (oficial) | MIT | 9.x | No garanteix posicions en segon pla. |

## Què necessites
- **iPhone:** un **Mac** amb **Xcode** (l'última versió de l'App Store) i un compte de **Apple Developer Program** (99 $/any) a https://developer.apple.com/programs/. iOS mínim de Capacitor 9 / del connector: iOS 16.
- **Android:** **Android Studio** (Windows, Mac o Linux) i un compte de **Google Play Console** (25 $ una vegada) a https://play.google.com/console. Android mínim: 8.0 (API 26).
- **Node.js 24 o més nou** (el CLI de Capacitor 9 ho exigeix) a https://nodejs.org.

## Passos (la primera vegada)
Des de l'arrel del repositori:

```sh
# 0) Canvia "appId" a capacitor.config.json i, si cal, "fita.web" a package.json
npm install
npm run natiu:prepara          # crea www/
npx cap add ios                # crea la carpeta ios/ (només al Mac)
npx cap add android            # crea la carpeta android/
npx cap sync                   # copia www/ i els connectors als projectes natius
```

Les carpetes `node_modules/`, `www/`, `ios/` i `android/` estan a `.gitignore`. Quan hagis fet els canvis a mà dels projectes natius (permisos, icones), et recomano treure `ios/` i `android/` del `.gitignore` i desar-los al repositori.

Després, cada vegada que canviïs l'app web: `npm run natiu:sync` (prepara `www/` i sincronitza) i torna a compilar a Xcode / Android Studio. Dreceres: `npm run natiu:ios` i `npm run natiu:android` (sincronitzen i obren l'IDE).

### Configuració abans de publicar
- **Sincronització d'equip** (`worker/README.md`): al `wrangler.toml` del worker, `ORIGENS` ha d'incloure `capacitor://localhost` (iPhone) i `https://localhost` (Android).
- **Avisos remots**: `prepara-natiu` ja posa l'adreça pública (`fita.web` + `avisos.json`). GitHub Pages permet llegir-lo des de l'app (CORS obert).
- **Llicències**: el mateix `js/config.js` de la web.

## iPhone (Xcode)
1. `npx cap open ios` → a Xcode, *Signing & Capabilities*: tria el teu *Team*; afegeix la capacitat **Background Modes** i marca **Location updates**.
2. A `ios/App/App/Info.plist`, afegeix (text en català; la traducció al castellà, a sota):

```xml
<key>NSLocationWhenInUseUsageDescription</key>
<string>Fita fa servir la teva ubicació per mostrar on ets sobre la ruta, calcular l'hora d'arribada a cada punt i avisar-te si surts del camí.</string>
<key>NSLocationAlwaysAndWhenInUseUsageDescription</key>
<string>Fita fa servir la teva ubicació també amb la pantalla apagada mentre segueixes una ruta, per avisar-te si surts del camí, calcular l'hora d'arribada i gravar l'activitat. Només mentre el seguiment és actiu.</string>
<key>UIBackgroundModes</key>
<array>
  <string>location</string>
</array>
```

3. Castellà: a Xcode, *Project → Info → Localizations* afegeix **Spanish** i **Catalan**; crea `InfoPlist.strings` (File → New → Strings File, nom `InfoPlist`) i localitza'l:

`ca.lproj/InfoPlist.strings`
```
"NSLocationWhenInUseUsageDescription" = "Fita fa servir la teva ubicació per mostrar on ets sobre la ruta, calcular l'hora d'arribada a cada punt i avisar-te si surts del camí.";
"NSLocationAlwaysAndWhenInUseUsageDescription" = "Fita fa servir la teva ubicació també amb la pantalla apagada mentre segueixes una ruta, per avisar-te si surts del camí, calcular l'hora d'arribada i gravar l'activitat. Només mentre el seguiment és actiu.";
```
`es.lproj/InfoPlist.strings`
```
"NSLocationWhenInUseUsageDescription" = "Fita usa tu ubicación para mostrar dónde estás sobre la ruta, calcular la hora de llegada a cada punto y avisarte si te sales del camino.";
"NSLocationAlwaysAndWhenInUseUsageDescription" = "Fita usa tu ubicación también con la pantalla apagada mientras sigues una ruta, para avisarte si te sales del camino, calcular la hora de llegada y grabar la actividad. Solo mientras el seguimiento está activo.";
```

Sobre «Sempre»: el connector funciona amb el permís «Mentre s'usa l'app» més el mode de fons *Location updates* (l'iPhone mostra la barra/píndola blava mentre segueix). No cal demanar «Sempre»; si l'usuari el dona, també funciona. Les dues claus són obligatòries perquè l'iPhone pot oferir «Sempre» en el diàleg.

## Android (Android Studio)
1. `capacitor.config.json` ja porta `"android": {"useLegacyBridge": true}` (ho demana el connector perquè les posicions no s'aturin al cap de 5 minuts en segon pla).
2. A `android/app/src/main/AndroidManifest.xml`, dins de `<manifest>`:

```xml
<uses-permission android:name="android.permission.ACCESS_COARSE_LOCATION" />
<uses-permission android:name="android.permission.ACCESS_FINE_LOCATION" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE" />
<uses-permission android:name="android.permission.FOREGROUND_SERVICE_LOCATION" />
<uses-permission android:name="android.permission.POST_NOTIFICATIONS" />
<uses-feature android:name="android.hardware.location.gps" />
```
   No cal `ACCESS_BACKGROUND_LOCATION`: el connector fa servir un servei en primer pla amb notificació («Fita segueix la ruta»), que és el que Google recomana i evita la revisió especial de «ubicació en segon pla» de Play.
3. A `android/app/src/main/res/values/strings.xml`:

```xml
<string name="capacitor_background_geolocation_notification_channel_name">Seguiment en ruta</string>
<string name="capacitor_background_geolocation_notification_icon">drawable/ic_fita_notificacio</string>
```
   (Crea la icona de notificació a Android Studio: *New → Image Asset → Notification Icons*, nom `ic_fita_notificacio`, amb fons transparent.)
4. Android 13+: la notificació necessita el permís `POST_NOTIFICATIONS`. Android el demana sol la primera vegada; si l'usuari el denega, el GPS de fons pot aturar-se. Si cal, afegeix `@capacitor/local-notifications` i crida `requestPermissions()` abans d'engegar el seguiment.
5. Formulari de Play Console → *Contingut de l'app → Permisos d'ubicació / servei en primer pla*: declara el tipus **location** i explica: «Seguiment d'una ruta de muntanya iniciat per l'usuari: hora d'arribada, avís de fora de ruta i gravació de l'activitat, amb notificació visible tot el temps». Google demana un vídeo curt que ho mostri.

## Icones i pantalla d'inici
```sh
npm install -D @capacitor/assets
mkdir -p assets && cp fita-512.png assets/icon.png   # millor una icona de 1024×1024 sense transparència
npx capacitor-assets generate
```
L'App Store exigeix una icona de 1024×1024 sense transparència ni cantonades arrodonides.

## Revisió de l'App Store
- **Ubicació en segon pla (guideline 2.5.4 i 5.1.1):** a *App Review Information → Notes*, escriu (en anglès):
  > Fita is a route-following tool for professional mountain guides. When the guide taps "GPS" on the "Now" screen, the app keeps receiving location updates in the background so it can (1) warn with vibration and sound when the group leaves the planned trail, (2) update the estimated arrival time at each waypoint and (3) record the actual track. Background location stops as soon as the guide stops following the route. Location data never leaves the device (it is not sent to any server).
  Adjunta un vídeo (App Store Connect ho permet) que mostri: obrir la ruta d'exemple → «Ara» → GPS → bloquejar la pantalla → l'avís de fora de ruta.
- **Apps «web empaquetades» (guideline 4.2, funcionalitat mínima):** Fita no és una web en un marc: funciona sense connexió, té GPS en segon pla i mapes desats. Explica-ho a les notes; si la rebutgen, respon citant aquestes funcions natives.
- **Pagaments (guideline 3.1.1):** si dins de l'app d'iPhone s'hi pot comprar Fita Plus/Pro, Apple obliga a fer servir la compra integrada (15 % per a petites empreses). Alternatives: (a) a l'app d'iPhone només s'hi activa una clau comprada a la web, sense botons ni enllaços de compra (permès per a apps on el servei es compra fora, si no s'hi enllaça); (b) a la UE i als EUA ara es permeten enllaços externs amb condicions: revisa les condicions vigents abans de publicar. Amb `FITA_CONFIG.llicencies` encès, revisa que els botons «Comprar» de `js/plans.js` no apareguin a l'app d'iPhone (p. ex. amagant-los quan `natiu.esNatiu()`).
- **Privacitat:** omple les «etiquetes de privacitat»: *Location → Precise location → App functionality, not linked to identity, not used for tracking*. Si actives la sincronització d'equip: *User Content → Other user content* (rutes xifrades). Enllaç a la política de privacitat (cal una URL pública).
- **Compte de prova:** no cal (l'app no té comptes).

## Publicar
- **iPhone:** a Xcode, *Product → Archive* → *Distribute App* → *App Store Connect*. A https://appstoreconnect.apple.com crea l'app (nom, `appId`, captures de 6,7" i 6,5", descripció, categoria *Navigation* o *Sports*, edat 4+), prova-la amb **TestFlight** i envia-la a revisió (1–3 dies).
- **Android:** a Android Studio, *Build → Generate Signed App Bundle* (desa bé la clau de signatura o fes servir *Play App Signing*). A Play Console crea l'app, puja l'`.aab` a *Prova interna*, omple la fitxa, la classificació de contingut, la seguretat de dades i els permisos d'ubicació, i passa a *Producció*. Els comptes nous de desenvolupador personal han de fer una prova tancada amb 12 persones durant 14 dies abans de publicar.
- Cada versió nova: puja `VERSIO` com sempre, `npm run natiu:sync`, augmenta *Version/Build* (Xcode) i `versionCode`/`versionName` (`android/app/build.gradle`) i torna a publicar.

## Com provar-ho sense Mac
- A Android: `npm run natiu:android` i executa-ho en un mòbil connectat per USB amb la depuració activada. Inicia el GPS a «Ara», bloqueja la pantalla i camina: la notificació «Fita segueix la ruta» ha de quedar visible i el rastre ha de continuar.
- Al navegador, `js/natiu.js` no fa res (comprovat: sense `window.Capacitor` l'app funciona igual que abans).
