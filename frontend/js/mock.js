// Faux backend pour développer l'interface sans serveur : mêmes fonctions et mêmes formes de données que l'API réelle.
// Activé avec ?mock=1 dans l'adresse. Compte de démonstration : demo / demo12345.

import { ErreurApi } from "./erreur.js";
import * as store from "./store.js";
import { maintenantLocal, uuid } from "./ui.js";

const attente = (ms) => new Promise((r) => setTimeout(r, ms));

const serveur = {
  utilisateurs: [
    { id: 1, identifiant: "demo", motDePasse: "demo12345", nom: "Étudiant Démo", filiere: "GSI", niveau: "L3", role: "ETUDIANT" },
    { id: 2, identifiant: "mkamga", motDePasse: "x", nom: "Marie Kamga", filiere: "GSI", niveau: "L3", role: "ETUDIANT" },
    { id: 3, identifiant: "pessomba", motDePasse: "x", nom: "Paul Essomba", filiere: "Réseaux", niveau: "L2", role: "ETUDIANT" },
    { id: 4, identifiant: "mandebi", motDePasse: "x", nom: "Dr Mandebi", filiere: "GSI", niveau: "Enseignant", role: "ENSEIGNANT" },
    { id: 5, identifiant: "nfotso", motDePasse: "x", nom: "Nadège Fotso", filiere: "Réseaux", niveau: "L3", role: "ETUDIANT" },
  ],
  conversations: [
    { id: 10, dateCreation: "2026-11-12T08:00:00", participants: [1, 2] },
    { id: 11, dateCreation: "2026-11-13T10:00:00", participants: [1, 4] },
  ],
  messages: [
    { id: 100, idClient: "seed-1", conversationId: 10, auteurId: 2, contenu: "Salut, tu as le TD de réseaux ?", dateEnvoi: "2026-11-12T08:05:00", statut: "ENVOYE", document: null },
    { id: 101, idClient: "seed-2", conversationId: 10, auteurId: 1, contenu: "Oui, je te l'envoie ce soir.", dateEnvoi: "2026-11-12T08:07:00", statut: "ENVOYE", document: null },
    { id: 102, idClient: "seed-3", conversationId: 11, auteurId: 4, contenu: "Voici le support du cours de la semaine.", dateEnvoi: "2026-11-13T10:30:00", statut: "ENVOYE", document: { id: 1, nomFichier: "Cours_Reseaux_Ch3.pdf", typeMime: "application/pdf", tailleOctets: 1843200 } },
  ],
  documents: [
    { id: 1, nomFichier: "Cours_Reseaux_Ch3.pdf", typeMime: "application/pdf", tailleOctets: 1843200, dateDepot: "2026-11-13T10:25:00", auteurId: 4, auteurNom: "Dr Mandebi" },
    { id: 2, nomFichier: "TD1_Algorithmique.docx", typeMime: "application/vnd.openxmlformats-officedocument.wordprocessingml.document", tailleOctets: 96000, dateDepot: "2026-11-10T16:00:00", auteurId: 2, auteurNom: "Marie Kamga" },
    { id: 3, nomFichier: "Annale_2025_Systemes.pdf", typeMime: "application/pdf", tailleOctets: 524288, dateDepot: "2026-11-02T09:00:00", auteurId: 3, auteurNom: "Paul Essomba" },
  ],
  prochainId: { utilisateur: 6, conversation: 12, message: 200, document: 4 },
};

const REPONSES = ["Bien reçu, merci !", "D'accord, on se voit en cours.", "Je regarde ça et je te dis.", "Parfait.", "Tu peux me renvoyer la deuxième page ?"];

function courant() {
  const sauve = store.utilisateur();
  if (!sauve) throw new ErreurApi(401, "Votre session a expiré. Reconnectez-vous.");
  let u = serveur.utilisateurs.find((x) => x.id === sauve.id);
  if (!u) { // page rechargée : on recrée l'utilisateur dans le faux serveur
    u = { ...sauve, motDePasse: "x" };
    serveur.utilisateurs.push(u);
  }
  return u;
}

