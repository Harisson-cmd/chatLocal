// Seul fichier à modifier selon la machine serveur.
// Si le frontend est servi par Spring (même adresse), laisser SERVEUR vide.
const CONFIG = {
  SERVEUR: "", // ex : "192.168.1.10:8080" ; vide = même adresse que la page
};
CONFIG.HTTP = CONFIG.SERVEUR ? "http://" + CONFIG.SERVEUR : "";
CONFIG.WS = (CONFIG.SERVEUR || location.host);
