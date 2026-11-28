// Application chatLocal : écrans, navigation et logique des messages (file d'attente, reconnexion, anti-doublon).

import { CONFIG, MOCK } from "./config.js";
import { api } from "./api.js";
import * as store from "./store.js";
import { creerSocket } from "./socket.js";
import { outilsDeTest } from "./mock.js";
import {
  h, icone, logo, heure, jour, heureOuJour, cleJour, maintenantLocal, taille, extension, avatar, uuid, delaiAvant, toast,
} from "./ui.js";

const racine = document.getElementById("app");
const bandeau = document.getElementById("bandeau");

const etat = {
  user: store.utilisateur(),
  socketOuvert: false,
  ecran: null,
  conversations: [],
  nonLus: new Set(),
  chat: null,
};
let socket = null;

/* ======================================================================
   Temps réel : connexion, file d'attente, réception
   ====================================================================== */

function demarrerSocket() {
  if (socket) return;
  socket = creerSocket({
    jeton: store.jeton,
    dernierId: store.dernierId,
    surEtat(ouvert) {
      etat.socketOuvert = ouvert;
      majBandeau();
      if (ouvert) viderFile(); // à la reconnexion : renvoi des messages restés en attente
    },
    surEvenement: traiterEvenement,
  });
  socket.connecter();
}

function arreterSocket() {
  if (socket) socket.fermer();
  socket = null;
  etat.socketOuvert = false;
  majBandeau();
}

function majBandeau() {
  const coupe = socket && !etat.socketOuvert;
  if (!coupe) { bandeau.hidden = true; return; }
  const n = store.file().filter((m) => !m.echec).length;
  bandeau.hidden = false;
  bandeau.textContent = "Connexion perdue, nouvelle tentative en cours." + (n ? ` ${n} message${n > 1 ? "s" : ""} en attente d'envoi.` : "");
}

/** Envoie tous les messages de la file. Le serveur ignore ceux qu'il a déjà enregistrés (même idClient). */
function viderFile() {
  if (!socket) return;
  for (const m of store.file()) {
    if (m.echec) continue;
    socket.envoyer({ type: "MESSAGE", idClient: m.idClient, conversationId: m.conversationId, contenu: m.contenu, documentId: m.documentId || null });
  }
}

function traiterEvenement(evt) {
  if (evt.type === "ACK") confirmer(evt);
  else if (evt.type === "MESSAGE") recevoir(evt.message);
  else if (evt.type === "ERREUR") echouer(evt);
}

function confirmer(evt) {
  const file = store.file();
  const item = file.find((m) => m.idClient === evt.idClient);
  store.definirFile(file.filter((m) => m.idClient !== evt.idClient));
  store.noterId(evt.id);
  majBandeau();
  if (!item) return; // confirmation déjà traitée
  const c = etat.chat;
  if (c && c.conv.id === item.conversationId && !c.messages.some((m) => m.idClient === evt.idClient)) {
    c.messages.push({
      id: evt.id, idClient: item.idClient, conversationId: item.conversationId, auteurId: etat.user.id,
      contenu: item.contenu, dateEnvoi: evt.dateEnvoi, statut: "ENVOYE", document: item.document || null,
    });
  }
  rafraichir();
}

function recevoir(m) {
  store.noterId(m.id);
  const file = store.file();
  if (file.some((x) => x.idClient === m.idClient)) store.definirFile(file.filter((x) => x.idClient !== m.idClient));
  const c = etat.chat;
  if (c && c.conv.id === m.conversationId) {
    if (!c.messages.some((x) => x.id === m.id || x.idClient === m.idClient)) c.messages.push(m);
  } else if (m.auteurId !== (etat.user && etat.user.id)) {
    etat.nonLus.add(m.conversationId);
  }
  rafraichir();
}

function echouer(evt) {
  const file = store.file().map((m) => (m.idClient === evt.idClient ? { ...m, echec: true } : m));
  store.definirFile(file);
  majBandeau();
  toast(evt.message || "Le message n'a pas pu être envoyé.", true);
  rafraichir();
}

function reessayer(idClient) {
  store.definirFile(store.file().map((m) => (m.idClient === idClient ? { ...m, echec: false } : m)));
  rafraichir();
  viderFile();
}

function rafraichir() {
  if (etat.ecran === "chat") rendreFil(false);
  else if (etat.ecran === "conversations") chargerConversations();
}