const publicUser = (u) => ({ id: u.id, identifiant: u.identifiant, nom: u.nom, filiere: u.filiere, niveau: u.niveau, role: u.role });
const convsDe = (id) => serveur.conversations.filter((c) => c.participants.includes(id));
const dernier = (convId) => [...serveur.messages].reverse().find((m) => m.conversationId === convId) || null;

function dtoConversation(c, moi) {
  const autreId = c.participants.find((i) => i !== moi.id);
  const autre = serveur.utilisateurs.find((u) => u.id === autreId);
  return { id: c.id, dateCreation: c.dateCreation, interlocuteur: { id: autre.id, nom: autre.nom }, dernierMessage: dernier(c.id) };
}

function ajouterMessage({ idClient, conversationId, auteurId, contenu, documentId }) {
  const existant = serveur.messages.find((m) => m.idClient === idClient);
  if (existant) return existant; // anti-doublon
  const doc = documentId ? serveur.documents.find((d) => d.id === documentId) : null;
  const m = {
    id: serveur.prochainId.message++, idClient, conversationId, auteurId, contenu: contenu || "",
    dateEnvoi: maintenantLocal(), statut: "ENVOYE",
    document: doc ? { id: doc.id, nomFichier: doc.nomFichier, typeMime: doc.typeMime, tailleOctets: doc.tailleOctets } : null,
  };
  serveur.messages.push(m);
  return m;
}

export const api = {
  async inscrire(d) {
    await attente(300);
    if (serveur.utilisateurs.some((u) => u.identifiant === d.identifiant)) throw new ErreurApi(409, "Cet identifiant est déjà utilisé");
    const u = { id: serveur.prochainId.utilisateur++, identifiant: d.identifiant, motDePasse: d.motDePasse, nom: d.nom, filiere: d.filiere, niveau: d.niveau, role: "ETUDIANT" };
    serveur.utilisateurs.push(u);
    return publicUser(u);
  },
  async connecter(identifiant, motDePasse) {
    await attente(300);
    const u = serveur.utilisateurs.find((x) => x.identifiant === identifiant && x.motDePasse === motDePasse);
    if (!u) throw new ErreurApi(401, "Identifiant ou mot de passe incorrect.");
    return { token: "mock-" + u.id, utilisateur: publicUser(u) };
  },
  async moi() { return publicUser(courant()); },
  async utilisateurs(q) {
    await attente(150);
    const moi = courant();
    const t = (q || "").trim().toLowerCase();
    return serveur.utilisateurs.filter((u) => u.id !== moi.id && (!t || u.nom.toLowerCase().includes(t))).map(publicUser);
  },
  async conversations() {
    await attente(150);
    const moi = courant();
    return convsDe(moi.id)
      .map((c) => dtoConversation(c, moi))
      .sort((a, b) => (b.dernierMessage ? b.dernierMessage.id : 0) - (a.dernierMessage ? a.dernierMessage.id : 0));
  },
  async ouvrirConversation(destinataireId) {
    await attente(150);
    const moi = courant();
    let c = convsDe(moi.id).find((x) => x.participants.includes(destinataireId));
    if (!c) {
      c = { id: serveur.prochainId.conversation++, dateCreation: maintenantLocal(), participants: [moi.id, destinataireId] };
      serveur.conversations.push(c);
    }
    return dtoConversation(c, moi);
  },
  async messages(id, page, taille) {
    await attente(150);
    const moi = courant();
    const c = serveur.conversations.find((x) => x.id === Number(id));
    if (!c) throw new ErreurApi(404, "Conversation introuvable");
    if (!c.participants.includes(moi.id)) throw new ErreurApi(403, "Vous n'avez pas accès à cette ressource.");
    const tous = serveur.messages.filter((m) => m.conversationId === c.id).sort((a, b) => b.id - a.id);
    return { page, size: taille, total: tous.length, messages: tous.slice(page * taille, (page + 1) * taille) };
  },
  async documents(page, taille) {
    await attente(150);
    courant();
    const tous = [...serveur.documents].sort((a, b) => b.id - a.id);
    return { page, size: taille, total: tous.length, documents: tous.slice(page * taille, (page + 1) * taille) };
  },
  async deposer(fichier, surProgression) {
    const moi = courant();
    for (let p = 0; p <= 100; p += 25) { surProgression && surProgression(p); await attente(120); }
    const d = {
      id: serveur.prochainId.document++, nomFichier: fichier.name, typeMime: fichier.type || "application/octet-stream",
      tailleOctets: fichier.size, dateDepot: maintenantLocal(), auteurId: moi.id, auteurNom: moi.nom,
    };
    serveur.documents.push(d);
    return d;
  },
  async telecharger(doc) {
    await attente(200);
    const { enregistrerFichier } = await import("./api.js");
    enregistrerFichier(new Blob([`Fichier de démonstration : ${doc.nomFichier}\n`], { type: "text/plain" }), doc.nomFichier);
  },
};

