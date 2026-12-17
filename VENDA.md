# Fita · pasos para venderla

Lo que ya está hecho en la app (versión 3.6, pendiente de publicar):

- **Modo «Profesional»** (por defecto; Ajustes → Datos y licencias): solo fuentes que permiten uso comercial. Mapas oficiales (ICGC, IGN/PNOA, IGN France, swisstopo, basemap.at, TopPlusOpen, Kartverket) y OpenTopoMap con su atribución completa en el mapa; OpenStreetMap vía Overpass **solo en Private.coffee** y OpenFreeMap; senderos GR/PR/SL a partir de relaciones de OpenStreetMap (ya no se usa Waymarked Trails); relieve Terrarium; meteo de MET Norway y NASA POWER; aludes de Euregio, SLF y Météo-France (vía static.avalanche.report, regiones EAWS CC0); avisos Meteoalerta y boletín nivológico de AEMET con la clave OpenData del propio usuario.
- **Modo «Personal»** (sin ánimo de lucro): además Open-Meteo gratuito, overpass-api.de, foto aérea de Esri, radar de RainViewer, frentes del Met Office, boletines de aludes de ICGC (BPA), Lauegi (Arán) y Aragón, y el enlace al mapa de calor de Strava.
- **Solo enlace** a la web oficial (no se leen datos): aludes de Andorra y Navarra, Meteocat, Meteoalarm, EFFIS, Windy, Meteoblue.
- **Claves opcionales** (Ajustes): Open-Meteo comercial, AEMET OpenData (gratuita, la pide cada usuario), Claude (Anthropic) y Pollinations. Ninguna clave nuestra va dentro del código.
- **Sincronización de equipo** (opcional, apagada mientras `FITA_CONFIG.sync` esté vacío): Cloudflare Worker + R2 en jurisdicción UE, cifrado de extremo a extremo (AES-GCM, clave derivada del código de equipo con HKDF). El servidor guarda solo blobs cifrados, id aleatorio de ruta, tamaño, fecha e identificador de equipo derivado (nunca el código); sin IP ni cuentas propias. Botón para borrar todo. Si se pierde el código, los datos son irrecuperables.
- **Avisos remotos**: la app descarga `avisos.json` de su web al abrirse.
- **App nativa preparada** (Capacitor, `NATIU.md`): ubicación en segundo plano solo durante el seguimiento; las posiciones no salen del móvil.
- **Licencias Pro** preparadas pero **apagadas** (Lemon Squeezy).
- **Aviso legal, privacidad y créditos** dentro de la app (`js/legal.js`), reescritos: qué se envía a cada servicio (incluidos los buscadores Photon y Nominatim), sincronización, avisos remotos, app nativa, recomendación de no guardar datos de salud, y aviso de que las estimaciones (horarios, planes B, cobertura, aludes, pendientes) no sustituyen el criterio del guía. Se vuelve a mostrar una vez a quien ya lo había aceptado.
- **Enviar rutas** completas a otros guías (archivo `.fita.json`).
- **Tres planes (simulados)**: Gratis (2 rutas), Plus 19,99 €/año y Guía Pro 79 €/año, con prueba de 14 días y simulador (precios en `js/plans.js`, `PREUS`).

Lo que tienes que hacer tú, por orden:

