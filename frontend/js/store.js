// Stockage local du navigateur : session, file des messages en attente, dernier message vu.
// Toutes les lectures sont protégées : le stockage peut être indisponible (navigation privée).

const CLES = { jeton: "cl_jeton", user: "cl_user", file: "cl_file", dernier: "cl_dernier_id" };

function lire(cle, defaut) {
  try {
    const v = localStorage.getItem(cle);
    return v ? JSON.parse(v) : defaut;
  } catch { return defaut; }
}
function ecrire(cle, valeur) {
  try { localStorage.setItem(cle, JSON.stringify(valeur)); } catch { /* ignoré */ }
}
function effacer(cle) {
  try { localStorage.removeItem(cle); } catch { /* ignoré */ }
}

export const jeton = () => lire(CLES.jeton, null);
export const utilisateur = () => lire(CLES.user, null);

export function ouvrirSession(token, user) {
  ecrire(CLES.jeton, token);
  ecrire(CLES.user, user);
}
export function fermerSession() {
  Object.values(CLES).forEach(effacer);
}

// File d'attente des messages non confirmés par le serveur (survit au rechargement de la page).
export const file = () => lire(CLES.file, []);
export const definirFile = (liste) => ecrire(CLES.file, liste);

// Plus grand identifiant de message déjà vu : envoyé au serveur à la reconnexion pour récupérer ce qui a été manqué.
export const dernierId = () => lire(CLES.dernier, 0);
export function noterId(id) {
  if (typeof id === "number" && id > dernierId()) ecrire(CLES.dernier, id);
}
