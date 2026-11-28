#!/bin/bash
# Crée les comptes étudiants de démonstration via POST /api/auth/register.
# Le serveur doit être lancé. Usage : ./scripts/comptes-demo.sh [adresse du serveur]
URL="${1:-http://localhost:8080}"

read -s -p "Mot de passe commun des comptes de démonstration : " MDP
echo

COMPTES=(
  "jdupont|Jean Dupont|GSI|L3"
  "mkamga|Marie Kamga|GSI|L3"
  "pnguemo|Paul Nguemo|GSI|L3"
  "snkoa|Sophie Nkoa|GSI|L3"
)

for c in "${COMPTES[@]}"; do
  IFS='|' read -r id nom filiere niveau <<< "$c"
  code=$(curl -s -o /dev/null -w "%{http_code}" -X POST "$URL/api/auth/register" \
    -H "Content-Type: application/json" \
    -d "{\"identifiant\":\"$id\",\"motDePasse\":\"$MDP\",\"nom\":\"$nom\",\"filiere\":\"$filiere\",\"niveau\":\"$niveau\"}")
  case "$code" in
    201) echo "$id : créé" ;;
    409) echo "$id : existe déjà" ;;
    *)   echo "$id : erreur $code" ;;
  esac
done
