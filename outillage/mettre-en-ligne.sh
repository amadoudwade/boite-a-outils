#!/bin/bash
# Construit le site et le service sur ce Mac, les envoie sur le VPS et les installe. À lancer avec : npm run en-ligne
# Chaque version garde son dossier. Pour revenir en arrière, sur le serveur :
#   ls /var/www/boite-a-outils/versions
#   sudo ln -sfn /var/www/boite-a-outils/versions/LA-VERSION /var/www/boite-a-outils/actuel
#   sudo ln -sfn /opt/boite-a-outils/versions/LA-VERSION /opt/boite-a-outils/actuel && sudo systemctl restart boite-a-outils
set -euo pipefail
cd "$(dirname "$0")/.."
serveur="${SERVEUR:?Indiquez le serveur, par exemple : SERVEUR=vous@votre-serveur npm run en-ligne}"
version="$(date +%Y-%m-%d-%H%M%S)"
# Une seule connexion pour les deux étapes : la passphrase n'est demandée qu'une fois.
options=(-o ControlMaster=auto -o "ControlPath=/tmp/ct-%C" -o ControlPersist=60)

for sens in fr-en en-fr; do ls public/moteurs/traduction/$sens/model.* >/dev/null 2>&1 || { echo "Il manque les modèles de traduction. Lancez d'abord : node outillage/modeles-traduction.mjs"; exit 1; }; done
npm run build
test -s out/index.html
(cd service && npm ci --omit=dev --no-audit --no-fund)

envoi="$(mktemp -d)"; trap 'rm -rf "$envoi"' EXIT
cp -R out "$envoi/site"; cp -R service "$envoi/service"; cp -R outillage/serveur "$envoi/serveur"

echo "Envoi..."
COPYFILE_DISABLE=1 tar --no-xattrs -C "$envoi" -czf - . | ssh "${options[@]}" "$serveur" 'rm -rf ~/envoi && mkdir ~/envoi && tar -C ~/envoi -xzf -'

echo "Installation. Le mot de passe demandé est celui de votre compte sur le serveur."
ssh -t "${options[@]}" "$serveur" "sudo bash ~/envoi/serveur/installer.sh ~/envoi $version"

if curl -sf https://outils.exemple.sn/api/sante >/dev/null && curl -sfI https://outils.exemple.sn >/dev/null; then echo "C'est en ligne : https://outils.exemple.sn (version $version)"; else echo "Le site ne répond pas comme prévu : envoyez une capture de cet écran."; exit 1; fi
