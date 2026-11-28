// Configuration du frontend : seul fichier à modifier pour changer d'environnement.

export const CONFIG = {
  // Adresse du backend.
  //  - ""  : même adresse que la page (cas de la mise en production, le serveur sert aussi l'interface)
  //  - "http://localhost:8080" : pour développer l'interface séparément du backend
  BASE_URL: "",

  // true : utilise de fausses données, sans backend. On peut aussi l'activer en ajoutant ?mock=1 à l'adresse.
  MOCK_PAR_DEFAUT: false,

  // Limites côté client (le serveur vérifie aussi) : à garder identiques à docs/API.md
  TAILLE_MAX_FICHIER: 20 * 1024 * 1024,
  EXTENSIONS_ACCEPTEES: ["pdf", "doc", "docx", "ppt", "pptx", "xls", "xlsx", "txt", "jpg", "jpeg", "png"],

  TAILLE_PAGE_MESSAGES: 50,
  TAILLE_PAGE_DOCUMENTS: 20,
};

export const MOCK = new URLSearchParams(location.search).has("mock") || CONFIG.MOCK_PAR_DEFAUT;
