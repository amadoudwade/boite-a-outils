#!/bin/bash
# Lancé sur le VPS par « npm run en-ligne », avec les droits d'administration. Peut être relancé sans risque : il ne crée que ce qui manque.
# Tout ce qui est à Boîte à outils porte son nom. Les autres applications du serveur ne sont ni lues ni modifiées.
set -euo pipefail
envoi="$1"; version="$2"
site=/var/www/boite-a-outils; service=/opt/boite-a-outils; reglages=/etc/boite-a-outils.env; nginx=/etc/nginx/sites-available/boite-a-outils
cd /tmp
stop() { echo "ARRÊT : $1"; exit 1; }
test -s "$envoi/site/index.html" && test -s "$envoi/service/serveur.mjs" || stop "l'envoi est incomplet."
node="$(command -v node)" || stop "Node.js est introuvable."
case "$(readlink -f "$node")" in /home/*|/root/*) stop "Node.js est installé dans un dossier personnel : le service ne pourrait pas le lire.";; esac

# Garde les cinq dernières versions
installer() { mkdir -p "$2/versions"; cp -r "$1" "$2/versions/$version"; chown -R root:root "$2/versions/$version"; chmod -R u=rwX,go=rX "$2/versions/$version"; }
ranger() { ls -1 "$1/versions" | sort | head -n -5 | while read -r v; do rm -rf "$1/versions/$v"; done; }

echo "- Compte et base de données"
id boite_a_outils >/dev/null 2>&1 || useradd --system --no-create-home --shell /usr/sbin/nologin boite_a_outils
psql() { sudo -u postgres psql -XtAq -v ON_ERROR_STOP=1 "$@"; }
[ "$(psql -c "select 1 from pg_roles where rolname = 'boite_a_outils'")" = 1 ] || psql -c "create role boite_a_outils login"
[ "$(psql -c "select 1 from pg_database where datname = 'boite_a_outils'")" = 1 ] || psql -c "create database boite_a_outils owner boite_a_outils"
psql -c "revoke all on database boite_a_outils from public"

if [ ! -e "$reglages" ]; then
  # Aucun mot de passe de base : PostgreSQL reconnaît le compte système.
  printf '%s\n' "# Réglages du service Boîte à outils. Après un changement : sudo systemctl restart boite-a-outils" "ADMINS=" "RESEND_API_KEY=" "EXPEDITEUR=\"Boîte à outils <ne-pas-repondre@outils.exemple.sn>\"" > "$reglages"
fi
chown root:root "$reglages"; chmod 600 "$reglages"

echo "- Service des suggestions"
[ -e "$service/actuel" ] || ! ss -tln | grep -q ':3100 ' || stop "le port 3100 est déjà pris par une autre application."
avant="$(readlink "$service/actuel" || true)"
installer "$envoi/service" "$service"
for f in boite-a-outils.service boite-a-outils-copie.service boite-a-outils-copie.timer; do install -m 644 "$envoi/serveur/$f" "/etc/systemd/system/$f"; done
install -d -m 700 -o boite_a_outils -g boite_a_outils /var/backups/boite-a-outils
ln -sfn "$service/versions/$version" "$service/actuel"
systemctl daemon-reload; systemctl enable -q boite-a-outils boite-a-outils-copie.timer; systemctl start boite-a-outils-copie.timer
systemctl restart boite-a-outils
ok=""; for _ in 1 2 3 4 5 6 7 8 9 10; do sleep 1; if curl -sf http://127.0.0.1:3100/api/sante >/dev/null; then ok=1; break; fi; done
if [ -z "$ok" ]; then
  journalctl -u boite-a-outils -n 15 --no-pager || true
  if [ -n "$avant" ]; then ln -sfn "$avant" "$service/actuel"; systemctl restart boite-a-outils; else systemctl disable -q --now boite-a-outils; fi
  stop "le service ne démarre pas. Le site en ligne n'a pas changé."
fi

echo "- Réglages du serveur web"
if ! cmp -s "$envoi/serveur/outils.exemple.sn.conf" "$nginx"; then
  cp "$nginx" /root/boite-a-outils-nginx.avant; cp "$envoi/serveur/outils.exemple.sn.conf" "$nginx"
  if nginx -t 2>/tmp/boite-nginx.txt; then systemctl reload nginx; else cat /tmp/boite-nginx.txt; cp /root/boite-a-outils-nginx.avant "$nginx"; stop "réglages Nginx refusés, les anciens sont remis."; fi
fi

echo "- Site"
installer "$envoi/site" "$site"; ln -sfn "$site/versions/$version" "$site/actuel"
ranger "$site"; ranger "$service"; rm -rf "$envoi"
echo "- Installé"
