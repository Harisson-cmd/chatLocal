// Erreur renvoyée par l'API (ou par l'absence de réseau : status 0).
export class ErreurApi extends Error {
  constructor(status, message, champs) {
    super(message);
    this.status = status;
    this.champs = champs || {};
  }
}

export function messageParDefaut(status) {
  switch (status) {
    case 0: return "Impossible de joindre le serveur. Vérifiez la connexion au Wi-Fi.";
    case 400: return "Les informations envoyées sont invalides.";
    case 401: return "Votre session a expiré. Reconnectez-vous.";
    case 403: return "Vous n'avez pas accès à cette ressource.";
    case 404: return "Élément introuvable.";
    case 409: return "Cet élément existe déjà.";
    case 413: return "Le fichier est trop volumineux.";
    case 415: return "Ce type de fichier n'est pas accepté.";
    default: return "Une erreur est survenue sur le serveur.";
  }
}