/* ======================================================================
   Briques d'interface
   ====================================================================== */

function afficher(classe, ...noeuds) {
  racine.className = classe || "";
  racine.replaceChildren(...noeuds);
}

function enteteTitre(titre, ...actions) {
  return h("header", { class: "entete" }, logo(26), h("h1", {}, titre), ...actions);
}

function enteteRetour(titre, retour) {
  return h("header", { class: "entete" },
    h("button", { class: "btn-icone", type: "button", "aria-label": "Retour", onclick: () => aller(retour) }, icone("retour")),
    h("h1", {}, titre));
}

function boutonDeconnexion() {
  return h("button", { class: "btn-icone", type: "button", "aria-label": "Se déconnecter", title: "Se déconnecter", onclick: deconnexion }, icone("quitter"));
}

function onglets(actif) {
  const lien = (href, ic, texte, courant) =>
    h("a", { class: "onglet", href, "aria-current": courant ? "page" : null }, icone(ic, 22), h("span", { class: "texte" }, texte));
  return h("nav", { class: "onglets", "aria-label": "Navigation principale" },
    lien("#/conversations", "discussions", "Discussions", actif === "discussions"),
    lien("#/documents", "dossier", "Documents", actif === "documents"));
}

function champ(libelle, input, aide) {
  const erreur = h("div", { class: "erreur-champ", role: "alert", hidden: true });
  const el = h("div", { class: "champ" }, h("label", { for: input.id }, libelle), input, aide ? h("div", { class: "aide" }, aide) : null, erreur);
  return {
    el,
    erreur(texte) { el.classList.toggle("invalide", !!texte); erreur.hidden = !texte; erreur.textContent = texte || ""; },
  };
}

function afficherErreur(zone, texte) { zone.textContent = texte; zone.hidden = false; }

function aller(hash) {
  if (location.hash === hash) router();
  else location.hash = hash;
}

function deconnexion() {
  arreterSocket();
  store.fermerSession();
  etat.user = null;
  etat.nonLus.clear();
  aller("#/connexion");
}

async function ouvrirSession(reponse) {
  store.ouvrirSession(reponse.token, reponse.utilisateur);
  etat.user = reponse.utilisateur;
  aller("#/conversations");
}

async function telecharger(doc) {
  try { await api.telecharger(doc); } catch (e) { toast(e.message, true); }
}

function verifierFichier(fichier) {
  const ext = extension(fichier.name);
  if (!CONFIG.EXTENSIONS_ACCEPTEES.includes(ext)) return "Ce type de fichier n'est pas accepté. Formats : " + CONFIG.EXTENSIONS_ACCEPTEES.join(", ") + ".";
  if (fichier.size > CONFIG.TAILLE_MAX_FICHIER) return `Le fichier dépasse ${taille(CONFIG.TAILLE_MAX_FICHIER)}.`;
  return null;
}

const ACCEPT = CONFIG.EXTENSIONS_ACCEPTEES.map((e) => "." + e).join(",");

/* ======================================================================
   Écrans : connexion et inscription
   ====================================================================== */

function ecranConnexion() {
  etat.ecran = "connexion";
  const erreur = h("div", { class: "message-erreur", role: "alert", hidden: true });
  const id = h("input", { id: "identifiant", autocomplete: "username", autocapitalize: "none", spellcheck: "false" });
  const mdp = h("input", { id: "mdp", type: "password", autocomplete: "current-password" });
  const bouton = h("button", { class: "btn", type: "submit" }, "Se connecter");

  const form = h("form", {
    class: "formulaire", novalidate: true,
    async onsubmit(e) {
      e.preventDefault();
      erreur.hidden = true;
      if (!id.value.trim() || !mdp.value) return afficherErreur(erreur, "Saisissez votre identifiant et votre mot de passe.");
      bouton.disabled = true;
      bouton.textContent = "Connexion en cours";
      try {
        await ouvrirSession(await api.connecter(id.value.trim(), mdp.value));
      } catch (err) {
        afficherErreur(erreur, err.message);
        bouton.disabled = false;
        bouton.textContent = "Se connecter";
      }
    },
  }, champ("Identifiant", id).el, champ("Mot de passe", mdp).el, erreur, bouton);

  afficher("", h("div", { class: "page-auth" },
    h("div", { class: "marque" }, logo(36), h("span", { class: "nom" }, "chatLocal")),
    h("p", { class: "accroche" }, "Discutez et partagez vos cours sur le réseau de l'établissement, sans Internet."),
    form,
    h("p", { class: "lien-auth" }, "Pas encore de compte ? ", h("a", { href: "#/inscription" }, "Créer un compte"))));
  id.focus();
}