// Faux WebSocket : confirme les messages, simule des réponses, et permet de simuler une coupure du Wi-Fi.
let connexion = null;

export function creerSocket({ dernierId, surEtat, surEvenement }) {
  let ouvert = false;
  let voulu = false;
  let manques = []; // messages arrivés pendant la coupure

  const livrer = (evt) => { if (ouvert) surEvenement(evt); };

  function ouvrir() {
    ouvert = true;
    surEtat(true);
    // Le vrai serveur envoie ici les messages d'identifiant > dernierId reçus pendant l'absence.
    // Comme le vrai serveur : sans dernierId connu (première connexion), on ne pousse rien, l'historique vient de l'API REST.
    const vus = dernierId();
    const moi = store.utilisateur();
    if (vus > 0) serveur.messages
      .filter((m) => m.id > vus && m.auteurId !== moi.id && convsDe(moi.id).some((c) => c.id === m.conversationId))
      .forEach((m) => surEvenement({ type: "MESSAGE", message: m }));
    manques = [];
  }

  const api = {
    connecter() { voulu = true; setTimeout(ouvrir, 200); },
    fermer() { voulu = false; ouvert = false; },
    envoyer(msg) {
      if (!ouvert) return false;
      const moi = store.utilisateur();
      setTimeout(() => {
        const m = ajouterMessage({ idClient: msg.idClient, conversationId: msg.conversationId, auteurId: moi.id, contenu: msg.contenu, documentId: msg.documentId });
        livrer({ type: "ACK", idClient: m.idClient, id: m.id, dateEnvoi: m.dateEnvoi, statut: "ENVOYE" });
        const conv = serveur.conversations.find((c) => c.id === msg.conversationId);
        const autreId = conv.participants.find((i) => i !== moi.id);
        setTimeout(() => {
          const r = ajouterMessage({ idClient: uuid(), conversationId: conv.id, auteurId: autreId, contenu: REPONSES[Math.floor(Math.random() * REPONSES.length)] });
          livrer({ type: "MESSAGE", message: r });
        }, 1400);
      }, 250);
      return true;
    },
  };

  connexion = {
    coupure() {
      ouvert = false;
      surEtat(false);
      // Un message arrive pendant la coupure : il sera livré à la reconnexion.
      setTimeout(() => {
        const moi = store.utilisateur();
        const conv = convsDe(moi.id)[0];
        if (!conv) return;
        const autreId = conv.participants.find((i) => i !== moi.id);
        manques.push(ajouterMessage({ idClient: uuid(), conversationId: conv.id, auteurId: autreId, contenu: "Tu es toujours là ?" }));
      }, 2500);
    },
    reprise() { if (voulu) setTimeout(ouvrir, 400); },
  };
  return api;
}

/** Boutons de test affichés uniquement en mode mock. */
export function outilsDeTest() {
  const bouton = (texte, fn) => {
    const b = document.createElement("button");
    b.type = "button";
    b.className = "outil-test";
    b.textContent = texte;
    b.addEventListener("click", fn);
    return b;
  };
  const zone = document.createElement("div");
  zone.className = "outils-test";
  zone.append(
    bouton("Couper le Wi-Fi", () => connexion && connexion.coupure()),
    bouton("Rétablir", () => connexion && connexion.reprise()),
  );
  return zone;
}
