# Persistance et performances (itération 3, tâche Vidouelle)

## 1. Jeu de charge : 300 utilisateurs, 50 000 messages

Base jetable `chatlocal_charge` (ne jamais utiliser la vraie base).

1. `CREATE DATABASE chatlocal_charge OWNER chatlocal;` puis appliquer V1 et V2 avec `psql -f`.
2. 300 utilisateurs, 1 485 conversations privées (chaque utilisateur avec les 5 suivants), 50 000 messages répartis.
3. Mesure : `CHARGE=1 SPRING_DATASOURCE_URL=jdbc:postgresql://localhost:5432/chatlocal_charge SPRING_FLYWAY_ENABLED=false ./mvnw -q test -Dtest=ChargeTest`

| Requête | Moyenne | p95 | Max |
|---|---|---|---|
| GET /api/conversations (300 utilisateurs) | 22,6 ms | 36,3 ms | 58,7 ms |
| GET /api/conversations/{id}/messages (297 conversations) | 3,4 ms | 4,8 ms | 19,7 ms |

Objectif du cahier des charges : environ 1 s. Il est tenu avec une grande marge.

## 2. Index

`EXPLAIN ANALYZE` montre que `idx_message_conversation` et `idx_participant_utilisateur` (migration V2) sont utilisés. Aucun index ajouté : un index inutile ralentit l'écriture des messages.

Piste si la liste des conversations devient lente : elle fait 2 petites requêtes par conversation (interlocuteur, dernier message).

## 3. Arrêt brutal (kill -9)

Les messages sont dans PostgreSQL : on tue PostgreSQL pendant qu'un programme écrit des messages.

1. Lancer un écrivain en arrière-plan qui insère des messages et note dans `/tmp/ids_confirmes.txt` chaque id confirmé (`RETURNING id`).
2. `sudo kill -9 <pid de postmaster>` (première ligne de `/var/lib/postgresql/16/main/postmaster.pid`).
3. `sudo systemctl restart postgresql@16-main`.
4. Compter les id confirmés retrouvés en base : ils doivent tous exister.

Résultat : 983 messages confirmés, 983 retrouvés. Le journal PostgreSQL contient `database system was not properly shut down; automatic recovery in progress`, ce qui prouve un vrai crash suivi d'une récupération par le journal d'écriture (WAL).

Un message non confirmé au moment de la coupure peut manquer : le client le renvoie avec le même `idClient`, sans doublon.
