// Fita · app nativa (Capacitor): GPS en segon pla. Només actua si l'app corre dins de Capacitor (window.Capacitor natiu);
// al navegador no fa res i js/seguiment.js fa servir navigator.geolocation com sempre.
// Connector: @capacitor-community/background-geolocation (vegeu NATIU.md). Les posicions entren pel mateix camí que les del
// navegador: seguiment.engega() crida natiu.vigila(rep, err) i cada posició arriba a rep() de js/seguiment.js.
"use strict";
const natiu = (() => {
  const cap = () => window.Capacitor;
  const esNatiu = () => { const c = cap(); return !!(c && typeof c.isNativePlatform === "function" && c.isNativePlatform()); };
  let bg = null;
  function plugin() {
    if (bg) return bg; const c = cap();
    bg = typeof c.registerPlugin === "function" ? c.registerPlugin("BackgroundGeolocation") : c.Plugins && c.Plugins.BackgroundGeolocation;
    return bg;
  }
  const actiu = () => { try { const c = cap(); return esNatiu() && (typeof c.isPluginAvailable !== "function" || c.isPluginAvailable("BackgroundGeolocation")) && !!plugin(); } catch (e) { return false; } };
  // engega el GPS en segon pla; torna un identificador per a para()
  function vigila(rep, err) {
    const h = {natiu: true, id: null, parat: false};
    plugin().addWatcher({
      backgroundTitle: t("Fita segueix la ruta"),
      backgroundMessage: t("GPS actiu per a l'hora d'arribada i l'avís de fora de ruta. Toca per tornar a Fita."), // amb aquest text, també amb la pantalla apagada
      requestPermissions: true, stale: false, distanceFilter: 3
    }, (loc, e) => {
      if (h.parat) return;
      if (e) {
        if (e.code === "NOT_AUTHORIZED") { err({code: 1}); if (confirm(t("Fita necessita la ubicació per seguir la ruta amb la pantalla apagada. Vols obrir els ajustos del mòbil?"))) plugin().openSettings(); }
        else err({code: 2});
        return;
      }
      if (!loc) return;
      rep({latitude: loc.latitude, longitude: loc.longitude, accuracy: loc.accuracy, altitude: loc.altitude, heading: loc.bearing, speed: loc.speed, time: loc.time});
    }).then(id => { h.id = id; if (h.parat) plugin().removeWatcher({id}).catch(() => {}); }).catch(() => err({code: 2}));
    return h;
  }
  const esSeu = h => !!(h && h.natiu);
  function para(h) { if (!h) return; h.parat = true; if (h.id != null) plugin().removeWatcher({id: h.id}).catch(() => {}); }
  if (esNatiu()) document.documentElement.classList.add("natiu");
  return {actiu, vigila, para, esSeu, esNatiu};
})();
