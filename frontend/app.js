"use strict";
const $ = (id) => document.getElementById(id);
let token = localStorage.getItem("token");
let moi = JSON.parse(localStorage.getItem("utilisateur") || "null");
let mode = "login", convs = [], convId = null, cache = {}, file = [];
let ws = null, delai = 1000, dernierId = 0, minuteur = null;

const uuid = () => (crypto.randomUUID ? crypto.randomUUID() :
  "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, c => { const r = Math.random() * 16 | 0; return (c === "x" ? r : (r & 3 | 8)).toString(16); }));
const heure = (d) => new Date(d).toLocaleString("fr-FR", { dateStyle: "short", timeStyle: "short" });
const taille = (o) => o > 1e6 ? (o / 1e6).toFixed(1) + " Mo" : Math.ceil(o / 1e3) + " Ko";
const clef = (n) => n + "_" + (moi ? moi.id : "");

function bandeau(txt) { const b = $("bandeau"); b.textContent = txt || ""; b.hidden = !txt; }

// ---------- REST ----------
async function api(chemin, opts = {}) {
  const h = Object.assign({}, opts.headers);
  if (token) h.Authorization = "Bearer " + token;
  if (opts.json) { h["Content-Type"] = "application/json"; opts.body = JSON.stringify(opts.json); }
  let rep;
  try { rep = await fetch(CONFIG.HTTP + chemin, { method: opts.method || "GET", headers: h, body: opts.body }); }
  catch (e) { throw { erreur: "Serveur injoignable. Vérifie le réseau et l'adresse du serveur." }; }
  if (rep.status === 401 && !chemin.startsWith("/api/auth/")) { deconnexion("Session expirée, reconnecte-toi."); throw { erreur: "Session expirée" }; }
  if (!rep.ok) {
    let c = {}; try { c = await rep.json(); } catch (e) {}
    throw { status: rep.status, erreur: c.erreur || "Erreur " + rep.status, champs: c.champs };
  }
  return rep;
}
const apiJson = async (c, o) => (await api(c, o)).json();

// ---------- Authentification ----------
function basculer(m) {
  mode = m;
  $("onglet-login").classList.toggle("actif", m === "login");
  $("onglet-register").classList.toggle("actif", m === "register");
  $("champs-inscription").hidden = m === "login";
  $("btn-auth").textContent = m === "login" ? "Se connecter" : "Créer mon compte";
  erreursAuth();
}
function erreursAuth(e) {
  $("erreur-auth").textContent = e ? e.erreur : "";
  document.querySelectorAll("small.err").forEach(s => s.textContent = (e && e.champs && e.champs[s.dataset.champ]) || "");
}
async function soumettreAuth() {
  erreursAuth();
  const id = $("f-identifiant").value.trim(), mdp = $("f-motDePasse").value;
  try {
    if (mode === "register") {
      await apiJson("/api/auth/register", { method: "POST", json: { identifiant: id, motDePasse: mdp,
        nom: $("f-nom").value.trim(), filiere: $("f-filiere").value.trim(), niveau: $("f-niveau").value.trim() } });
    }
    const r = await apiJson("/api/auth/login", { method: "POST", json: { identifiant: id, motDePasse: mdp } });
    token = r.token; moi = r.utilisateur;
    localStorage.setItem("token", token); localStorage.setItem("utilisateur", JSON.stringify(moi));
    demarrer();
  } catch (e) { erreursAuth(e); }
}
function deconnexion(msg) {
  token = null; moi = null; localStorage.removeItem("token"); localStorage.removeItem("utilisateur");
  if (ws) { ws.onclose = null; ws.close(); ws = null; }
  clearTimeout(minuteur);
  $("vue-chat").hidden = true; $("vue-auth").hidden = false;
  erreursAuth(msg ? { erreur: msg } : null);
}

// ---------- Démarrage ----------
async function demarrer() {
  $("vue-auth").hidden = true; $("vue-chat").hidden = false;
  $("moi").textContent = moi.nom;
  file = JSON.parse(localStorage.getItem(clef("file")) || "[]");
  dernierId = Number(localStorage.getItem(clef("dernierId")) || 0);
  try { await chargerConvs(); } catch (e) { bandeau(e.erreur); }
  const maxId = Math.max(0, ...convs.map(c => c.dernierMessage ? c.dernierMessage.id : 0));
  if (dernierId === 0) dernierId = maxId; // premier lancement : l'historique vient du REST
  majDernierId(0);
  connecter();
}
function majDernierId(id) {
  dernierId = Math.max(dernierId, id || 0);
  localStorage.setItem(clef("dernierId"), dernierId);
}
function sauverFile() { localStorage.setItem(clef("file"), JSON.stringify(file)); }

// ---------- Conversations ----------
async function chargerConvs() { convs = await apiJson("/api/conversations"); afficherConvs(); }
function afficherConvs() {
  const ul = $("liste"); ul.innerHTML = "";
  if (!convs.length) ul.innerHTML = "<li><small>Aucune discussion. Cherche une personne ci-dessus pour commencer.</small></li>";
  convs.forEach(c => {
    const li = document.createElement("li");
    const m = c.dernierMessage;
    li.innerHTML = "<strong></strong><small></small>";
    li.firstChild.textContent = c.interlocuteur.nom;
    li.lastChild.textContent = m ? (m.document ? "📎 " + m.document.nomFichier : m.contenu) : "Nouvelle discussion";
    li.onclick = () => ouvrirConv(c);
    ul.appendChild(li);
  });
}
async function chercherPersonnes(q) {
  if (!q.trim()) return afficherConvs();
  try {
    const users = await apiJson("/api/users?q=" + encodeURIComponent(q.trim()));
    const ul = $("liste"); ul.innerHTML = "";
    if (!users.length) ul.innerHTML = "<li><small>Personne trouvé avec ce nom.</small></li>";
    users.forEach(u => {
      const li = document.createElement("li");
      li.innerHTML = "<strong></strong><small></small>";
      li.firstChild.textContent = u.nom; li.lastChild.textContent = [u.filiere, u.niveau].filter(Boolean).join(" ");
      li.onclick = async () => {
        try {
          const c = await apiJson("/api/conversations", { method: "POST", json: { destinataireId: u.id } });
          $("recherche").value = "";
          if (!convs.some(x => x.id === c.id)) convs.unshift(c);
          afficherConvs(); ouvrirConv(c);
        } catch (e) { bandeau(e.erreur); }
      };
      ul.appendChild(li);
    });
  } catch (e) { bandeau(e.erreur); }
}
async function ouvrirConv(c) {
  convId = c.id; bandeau("");
  montrer("conv"); $("vue-chat").classList.add("conv-ouverte");
  $("titre-conv").textContent = c.interlocuteur.nom;
  $("saisie").hidden = false;
  try {
    const r = await apiJson(`/api/conversations/${c.id}/messages?page=0&size=50`);
    const hist = r.messages.slice().reverse(); // le serveur envoie le plus récent d'abord
    const attente = file.filter(m => m.conversationId === c.id);
    cache[c.id] = hist.concat(attente.filter(m => !hist.some(h => h.idClient === m.idClient)));
    hist.forEach(m => majDernierId(m.id));
  } catch (e) { cache[c.id] = []; bandeau(e.erreur); }
  afficherMessages();
}
function afficherMessages() {
  const zone = $("messages"); zone.innerHTML = "";
  (cache[convId] || []).forEach(m => {
    const d = document.createElement("div");
    d.className = "msg" + (m.auteurId === moi.id ? " moi" : "") + (m.statut === "EN_ATTENTE" ? " attente" : "") + (m.echec ? " echec" : "");
    const t = document.createElement("span"); t.textContent = m.contenu || ""; d.appendChild(t);
    if (m.document) {
      const a = document.createElement("a"); a.className = "pj";
      a.textContent = "📎 " + m.document.nomFichier + " (" + taille(m.document.tailleOctets) + ")";
      a.onclick = () => telecharger(m.document); d.appendChild(a);
    }
    const s = document.createElement("small");
    s.textContent = m.echec ? "Non envoyé : " + m.echec : m.statut === "EN_ATTENTE" ? "En attente de connexion…" : heure(m.dateEnvoi);
    d.appendChild(s); zone.appendChild(d);
  });
  zone.scrollTop = zone.scrollHeight;
}

// ---------- WebSocket ----------
function connecter() {
  if (!token) return;
  ws = new WebSocket(`ws://${CONFIG.WS}/ws?token=${encodeURIComponent(token)}&dernierId=${dernierId}`);
  ws.onopen = () => {
    delai = 1000; bandeau("");
    file.forEach(m => ws.send(JSON.stringify({ type: "MESSAGE", idClient: m.idClient,
      conversationId: m.conversationId, contenu: m.contenu, documentId: m.document ? m.document.id : null })));
  };
  ws.onmessage = (e) => {
    const m = JSON.parse(e.data);
    if (m.type === "ACK") recevoirAck(m);
    else if (m.type === "MESSAGE") recevoirMessage(m.message);
    else if (m.type === "ERREUR") {
      const x = file.find(f => f.idClient === m.idClient);
      if (x) { x.echec = m.message; file = file.filter(f => f !== x); sauverFile(); afficherMessages(); }
      bandeau(m.message);
    }
  };
  ws.onclose = () => {
    if (!token) return;
    bandeau("Connexion perdue, nouvelle tentative…");
    minuteur = setTimeout(connecter, delai); delai = Math.min(delai * 2, 30000);
  };
}
function recevoirAck(a) {
  file = file.filter(f => f.idClient !== a.idClient); sauverFile();
  Object.values(cache).forEach(l => l.forEach(m => {
    if (m.idClient === a.idClient) { m.id = a.id; m.dateEnvoi = a.dateEnvoi; m.statut = a.statut; }
  }));
  majDernierId(a.id); afficherMessages();
  chargerConvs().catch(() => {});
}
function recevoirMessage(m) {
  const l = cache[m.conversationId];
  if (l && !l.some(x => x.id === m.id)) { l.push(m); if (m.conversationId === convId) afficherMessages(); }
  majDernierId(m.id);
  chargerConvs().catch(() => {});
}
function envoyer(contenu, document) {
  if (!convId || (!contenu && !document)) return;
  const m = { idClient: uuid(), conversationId: convId, auteurId: moi.id, contenu, document: document || null,
    statut: "EN_ATTENTE", dateEnvoi: new Date().toISOString() };
  file.push(m); sauverFile(); (cache[convId] = cache[convId] || []).push(m); afficherMessages();
  if (ws && ws.readyState === WebSocket.OPEN)
    ws.send(JSON.stringify({ type: "MESSAGE", idClient: m.idClient, conversationId: convId, contenu, documentId: document ? document.id : null }));
}

// ---------- Documents ----------
async function deposer(input) {
  const f = input.files[0]; input.value = "";
  if (!f) return null;
  if (f.size > 20 * 1024 * 1024) { bandeau("Fichier trop volumineux (20 Mo maximum)."); return null; }
  const fd = new FormData(); fd.append("fichier", f); // pas de Content-Type : le navigateur l'ajoute
  try { return await apiJson("/api/documents", { method: "POST", body: fd }); }
  catch (e) { bandeau(e.status === 415 ? "Type de fichier refusé." : e.erreur); return null; }
}
async function telecharger(doc) {
  try {
    const rep = await api(`/api/documents/${doc.id}/download`);
    const url = URL.createObjectURL(await rep.blob());
    const a = document.createElement("a"); a.href = url; a.download = doc.nomFichier; a.click();
    URL.revokeObjectURL(url);
  } catch (e) { bandeau(e.erreur); }
}
async function chargerBiblio() {
  try {
    const r = await apiJson("/api/documents?page=0&size=20");
    const ul = $("liste-docs"); ul.innerHTML = "";
    if (!r.documents.length) ul.innerHTML = "<li><small>Aucun document pour le moment.</small></li>";
    r.documents.forEach(d => {
      const li = document.createElement("li"); li.innerHTML = "<strong></strong><small></small>";
      li.firstChild.textContent = d.nomFichier;
      li.lastChild.textContent = d.auteurNom + " · " + taille(d.tailleOctets) + " · " + heure(d.dateDepot);
      li.onclick = () => telecharger(d); ul.appendChild(li);
    });
  } catch (e) { bandeau(e.erreur); }
}

// ---------- Interface ----------
function montrer(v) {
  const doc = v === "doc";
  $("onglet-conv").classList.toggle("actif", !doc); $("onglet-doc").classList.toggle("actif", doc);
  $("messages").hidden = doc; $("zone-docs").hidden = !doc;
  $("saisie").hidden = doc || !convId;
  $("liste").hidden = doc; $("recherche").hidden = doc;
  if (doc) { $("titre-conv").textContent = "Bibliothèque de documents"; chargerBiblio(); }
}
$("onglet-login").onclick = () => basculer("login");
$("onglet-register").onclick = () => basculer("register");
$("btn-auth").onclick = soumettreAuth;
$("f-motDePasse").onkeydown = (e) => { if (e.key === "Enter") soumettreAuth(); };
$("btn-deco").onclick = () => deconnexion();
$("onglet-conv").onclick = () => montrer("conv");
$("onglet-doc").onclick = () => { montrer("doc"); $("vue-chat").classList.add("conv-ouverte"); };
$("btn-retour").onclick = () => $("vue-chat").classList.remove("conv-ouverte");
$("recherche").oninput = (e) => chercherPersonnes(e.target.value);
$("btn-envoyer").onclick = () => { const t = $("texte").value.trim(); if (t) { envoyer(t, null); $("texte").value = ""; } };
$("texte").onkeydown = (e) => { if (e.key === "Enter") $("btn-envoyer").click(); };
$("fichier").onchange = async (e) => { const d = await deposer(e.target); if (d) envoyer("", d); };
$("fichier-biblio").onchange = async (e) => { if (await deposer(e.target)) chargerBiblio(); };

if (token && moi) demarrer();