function ecranInscription() {
  etat.ecran = "inscription";
  const erreur = h("div", { class: "message-erreur", role: "alert", hidden: true });
  const id = h("input", { id: "i-id", autocomplete: "username", autocapitalize: "none", spellcheck: "false" });
  const nom = h("input", { id: "i-nom", autocomplete: "name" });
  const filiere = h("input", { id: "i-filiere", placeholder: "Ex. GSI, Réseaux" });
  const niveau = h("select", { id: "i-niveau" }, ["L1", "L2", "L3", "M1", "M2"].map((n) => h("option", { value: n }, n)));
  const mdp = h("input", { id: "i-mdp", type: "password", autocomplete: "new-password" });
  const conf = h("input", { id: "i-conf", type: "password", autocomplete: "new-password" });
  const bouton = h("button", { class: "btn", type: "submit" }, "Créer mon compte");

  const f = {
    identifiant: champ("Identifiant", id, "3 caractères minimum. Sert à vous connecter."),
    nom: champ("Nom complet", nom),
    filiere: champ("Filière", filiere),
    niveau: champ("Niveau", niveau),
    motDePasse: champ("Mot de passe", mdp, "8 caractères minimum."),
    conf: champ("Confirmer le mot de passe", conf),
  };

  const form = h("form", {
    class: "formulaire", novalidate: true,
    async onsubmit(e) {
      e.preventDefault();
      erreur.hidden = true;
      Object.values(f).forEach((x) => x.erreur(""));
      let ok = true;
      const exiger = (cond, cle, msg) => { if (!cond) { f[cle].erreur(msg); ok = false; } };
      exiger(id.value.trim().length >= 3, "identifiant", "Au moins 3 caractères.");
      exiger(nom.value.trim().length > 0, "nom", "Indiquez votre nom.");
      exiger(mdp.value.length >= 8, "motDePasse", "Au moins 8 caractères.");
      exiger(conf.value === mdp.value, "conf", "Les deux mots de passe sont différents.");
      if (!ok) return;

      bouton.disabled = true;
      bouton.textContent = "Création en cours";
      try {
        await api.inscrire({ identifiant: id.value.trim(), motDePasse: mdp.value, nom: nom.value.trim(), filiere: filiere.value.trim(), niveau: niveau.value });
        await ouvrirSession(await api.connecter(id.value.trim(), mdp.value));
      } catch (err) {
        let affiche = false;
        for (const [cle, msg] of Object.entries(err.champs || {})) if (f[cle]) { f[cle].erreur(msg); affiche = true; }
        if (err.status === 409) { f.identifiant.erreur("Cet identifiant est déjà utilisé."); affiche = true; }
        if (!affiche) afficherErreur(erreur, err.message);
        bouton.disabled = false;
        bouton.textContent = "Créer mon compte";
      }
    },
  }, f.identifiant.el, f.nom.el, h("div", { class: "rang" }, f.filiere.el, f.niveau.el), f.motDePasse.el, f.conf.el, erreur, bouton);

  afficher("", h("div", { class: "page-auth" },
    h("div", { class: "marque" }, logo(36), h("span", { class: "nom" }, "chatLocal")),
    h("p", { class: "accroche" }, "Créez votre compte pour écrire à vos camarades et retrouver les documents du cours."),
    form,
    h("p", { class: "lien-auth" }, "Déjà un compte ? ", h("a", { href: "#/connexion" }, "Se connecter"))));
  id.focus();
}

/* ======================================================================
   Écran : liste des discussions
   ====================================================================== */

let zoneConversations = null;

async function ecranConversations() {
  etat.ecran = "conversations";
  etat.chat = null;
  zoneConversations = h("div", { class: "contenu" }, h("div", { class: "vide" }, "Chargement des discussions"));
  afficher("",
    enteteTitre("Discussions", boutonDeconnexion()),
    zoneConversations,
    h("button", { class: "bouton-flottant", type: "button", onclick: () => aller("#/nouvelle") }, icone("plus"), "Nouvelle discussion"),
    onglets("discussions"));
  await chargerConversations();
}

