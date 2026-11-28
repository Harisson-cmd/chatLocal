# Frontend chatLocal

Interface web en HTML, CSS et JavaScript sans aucune bibliothèque ni ressource externe (pas de CDN, polices du système, icônes en SVG intégré). Elle fonctionne sur le réseau local, sans Internet.

## Lancer l'interface sans backend (données simulées)

Depuis ce dossier :

    python3 -m http.server 5500

Ouvrir `http://localhost:5500/?mock=1`. Compte de démonstration : `demo` / `demo12345`.
Les deux boutons en haut de page (« Couper le Wi-Fi », « Rétablir ») simulent une coupure réseau pour tester la file d'attente et la reconnexion.

## Lancer l'interface avec le vrai backend

1. Démarrer le backend (voir le README à la racine).
2. Dans `js/config.js`, mettre `BASE_URL: "http://localhost:8080"`.
3. Ouvrir `http://localhost:5500/` (sans `?mock=1`).

Le backend doit autoriser l'origine de l'interface (CORS) tant que les deux tournent sur des ports différents. En production, le serveur sert ces fichiers lui-même : on laisse alors `BASE_URL: ""`.

## Organisation

| Fichier | Rôle |
|---|---|
| `index.html` | Page unique |
| `css/style.css` | Styles (identité : page de cahier, encre bleue, surligneur) |
| `js/config.js` | Adresse du serveur, limites de fichiers, mode simulé |
| `js/api.js` | Appels REST (voir `docs/API.md`) |
| `js/socket.js` | WebSocket avec reconnexion automatique |
| `js/store.js` | Stockage local : session, file des messages en attente, dernier message vu |
| `js/mock.js` | Faux serveur pour développer sans backend |
| `js/ui.js` | Petits outils d'affichage |
| `js/app.js` | Écrans et logique des messages |

## Comportement hors ligne

- Chaque message reçoit un `idClient` (UUID) à sa création. Il ne change jamais.
- Le message s'affiche tout de suite avec l'état « En attente », puis une coche quand le serveur l'a confirmé (`ACK`).
- Si le réseau est coupé, les messages restent dans le stockage du navigateur et sont renvoyés à la reconnexion avec le même `idClient` : le serveur ignore les doublons.
- À la reconnexion, le client indique le dernier message vu (`dernierId`) pour recevoir ceux qu'il a manqués.
