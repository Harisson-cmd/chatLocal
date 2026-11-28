// Connexion WebSocket temps réel (protocole décrit dans docs/API.md) avec reconnexion automatique.

import { CONFIG, MOCK } from "./config.js";
import * as mock from "./mock.js";

function adresse(jeton, dernierId) {
  const base = new URL(CONFIG.BASE_URL || location.origin);
  base.protocol = base.protocol === "https:" ? "wss:" : "ws:";
  base.pathname = "/ws";
  base.search = new URLSearchParams({ token: jeton, dernierId: String(dernierId) }).toString();
  return base.toString();
}

function creerReel({ jeton, dernierId, surEtat, surEvenement }) {
  let ws = null;
  let delai = 1000; // 1 s, 2 s, 4 s ... jusqu'à 30 s
  let voulu = false;
  let minuteur = null;

  function ouvrir() {
    if (!voulu) return;
    try {
      ws = new WebSocket(adresse(jeton(), dernierId()));
    } catch {
      return replanifier();
    }
    ws.onopen = () => { delai = 1000; surEtat(true); };
    ws.onmessage = (e) => {
      try { surEvenement(JSON.parse(e.data)); } catch { /* message illisible ignoré */ }
    };
    ws.onclose = () => { ws = null; surEtat(false); replanifier(); };
    ws.onerror = () => { /* onclose suit toujours */ };
  }

  function replanifier() {
    if (!voulu || minuteur) return;
    minuteur = setTimeout(() => { minuteur = null; ouvrir(); }, delai);
    delai = Math.min(delai * 2, 30000);
  }

  return {
    connecter() { voulu = true; ouvrir(); },
    fermer() {
      voulu = false;
      clearTimeout(minuteur);
      minuteur = null;
      if (ws) ws.close();
    },
    envoyer(objet) {
      if (!ws || ws.readyState !== WebSocket.OPEN) return false;
      ws.send(JSON.stringify(objet));
      return true;
    },
  };
}

export const creerSocket = MOCK ? mock.creerSocket : creerReel;