function apercu(m) {
  if (!m) return "Aucun message";
  const texte = m.contenu || (m.document ? "Document : " + m.document.nomFichier : "");
  return (m.auteurId === etat.user.id ? "Vous : " : "") + texte;
}

async function chargerConversations() {
  try {
    etat.conversations = await api.conversations();
  } catch (e) {
    if (etat.ecran === "conversations" && zoneConversations) zoneConversations.replaceChildren(h("div", { class: "vide" }, h("p", {}, e.message), h("button", { class: "btn secondaire", onclick: chargerConversations }, "Réessayer")));
    return;
  }
  // Le dernier message de chaque discussion compte comme "déjà vu" pour la reconnexion (l'historique vient de l'API REST).
  etat.conversations.forEach((c) => c.dernierMessage && store.noterId(c.dernierMessage.id));
  if (etat.ecran !== "conversations" || !zoneConversations) return;
  if (!etat.conversations.length) {
    zoneConversations.replaceChildren(h("div", { class: "vide" },
      h("p", {}, "Aucune discussion pour l'instant. Choisissez un camarade pour écrire le premier message."),
      h("button", { class: "btn", onclick: () => aller("#/nouvelle") }, "Nouvelle discussion")));
    return;
  }
  zoneConversations.replaceChildren(h("ul", { class: "liste" }, etat.conversations.map((c) => {
    const dm = c.dernierMessage;
    return h("li", {}, h("button", { class: "ligne" + (etat.nonLus.has(c.id) ? " non-lu" : ""), type: "button", onclick: () => aller("#/chat/" + c.id) },
      avatar(c.interlocuteur.nom),
      h("span", { class: "corps" },
        h("span", { class: "haut" }, h("span", { class: "nom" }, c.interlocuteur.nom), h("span", { class: "quand" }, dm ? heureOuJour(dm.dateEnvoi) : "")),
        h("span", { class: "apercu" }, apercu(dm)))));
  })));
}

/* ======================================================================
   Écran : nouvelle discussion
   ====================================================================== */

async function ecranNouvelle() {
  etat.ecran = "nouvelle";
  const liste = h("div", { class: "contenu" });
  const recherche = h("input", { type: "search", placeholder: "Rechercher par nom", autocomplete: "off", "aria-label": "Rechercher un utilisateur" });

  async function charger(q) {
    try {
      const gens = await api.utilisateurs(q);
      if (etat.ecran !== "nouvelle") return;
      if (!gens.length) { liste.replaceChildren(h("div", { class: "vide" }, h("p", {}, q ? "Aucun utilisateur ne correspond à cette recherche." : "Aucun autre utilisateur pour l'instant."))); return; }
      liste.replaceChildren(h("ul", { class: "liste" }, gens.map((u) =>
        h("li", {}, h("button", {
          class: "ligne", type: "button",
          async onclick() {
            try { const c = await api.ouvrirConversation(u.id); aller("#/chat/" + c.id); } catch (e) { toast(e.message, true); }
          },
        }, avatar(u.nom), h("span", { class: "corps" },
          h("span", { class: "haut" }, h("span", { class: "nom" }, u.nom)),
          h("span", { class: "apercu" }, [u.filiere, u.niveau].filter(Boolean).join(", ")))))))); 
    } catch (e) {
      liste.replaceChildren(h("div", { class: "vide" }, h("p", {}, e.message)));
    }
  }
  recherche.addEventListener("input", delaiAvant(() => charger(recherche.value), 250));
  afficher("", enteteRetour("Nouvelle discussion", "#/conversations"), h("div", { class: "barre-recherche" }, recherche), liste);
  await charger("");
}

/* ======================================================================
   Écran : chat
   ====================================================================== */

async function ecranChat(id) {
  etat.ecran = "chat";
  etat.chat = null;
  afficher("ecran-chat", enteteRetour("Discussion", "#/conversations"), h("div", { class: "fil" }, h("div", { class: "vide" }, "Chargement des messages")));
  try {
    let conv = etat.conversations.find((c) => c.id === Number(id));
    if (!conv) {
      etat.conversations = await api.conversations();
      conv = etat.conversations.find((c) => c.id === Number(id));
    }
    if (!conv) { toast("Discussion introuvable.", true); return aller("#/conversations"); }
    const page = await api.messages(conv.id, 0, CONFIG.TAILLE_PAGE_MESSAGES);
    if (etat.ecran !== "chat") return;
    const messages = [...page.messages].reverse();
    messages.forEach((m) => store.noterId(m.id));
    etat.chat = { conv, messages, page: 0, total: page.total, pj: null };
    etat.nonLus.delete(conv.id);
    construireChat();
  } catch (e) {
    toast(e.message, true);
    aller("#/conversations");
  }
}

