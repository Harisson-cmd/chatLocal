// Appels REST vers le backend (voir docs/API.md). En mode mock, les appels sont simulés.

import { CONFIG, MOCK } from "./config.js";
import { ErreurApi, messageParDefaut } from "./erreur.js";
import * as store from "./store.js";
import * as mock from "./mock.js";

function expirerSession() {
  store.fermerSession();
  window.dispatchEvent(new Event("session-expiree"));
}

async function traiter(reponse) {
  if (reponse.status === 204) return null;
  let donnees = null;
  try { donnees = await reponse.json(); } catch { /* corps vide ou non JSON */ }
  if (!reponse.ok) {
    // 401 avec une session ouverte : le jeton n'est plus valable. Sans session (connexion ratée), on affiche le message.
    if (reponse.status === 401 && store.jeton()) expirerSession();
    throw new ErreurApi(reponse.status, (donnees && donnees.erreur) || messageParDefaut(reponse.status), donnees && donnees.champs);
  }
  return donnees;
}

async function appeler(methode, chemin, corps) {
  const entetes = { Accept: "application/json" };
  const jeton = store.jeton();
  if (jeton) entetes.Authorization = "Bearer " + jeton;
  let body;
  if (corps !== undefined) {
    entetes["Content-Type"] = "application/json";
    body = JSON.stringify(corps);
  }
  let reponse;
  try {
    reponse = await fetch(CONFIG.BASE_URL + chemin, { method: methode, headers: entetes, body });
  } catch {
    throw new ErreurApi(0, messageParDefaut(0));
  }
  return traiter(reponse);
}

const parametres = (obj) => new URLSearchParams(obj).toString();

function enregistrerFichier(blob, nom) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = nom;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 10000);
}

const reel = {
  inscrire: (donnees) => appeler("POST", "/api/auth/register", donnees),
  connecter: (identifiant, motDePasse) => appeler("POST", "/api/auth/login", { identifiant, motDePasse }),
  moi: () => appeler("GET", "/api/users/me"),
  utilisateurs: (q) => appeler("GET", "/api/users" + (q ? "?" + parametres({ q }) : "")),
  conversations: () => appeler("GET", "/api/conversations"),
  ouvrirConversation: (destinataireId) => appeler("POST", "/api/conversations", { destinataireId }),
  messages: (id, page, taille) => appeler("GET", `/api/conversations/${id}/messages?` + parametres({ page, size: taille })),
  documents: (page, taille) => appeler("GET", "/api/documents?" + parametres({ page, size: taille })),

  // Dépôt avec progression (fetch ne sait pas suivre l'envoi, XMLHttpRequest oui).
  deposer(fichier, surProgression) {
    return new Promise((resolve, reject) => {
      const x = new XMLHttpRequest();
      x.open("POST", CONFIG.BASE_URL + "/api/documents");
      x.setRequestHeader("Authorization", "Bearer " + store.jeton());
      x.setRequestHeader("Accept", "application/json");
      x.upload.onprogress = (e) => {
        if (e.lengthComputable && surProgression) surProgression(Math.round((e.loaded * 100) / e.total));
      };
      x.onload = () => {
        let donnees = null;
        try { donnees = JSON.parse(x.responseText); } catch { /* ignoré */ }
        if (x.status >= 200 && x.status < 300) return resolve(donnees);
        if (x.status === 401) expirerSession();
        reject(new ErreurApi(x.status, (donnees && donnees.erreur) || messageParDefaut(x.status)));
      };
      x.onerror = () => reject(new ErreurApi(0, "Pas de connexion : le fichier n'a pas été envoyé."));
      const formulaire = new FormData();
      formulaire.append("fichier", fichier);
      x.send(formulaire);
    });
  },

  // Un lien <a> ne peut pas envoyer l'en-tête Authorization : on télécharge avec fetch puis on enregistre le Blob.
  async telecharger(doc) {
    let reponse;
    try {
      reponse = await fetch(`${CONFIG.BASE_URL}/api/documents/${doc.id}/download`, {
        headers: { Authorization: "Bearer " + store.jeton() },
      });
    } catch {
      throw new ErreurApi(0, messageParDefaut(0));
    }
    if (!reponse.ok) {
      if (reponse.status === 401) expirerSession();
      throw new ErreurApi(reponse.status, messageParDefaut(reponse.status));
    }
    enregistrerFichier(await reponse.blob(), doc.nomFichier);
  },
};

export const api = MOCK ? mock.api : reel;
export { enregistrerFichier };
