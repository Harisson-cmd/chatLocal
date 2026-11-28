// Petits outils d'affichage. Le texte venant des utilisateurs passe toujours par des noeuds texte
// (jamais par innerHTML) pour éviter l'injection de code.

/** Crée un élément : h("button", { class: "x", onclick: fn }, "Texte", autreElement) */
export function h(balise, attributs, ...enfants) {
  const el = document.createElement(balise);
  for (const [cle, val] of Object.entries(attributs || {})) {
    if (val === null || val === undefined || val === false) continue;
    if (cle === "class") el.className = val;
    else if (cle.startsWith("on")) el.addEventListener(cle.slice(2), val);
    else el.setAttribute(cle, val === true ? "" : val);
  }
  for (const e of enfants.flat()) {
    if (e === null || e === undefined || e === false) continue;
    el.append(e.nodeType ? e : document.createTextNode(String(e)));
  }
  return el;
}

const ICONES = {
  envoyer: '<path d="M3 11.5 20 4l-6.5 16-3-6.5z"/><path d="m10.5 13.5 4-4"/>',
  piece: '<path d="M20 11.5 12 19.5a5 5 0 0 1-7-7l8.5-8.5a3.3 3.3 0 0 1 4.7 4.7l-8.5 8.5a1.7 1.7 0 0 1-2.4-2.4l7.5-7.5"/>',
  retour: '<path d="M15 5 8 12l7 7"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  recherche: '<circle cx="11" cy="11" r="6.5"/><path d="m16 16 4.5 4.5"/>',
  telecharger: '<path d="M12 4v11m0 0-4-4m4 4 4-4M5 20h14"/>',
  fichier: '<path d="M7 3h7l5 5v13H7z"/><path d="M14 3v5h5"/>',
  horloge: '<circle cx="12" cy="12" r="8"/><path d="M12 8v4l3 2"/>',
  coche: '<path d="m5 12.5 4.5 4.5L19 7.5"/>',
  quitter: '<path d="M10 4H5v16h5M15 8l4 4-4 4M19 12H9"/>',
  fermer: '<path d="m6 6 12 12M18 6 6 18"/>',
  discussions: '<path d="M4 5h16v11H10l-4 3.5V16H4z"/>',
  dossier: '<path d="M4 6h6l2 2h8v11H4z"/>',
};

export function icone(nom, taille = 20) {
  const s = document.createElement("span");
  s.className = "icone";
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<svg viewBox="0 0 24 24" width="${taille}" height="${taille}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">${ICONES[nom] || ""}</svg>`;
  return s;
}

/** Logo : une page de cahier avec un passage surligné. */
export function logo(taille = 28) {
  const s = document.createElement("span");
  s.className = "logo-glyphe";
  s.setAttribute("aria-hidden", "true");
  s.innerHTML = `<svg viewBox="0 0 32 32" width="${taille}" height="${taille}"><rect x="4" y="3" width="24" height="26" rx="3" fill="#22409A"/><rect x="9" y="11" width="14" height="5" fill="#FFE45C"/><rect x="9" y="20" width="10" height="2" fill="#fff"/></svg>`;
  return s;
}

const MOIS = ["janv.", "févr.", "mars", "avr.", "mai", "juin", "juil.", "août", "sept.", "oct.", "nov.", "déc."];
const deux = (n) => String(n).padStart(2, "0");

export function heure(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "" : `${deux(d.getHours())}:${deux(d.getMinutes())}`;
}

const memeJour = (a, b) => a.getFullYear() === b.getFullYear() && a.getMonth() === b.getMonth() && a.getDate() === b.getDate();

/** "Aujourd'hui", "Hier" ou "12 nov." */
export function jour(iso) {
  const d = new Date(iso);
  if (isNaN(d)) return "";
  const auj = new Date();
  const hier = new Date();
  hier.setDate(auj.getDate() - 1);
  if (memeJour(d, auj)) return "Aujourd'hui";
  if (memeJour(d, hier)) return "Hier";
  return `${d.getDate()} ${MOIS[d.getMonth()]}` + (d.getFullYear() !== auj.getFullYear() ? " " + d.getFullYear() : "");
}

/** Dans une liste : l'heure si c'est aujourd'hui, sinon la date courte. */
export function heureOuJour(iso) {
  const j = jour(iso);
  return j === "Aujourd'hui" ? heure(iso) : j;
}

export function cleJour(iso) {
  const d = new Date(iso);
  return isNaN(d) ? "" : `${d.getFullYear()}-${d.getMonth()}-${d.getDate()}`;
}

export function maintenantLocal() {
  const d = new Date();
  return `${d.getFullYear()}-${deux(d.getMonth() + 1)}-${deux(d.getDate())}T${deux(d.getHours())}:${deux(d.getMinutes())}:${deux(d.getSeconds())}`;
}

export function taille(octets) {
  if (octets < 1024) return `${octets} o`;
  if (octets < 1024 * 1024) return `${Math.round(octets / 1024)} Ko`;
  return `${(octets / 1024 / 1024).toFixed(1).replace(".", ",")} Mo`;
}

export function extension(nom) {
  const i = (nom || "").lastIndexOf(".");
  return i >= 0 ? nom.slice(i + 1).toLowerCase() : "";
}

export function initiales(nom) {
  const mots = (nom || "?").trim().split(/\s+/);
  return ((mots[0] || "?")[0] + (mots.length > 1 ? mots[mots.length - 1][0] : "")).toUpperCase();
}

const TEINTES = ["t1", "t2", "t3", "t4", "t5"];
export function teinte(nom) {
  let n = 0;
  for (const c of nom || "") n = (n * 31 + c.charCodeAt(0)) % 997;
  return TEINTES[n % TEINTES.length];
}

export function avatar(nom, grand = false) {
  return h("span", { class: `avatar ${teinte(nom)}${grand ? " grand" : ""}`, "aria-hidden": "true" }, initiales(nom));
}

/** UUID v4. crypto.randomUUID n'existe qu'en HTTPS ou sur localhost : sur un réseau local en http, on le fabrique. */
export function uuid() {
  const o = new Uint8Array(16);
  crypto.getRandomValues(o);
  o[6] = (o[6] & 0x0f) | 0x40;
  o[8] = (o[8] & 0x3f) | 0x80;
  const x = [...o].map((b) => b.toString(16).padStart(2, "0"));
  return `${x.slice(0, 4).join("")}-${x.slice(4, 6).join("")}-${x.slice(6, 8).join("")}-${x.slice(8, 10).join("")}-${x.slice(10).join("")}`;
}

export function delaiAvant(fn, ms) {
  let t;
  return (...args) => { clearTimeout(t); t = setTimeout(() => fn(...args), ms); };
}

export function toast(texte, erreur = false) {
  const zone = document.getElementById("toasts");
  const el = h("div", { class: "toast" + (erreur ? " erreur" : ""), role: erreur ? "alert" : null }, texte);
  zone.append(el);
  setTimeout(() => el.remove(), 4500);
}