## 1. Antes de cobrar: papeles
1. **Darte de alta como autónomo** (o vender a través de tu empresa) e informarte con tu gestor de cómo declarar las ventas de software.
2. **Marca «Fita»**: busca en la OEPM (https://consultas2.oepm.es/LocalizadorWeb) que no esté registrada en las clases 9 (software) y 42 (servicios informáticos). Si está libre, puedes registrarla.
3. **Revisa el aviso legal** de la app con un asesor y con tu seguro de responsabilidad civil (la app da horas límite y planes de seguridad).

## 2. Probar con guías de confianza (gratis)
1. Pásales el enlace de la app. Cada uno tiene su app con sus rutas, solo en su móvil.
2. Envíales una ruta tuya con 📤 Enviar para que vean el resultado.
3. Apunta lo que falla o echan en falta.

## 3. Tienda y licencias con Lemon Squeezy
Lemon Squeezy cobra, emite la factura y paga el IVA europeo por ti (aprox. 5 % + 0,50 $ por venta, sin cuota mensual; consulta https://lemonsqueezy.com/pricing).

1. Crea una cuenta en https://lemonsqueezy.com y una tienda (Store).
2. Crea un producto «Fita Pro»:
   - Precio: pago único o suscripción anual (lo que decidas).
   - Activa **«Generate license keys»**.
   - **Activation limit**: por ejemplo 2 (móvil y tablet).
   - **License length**: «Never expires» (pago único) o igual que la suscripción.
3. Copia:
   - El **enlace de compra**: Share → Checkout link.
   - El **Store ID**: Settings → Stores, el número.
   - El **Product ID**: lo ves en la URL del producto o en la API.
4. Abre `js/config.js` y rellénalo:
   ```js
   llicencies: true,
   compra: "https://TU-TIENDA.lemonsqueezy.com/buy/…",
   botiga: 12345,
   producte: 67890,
   rutesGratis: 2,
   ```
5. Sube `VERSIO` en `sw.js` y publica. A partir de ese momento, quien tenga más de 2 rutas verá «Fita Pro».

Cuando alguien compra, recibe la clave por correo y la pega en la app (Ajustes, al pie → «Fita Pro»). La app la comprueba una vez por semana y funciona sin cobertura hasta 30 días.

> El código de la app es visible, así que alguien con conocimientos podría saltarse la licencia. Sirve para que la gran mayoría pague, no es una protección total.

## 4. Repositorio privado y dominio propio (recomendado antes de vender)
Ahora el código está público en GitHub. Para que no te lo copien:

1. Compra un dominio (por ejemplo `fita.app` o `fitaguia.com`; unos 10–20 €/año).
2. Crea una cuenta gratuita en **Cloudflare Pages** (https://pages.cloudflare.com) y conecta el repositorio de GitHub. Admite repositorios privados en el plan gratuito. Directorio de salida: la raíz; sin comando de compilación.
3. Asocia tu dominio en Cloudflare Pages.
4. En GitHub, pon el repositorio en **privado** (Settings → General → Danger zone → Change visibility).

> ⚠️ **Muy importante al cambiar de dirección web:** las rutas de cada usuario están guardadas por dirección web. Si la app pasa de `7m5n2m6tv8-eng.github.io` a tu dominio, **la nueva dirección empieza vacía**. Antes de cambiar, pide a todos los usuarios (y haz tú) una copia de cada ruta (Ficha → Exportar → Copia de seguridad) para restaurarla en la nueva dirección. Lo mejor es hacerlo **antes de tener muchos usuarios**.

## 5. Google Play (opcional)
1. Cuenta de desarrollador de Google Play: **25 $ una sola vez**.
2. Empaqueta la app con **PWABuilder** (https://www.pwabuilder.com): pon la dirección de la app y descarga el paquete para Android. O usa Bubblewrap.
3. Si vendes Fita Pro dentro de la app de Google Play, Google obliga a usar **su sistema de pagos** (comisión del 15 % en suscripciones). Alternativa: publicarla gratis en Play y vender la licencia solo desde tu web.
4. Apple (iPhone) cuesta 99 $/año y suele rechazar apps web empaquetadas: de momento, que los usuarios de iPhone la instalen desde Safari («Añadir a pantalla de inicio»).

## 6. Servicios externos: buenas prácticas
- **Private.coffee** (Overpass) y **OpenFreeMap** permiten el uso comercial y piden una donación voluntaria: cuando vendas, colabora. OpenFreeMap: la atribución es «OpenFreeMap © OpenMapTiles Data from OpenStreetMap» (https://openfreemap.org/quick_start/).
- **Photon (komoot)** y **Nominatim**: servicios gratuitos sin garantía. Photon pide uso «justo» (https://photon.komoot.io/); Nominatim exige máx. 1 petición/s, sin autocompletar y guardar resultados en caché, y avisa de que las apps de pago no deberían depender de él (https://operations.osmfoundation.org/policies/nominatim/). Si Fita crece, contrata un geocodificador comercial o monta uno propio.
- **MET Norway**: gratis también para uso comercial; citar la fuente y no abusar.
- **Open-Meteo**: para la meteo con 4 modelos en modo Profesional hace falta su plan comercial (https://open-meteo.com/en/pricing).
- **AEMET**: permite la reutilización comercial citando «Fuente: AEMET» y sin dar a entender que AEMET avala la app (https://www.aemet.es/es/nota_legal). Cada usuario pide su clave gratuita en https://opendata.aemet.es.
- **Pollinations** (IA automática sin clave): **pendiente de tu decisión.** Ahora se usa también en modo Profesional y sus condiciones de uso comercial no están claras. Opciones: registrarte en https://enter.pollinations.ai y usar tu clave (vía servidor, no dentro del código), dejarla solo en modo Personal, o quitarla y usar «copiar en tu chat», Claude o la IA en el móvil.
- **iNaturalist**: se usa poco (una consulta por ruta). Si la app crece mucho, escríbeles para confirmar que les parece bien.

## 7. Planes y precios (decididos, de momento simulados)
| | Gratis | Plus | Guía Pro |
|---|---|---|---|
| Precio | 0 € | 19,99 €/año | 79 €/año (lanzamiento: 49 €/año para los 100 primeros guías) |
| Rutas | 2 | Ilimitadas | Ilimitadas |
| Para quién | Probarla | Senderista (como Wikiloc o Mapy) | Guía profesional |

- Equipos de 5 guías: 299 €/año.
- Prueba gratuita de 14 días de Guía Pro.
- En Lemon Squeezy: un producto con dos variantes de suscripción anual (Plus y Guía Pro), con claves de licencia. Al activar las licencias reales hará falta que la app distinga la variante (Plus o Pro) de cada clave: está preparado en `js/plans.js` (`llicencia.dades().pla`).

## 8. Pendiente antes de vender (lo tienes que hacer tú)
1. **Cloudflare** (sincronización): crea la cuenta, el bucket R2 en jurisdicción UE y el Worker (`worker/README.md`); acepta el **DPA** de Cloudflare (https://www.cloudflare.com/cloudflare-customer-dpa/) y pon la dirección en `js/config.js` (`sync`).
2. **Apple y Google** (app nativa, `NATIU.md`): cuentas de desarrollador (99 $/año y 25 $), y en las fichas de las tiendas declara la ubicación en segundo plano (solo durante el seguimiento, no sale del móvil) y la política de privacidad.
3. **Pide confirmación por escrito** del uso comercial de sus datos a: **ICGC** (boletín de aludes BPA), **Lauegi** (Conselh Generau d'Aran), **Gobierno de Aragón** (aludes) y **Meteocat**. También al **Servei Meteorològic d'Andorra**: su aviso legal (https://www.meteo.ad/legal) no dice nada de reutilización. Hasta que contesten, siguen solo en modo Personal o solo como enlace.
4. **EULA / condiciones de venta**: redacta con un asesor las condiciones de uso de la versión de pago (limitación de responsabilidad, la decisión es siempre del guía) y revísalas con tu seguro de responsabilidad civil.
5. **RGPD**: aunque Fita apenas trata datos, como responsable necesitas: política de privacidad publicada en tu web (puedes partir del texto de la app), registro de actividades de tratamiento (licencias con Lemon Squeezy, sincronización con Cloudflare), contratos de encargado (DPA de Cloudflare y de Lemon Squeezy) y decidir qué haces con Pollinations y Anthropic (envían datos de la ruta fuera de la UE).
6. **Pollinations**: decide (ver apartado 6).

> Nota: esta revisión de licencias la ha hecho un asistente, no un abogado. Los casos dudosos (Pollinations, Photon/Nominatim para un servicio de pago, boletines de aludes autonómicos, Andorra) los debe revisar un asesor.