function construireChat() {
  const c = etat.chat;
  const champSaisie = h("textarea", { rows: 1, placeholder: "Écrire un message", "aria-label": "Message", enterkeyhint: "send" });
  const zonePj = h("div", {});
  const boutonEnvoi = h("button", { class: "btn-envoi", type: "button", "aria-label": "Envoyer", disabled: true }, icone("envoyer", 22));
  const entree = h("input", { type: "file", hidden: true, accept: ACCEPT });

  const entete = h("header", { class: "entete" },
    h("button", { class: "btn-icone", type: "button", "aria-label": "Retour", onclick: () => aller("#/conversations") }, icone("retour")),
    avatar(c.conv.interlocuteur.nom, true),
    h("div", { class: "titre-chat" }, h("strong", {}, c.conv.interlocuteur.nom)));

  function majEnvoi() {
    const pret = (champSaisie.value.trim().length > 0 || (c.pj && c.pj.doc)) && !(c.pj && c.pj.enCours);
    boutonEnvoi.disabled = !pret;
  }

  function majPj() {
    const p = c.pj;
    if (!p) { zonePj.replaceChildren(); majEnvoi(); return; }
    const etatTxt = p.erreur ? p.erreur : p.enCours ? `Envoi en cours, ${p.progression} %` : taille(p.taille);
    zonePj.replaceChildren(h("div", { class: "chip-fichier" + (p.erreur ? " erreur" : "") },
      icone("fichier", 18),
      h("span", { class: "nom" }, p.nom),
      h("span", {}, etatTxt),
      h("button", { class: "btn-icone", type: "button", style: "width:32px;height:32px", "aria-label": "Retirer le fichier", onclick: () => { c.pj = null; majPj(); } }, icone("fermer", 16)),
      p.enCours ? h("div", { class: "progression" }, h("i", { style: `width:${p.progression}%` })) : null));
    majEnvoi();
  }

  async function choisirFichier() {
    const fichier = entree.files[0];
    entree.value = "";
    if (!fichier) return;
    const probleme = verifierFichier(fichier);
    if (probleme) return toast(probleme, true);
    const p = { nom: fichier.name, taille: fichier.size, progression: 0, enCours: true, doc: null, erreur: null };
    c.pj = p;
    majPj();
    try {
      p.doc = await api.deposer(fichier, (pc) => { p.progression = pc; if (c.pj === p) majPj(); });
    } catch (e) {
      p.erreur = e.message;
    }
    p.enCours = false;
    if (c.pj === p) majPj();
  }

  function envoyer() {
    const texte = champSaisie.value.trim();
    const doc = c.pj && c.pj.doc;
    if (!texte && !doc) return;
    if (c.pj && c.pj.enCours) return;
    const message = {
      idClient: uuid(), conversationId: c.conv.id, contenu: texte, documentId: doc ? doc.id : null,
      document: doc ? { id: doc.id, nomFichier: doc.nomFichier, typeMime: doc.typeMime, tailleOctets: doc.tailleOctets } : null,
      date: maintenantLocal(),
    };
    store.definirFile([...store.file(), message]);
    champSaisie.value = "";
    champSaisie.style.height = "auto";
    c.pj = null;
    majPj();
    rendreFil(true);
    majBandeau();
    viderFile();
    champSaisie.focus();
  }

  champSaisie.addEventListener("input", () => {
    champSaisie.style.height = "auto";
    champSaisie.style.height = Math.min(champSaisie.scrollHeight, 120) + "px";
    majEnvoi();
  });
  champSaisie.addEventListener("keydown", (e) => {
    // Sur ordinateur, Entrée envoie (Maj+Entrée = nouvelle ligne). Sur téléphone, Entrée passe à la ligne.
    if (e.key === "Enter" && !e.shiftKey && window.matchMedia("(min-width: 760px)").matches) { e.preventDefault(); envoyer(); }
  });
  boutonEnvoi.addEventListener("click", envoyer);
  entree.addEventListener("change", choisirFichier);

  const composeur = h("div", { class: "composeur" }, zonePj,
    h("div", { class: "ligne-saisie" },
      h("button", { class: "btn-icone", type: "button", "aria-label": "Joindre un document", onclick: () => entree.click() }, icone("piece", 22)),
      champSaisie, boutonEnvoi, entree));

  afficher("ecran-chat", entete, h("div", { class: "fil", id: "fil" }), composeur);
  rendreFil(true);
}

