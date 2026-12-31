#!/bin/bash
# Rapporte sur ce Mac une copie de la base des suggestions. À lancer avec : npm run sauvegarde
# Elle peut contenir des noms de collaborateurs : elle reste hors du projet, dans un dossier que vous seul pouvez lire. Les 12 dernières sont gardées.
#
# Pour remettre une copie en place, sur le serveur, après y avoir envoyé le fichier avec scp :
#   sudo systemctl stop boite-a-outils
#   sudo sh -c 'cat /home/VOUS/LA-COPIE.dump | sudo -u boite_a_outils pg_restore --clean --if-exists --no-owner -d boite_a_outils'
#   sudo systemctl start boite-a-outils
set -euo pipefail
serveur="${SERVEUR:?Indiquez le serveur, par exemple : SERVEUR=vous@votre-serveur npm run sauvegarde}"
dossier="$HOME/Sauvegardes-boite-a-outils"
nom="suggestions-$(date +%Y-%m-%d-%H%M%S).dump"
options=(-o ControlMaster=auto -o "ControlPath=/tmp/ct-%C" -o ControlPersist=60)
umask 077; mkdir -p "$dossier"

echo "Copie de la base. Le mot de passe demandé est celui de votre compte sur le serveur."
# Le serveur relit la copie avant de la donner : une copie abîmée arrête tout ici.
ssh -t "${options[@]}" "$serveur" "umask 077; cd /tmp && sudo sudo -u boite_a_outils pg_dump -Fc boite_a_outils > ~/$nom && pg_restore --list ~/$nom | grep -q 'TABLE DATA public suggestions'" || { echo "La copie a échoué : envoyez une capture de cet écran."; exit 1; }
scp -q "${options[@]}" "$serveur:$nom" "$dossier/$nom"
ssh "${options[@]}" "$serveur" "rm -f ~/$nom"

test "$(head -c 5 "$dossier/$nom")" = PGDMP || { echo "Le fichier reçu est abîmé : relancez la commande."; exit 1; }
ls -1 "$dossier"/suggestions-*.dump | sort -r | tail -n +13 | while read -r vieux; do rm -f "$vieux"; done
echo "Copie gardée : $dossier/$nom ($(du -h "$dossier/$nom" | cut -f1 | tr -d ' '))"
