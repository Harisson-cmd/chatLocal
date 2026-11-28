# Guide d'installation et de lancement de chatLocal

Ce guide permet de lancer chatLocal sur une machine qui sert de serveur, puis de s'y connecter depuis un second poste du même réseau. Les commandes sont écrites pour Ubuntu ou Linux Mint.

## 1. Ce dont vous avez besoin

- Une machine serveur sous Ubuntu ou Linux Mint, et un second poste (ordinateur ou téléphone) sur le même réseau.
- Un accès à Internet pour la première installation (téléchargement de Java, de PostgreSQL et des dépendances du projet).

## 2. Installer Java 21, PostgreSQL et Git

    sudo apt update
    sudo apt install -y openjdk-21-jdk postgresql git

Vérifier les versions :

    java -version
    psql --version
    git --version

Étape à valider sur une machine neuve lors de la recette. Maven n'est pas à installer : le projet fournit son propre script `mvnw`.

## 3. Récupérer le projet

    mkdir -p ~/projets
    cd ~/projets
    git clone https://github.com/Harisson-cmd/chatLocal.git
    cd chatLocal

Le dépôt est privé : GitHub demande le nom d'utilisateur, puis un jeton d'accès personnel à la place du mot de passe. Il faut aussi avoir été invité comme collaborateur.

## 4. Créer l'utilisateur et les bases PostgreSQL

À faire une seule fois par machine. La première commande demande le mot de passe du futur utilisateur `chatlocal` (saisie invisible) : le noter, il sert à l'étape suivante.

    sudo -u postgres createuser chatlocal --pwprompt
    sudo -u postgres createdb -O chatlocal chatlocal
    sudo -u postgres createdb -O chatlocal chatlocal_test

La base `chatlocal_test` sert uniquement aux tests.

## 5. Définir les variables d'environnement

Le serveur lit deux variables obligatoires : `DB_PASSWORD` (le mot de passe de l'étape 4) et `JWT_SECRET` (une clé de signature aléatoire). Cette commande demande le mot de passe sans l'afficher et l'ajoute à `~/.bashrc` :

    read -s -p "Mot de passe PostgreSQL de chatlocal : " PW; echo; echo "export DB_PASSWORD='$PW'" >> ~/.bashrc; unset PW

Générer le secret JWT et l'ajouter à `~/.bashrc` :

    echo "export JWT_SECRET='$(openssl rand -base64 48)'" >> ~/.bashrc

Recharger le fichier, sinon le serveur ne voit pas les variables :

    source ~/.bashrc

Vérifier qu'elles sont définies, sans afficher leur valeur (le second nombre doit être 64) :

    echo "${#DB_PASSWORD} ${#JWT_SECRET}"

Les variables facultatives `DB_NAME` et `DB_USER` valent `chatlocal` par défaut.

## 6. Lancer le serveur

    cd ~/projets/chatLocal/backend
    ./mvnw spring-boot:run

Le premier lancement télécharge Maven et les dépendances : il demande Internet et prend plusieurs minutes. Les lancements suivants durent une dizaine de secondes. Les deux messages `WARNING ... HTTP Status: 401` sur `flyway-community-db-support` et `MavenFeed` sont normaux.

Le serveur est prêt quand cette ligne apparaît :

    Started ChatLocalApplication in ... seconds

Au premier démarrage, Flyway crée les tables. Aux démarrages suivants, le message `No migration necessary` est normal.

Le serveur écoute sur le port 8080 et sert à la fois l'API et l'interface web du dossier `frontend/`. Il occupe le terminal : ouvrir un second terminal pour la suite.

Pour lancer sans Internet après la première installation, utiliser le mode hors ligne de Maven : `./mvnw -o spring-boot:run` (testé : démarrage sans aucun téléchargement). La recette le confirmera sur une machine réellement déconnectée.

## 7. Créer les comptes de démonstration

Serveur lancé, depuis un second terminal :

    cd ~/projets/chatLocal
    ./scripts/comptes-demo.sh

Le script demande un mot de passe commun (saisie invisible, à noter), puis crée quatre comptes étudiants : `jdupont`, `mkamga`, `pnguemo` et `snkoa`. Il peut être relancé sans risque : un compte déjà créé affiche « existe déjà ».

## 8. Se connecter depuis un second poste

1. Sur la machine serveur, trouver son adresse IP sur le réseau :

        hostname -I

   Prendre l'adresse du réseau local (souvent `192.168.x.x` ou `10.x.x.x`). Les adresses `172.17.0.1`, `172.18.0.1`, etc. appartiennent à Docker et ne servent pas. L'adresse peut changer à chaque connexion au réseau : la relever à chaque séance.

2. Vérifier le pare-feu :

        sudo ufw status

   Si l'état est `inactif`, rien à faire. S'il est `actif`, autoriser le port du serveur (commande non vérifiée, `ufw` étant inactif sur la machine de test) :

        sudo ufw allow 8080/tcp

3. Sur le second poste, connecté au même réseau, ouvrir dans le navigateur :

        http://ADRESSE_IP:8080

   en remplaçant ADRESSE_IP par l'adresse relevée à l'étape 1. L'interface s'affiche une fois le dossier `frontend/` livré. En attendant, une page « Whitelabel Error Page » montre que le serveur est bien joignable.

Si la page ne répond pas : vérifier que les deux appareils sont sur le même réseau. Certains réseaux Wi-Fi isolent les appareils les uns des autres ; dans ce cas, utiliser le partage de connexion d'un téléphone.

## 9. Arrêter et relancer

Dans le terminal du serveur, appuyer sur Ctrl+C. Les données restent dans PostgreSQL : au prochain lancement, les comptes existent toujours. Si les variables sont dans `~/.bashrc`, un nouveau terminal les reprend automatiquement.

## 10. Problèmes fréquents

| Symptôme | Cause probable | Solution |
|---|---|---|
| `Could not resolve placeholder 'DB_PASSWORD'` (ou `JWT_SECRET`) | Variable non définie dans ce terminal | Refaire l'étape 5, puis `source ~/.bashrc` |
| `password authentication failed` | `DB_PASSWORD` différent du mot de passe de l'étape 4 | Redéfinir `DB_PASSWORD` avec le bon mot de passe |
| `Port 8080 was already in use` | Un autre serveur tourne déjà | Fermer l'autre terminal, ou chercher le processus avec `ss -tlnp sport = :8080` |
| Le second poste ne répond pas | Mauvaise adresse, pare-feu ou réseau isolé | Refaire l'étape 8 |