function bulle(m) {
  const moi = m.auteurId === etat.user.id;
  const echec = m.statut === "ECHEC";
  const parties = [];
  if (m.document) {
    parties.push(h("button", { class: "piece", type: "button", "aria-label": "Télécharger " + m.document.nomFichier, onclick: () => telecharger(m.document) },
      icone("fichier", 22),
      h("span", { class: "infos" }, h("strong", {}, m.document.nomFichier), h("span", {}, taille(m.document.tailleOctets))),
      icone("telecharger")));
  }
  if (m.contenu) parties.push(h("div", { class: "texte" }, m.contenu));

  let statut = null;
  if (moi) {
    if (echec) statut = h("button", { class: "reessayer", type: "button", onclick: () => reessayer(m.idClient) }, "Non envoyé, réessayer");
    else if (m.statut === "EN_ATTENTE") statut = h("span", { class: "statut", title: "En attente d'envoi" }, icone("horloge", 14), " En attente");
    else statut = h("span", { class: "statut", title: "Envoyé" }, icone("coche", 14));
  }
  return h("div", { class: "rangee" + (moi ? " moi" : "") },
    h("div", { class: "bulle" + (echec ? " echec" : "") }, parties, h("div", { class: "meta" }, heure(m.dateEnvoi), statut)));
}

function rendreFil(versLeBas) {
  const c = etat.chat;
  const fil = document.getElementById("fil");
  if (!c || !fil) return;
  const presDuBas = fil.scrollHeight - fil.scrollTop - fil.clientHeight < 120;

  const confirmes = [...c.messages].sort((a, b) => a.id - b.id);
  const connus = new Set(confirmes.map((m) => m.idClient));
  const enAttente = store.file()
    .filter((m) => m.conversationId === c.conv.id && !connus.has(m.idClient))
    .map((m) => ({ idClient: m.idClient, conversationId: m.conversationId, auteurId: etat.user.id, contenu: m.contenu, dateEnvoi: m.date, statut: m.echec ? "ECHEC" : "EN_ATTENTE", document: m.document || null }));

  const noeuds = [];
  if ((c.page + 1) * CONFIG.TAILLE_PAGE_MESSAGES < c.total) {
    noeuds.push(h("button", { class: "btn secondaire petit plus-ancien", type: "button", onclick: chargerPlusAncien }, "Voir les messages plus anciens"));
  }
  let precedent = "";
  const tous = [...confirmes, ...enAttente];
  for (const m of tous) {
    const k = cleJour(m.dateEnvoi);
    if (k !== precedent) { noeuds.push(h("div", { class: "jour-sep" }, h("span", {}, jour(m.dateEnvoi)))); precedent = k; }
    noeuds.push(bulle(m));
  }
  if (!tous.length) noeuds.push(h("div", { class: "vide" }, h("p", {}, "Aucun message. Écrivez le premier.")));

  fil.replaceChildren(...noeuds);
  if (versLeBas || presDuBas) fil.scrollTop = fil.scrollHeight;
}

async function chargerPlusAncien() {
  const c = etat.chat;
  const fil = document.getElementById("fil");
  try {
    const page = await api.messages(c.conv.id, c.page + 1, CONFIG.TAILLE_PAGE_MESSAGES);
    c.page += 1;
    c.total = page.total;
    const connus = new Set(c.messages.map((m) => m.id));
    c.messages.push(...page.messages.filter((m) => !connus.has(m.id)));
    const avant = fil.scrollHeight;
    rendreFil(false);
    fil.scrollTop = fil.scrollHeight - avant; // garde la position de lecture
  } catch (e) {
    toast(e.message, true);
  }
}

/* ======================================================================
   Écran : bibliothèque de documents
   ====================================================================== */

async function ecranDocuments() {
  etat.ecran = "documents";
  etat.chat = null;
  const zone = h("div", { class: "contenu" }, h("div", { class: "vide" }, "Chargement des documents"));
  const depot = h("div", { class: "depot-en-cours", hidden: true });
  const entree = h("input", { type: "file", hidden: true, accept: ACCEPT });
  const etatListe = { page: 0, total: 0, docs: [] };

  function rendre() {
    if (etat.ecran !== "documents") return;
    if (!etatListe.docs.length) {
      zone.replaceChildren(h("div", { class: "vide" }, h("p", {}, "Aucun document pour l'instant. Déposez le premier cours ou TD pour le partager."), h("button", { class: "btn", onclick: () => entree.click() }, "Déposer un document")));
      return;
    }
    zone.replaceChildren(
      h("div", {}, etatListe.docs.map((d) => h("div", { class: "doc" },
        h("span", { class: "type", "aria-hidden": "true" }, extension(d.nomFichier).slice(0, 4).toUpperCase()),
        h("div", { class: "corps" },
          h("div", { class: "nom", title: d.nomFichier }, d.nomFichier),
          h("div", { class: "details" }, taille(d.tailleOctets) + ", " + jour(d.dateDepot) + (d.auteurNom ? ", par " + d.auteurNom : ""))),
        h("button", { class: "btn secondaire petit", type: "button", "aria-label": "Télécharger " + d.nomFichier, onclick: () => telecharger(d) }, icone("telecharger", 18), "Télécharger")))),
      ...((etatListe.page + 1) * CONFIG.TAILLE_PAGE_DOCUMENTS < etatListe.total
        ? [h("div", { class: "pied-liste" }, h("button", { class: "btn secondaire", type: "button", onclick: plus }, "Afficher plus de documents"))]
        : []));
  }

  async function charger(page) {
    try {
      const r = await api.documents(page, CONFIG.TAILLE_PAGE_DOCUMENTS);
      etatListe.page = page;
      etatListe.total = r.total;
      etatListe.docs = page === 0 ? r.documents : [...etatListe.docs, ...r.documents];
      rendre();
    } catch (e) {
      zone.replaceChildren(h("div", { class: "vide" }, h("p", {}, e.message), h("button", { class: "btn secondaire", onclick: () => charger(0) }, "Réessayer")));
    }
  }
  const plus = () => charger(etatListe.page + 1);

  entree.addEventListener("change", async () => {
    const fichier = entree.files[0];
    entree.value = "";
    if (!fichier) return;
    const probleme = verifierFichier(fichier);
    if (probleme) return toast(probleme, true);
    depot.hidden = false;
    depot.textContent = `Envoi de ${fichier.name}`;
    try {
      await api.deposer(fichier, (p) => { depot.textContent = `Envoi de ${fichier.name}, ${p} %`; });
      toast("Document déposé.");
      await charger(0);
    } catch (e) {
      toast(e.message, true);
    }
    depot.hidden = true;
  });

  afficher("",
    enteteTitre("Documents",
      h("button", { class: "btn petit", type: "button", onclick: () => entree.click() }, icone("plus", 18), "Déposer"),
      boutonDeconnexion()),
    depot, zone, entree, onglets("documents"));
  await charger(0);
}

/* ======================================================================
   Navigation
   ====================================================================== */

function router() {
  const [, page, argument] = location.hash.split("/");
  const connecte = !!store.jeton();
  const publiques = ["connexion", "inscription"];

  if (!connecte && !publiques.includes(page)) return aller("#/connexion");
  if (connecte && (!page || publiques.includes(page))) return aller("#/conversations");
  if (connecte) { etat.user = etat.user || store.utilisateur(); demarrerSocket(); }

  switch (page) {
    case "inscription": return ecranInscription();
    case "conversations": return ecranConversations();
    case "nouvelle": return ecranNouvelle();
    case "chat": return ecranChat(argument);
    case "documents": return ecranDocuments();
    default: return ecranConnexion();
  }
}

window.addEventListener("hashchange", router);
window.addEventListener("session-expiree", () => {
  arreterSocket();
  etat.user = null;
  toast("Votre session a expiré. Reconnectez-vous.", true);
  aller("#/connexion");
});

if (MOCK) {
  document.body.classList.add("mock");
  document.body.prepend(outilsDeTest());
}
router();
