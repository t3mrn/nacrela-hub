#!/usr/bin/env bash
# Nacrela Hub - installation sur un VPS Ubuntu 24.04 neuf.
# Usage : curl -fsSL <lien>/install.sh | sudo bash -s -- mcp.nacrelastudio.com
set -euo pipefail
DOMAIN="${1:-mcp.nacrelastudio.com}"
SRC="${HUB_SRC:-https://raw.githubusercontent.com/t3mrn/nacrela-hub/main}"
HOME_DIR=/opt/nacrela-hub

echo "==> Paquets système"
export DEBIAN_FRONTEND=noninteractive
apt-get update -qq
apt-get install -y -qq python3-venv python3-pip curl ufw debian-keyring debian-archive-keyring apt-transport-https gnupg >/dev/null
if ! command -v caddy >/dev/null; then
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/gpg.key' | gpg --dearmor -o /usr/share/keyrings/caddy-stable-archive-keyring.gpg
  curl -1sLf 'https://dl.cloudsmith.io/public/caddy/stable/debian.deb.txt' > /etc/apt/sources.list.d/caddy-stable.list
  apt-get update -qq && apt-get install -y -qq caddy >/dev/null
fi

echo "==> Utilisateur et dossiers"
id nacrela >/dev/null 2>&1 || useradd --system --home "$HOME_DIR" --shell /usr/sbin/nologin nacrela
mkdir -p "$HOME_DIR"/{secrets,data}
mkdir -p "$HOME_DIR/web/static/logos"
for f in server.py core.py webapp.py web/index.html web/login.html web/static/app.css web/static/app.js web/static/logos/facebook.png web/static/logos/google.png web/static/logos/instagram.png web/static/logos/pinterest.png web/static/logos/threads.png web/static/logos/tiktok.png web/static/logos/x.png web/static/logos/youtube.png ; do curl -fsSL "$SRC/$f" -o "$HOME_DIR/$f"; done

echo "==> Python"
python3 -m venv "$HOME_DIR/.venv"
"$HOME_DIR/.venv/bin/pip" install -q --upgrade pip
"$HOME_DIR/.venv/bin/pip" install -q "mcp<2" upload-post google-api-python-client google-auth uvicorn python-multipart httpx

echo "==> Jetons d'accès"
if [ ! -f "$HOME_DIR/secrets/tokens.json" ]; then
  T1=$(openssl rand -hex 24); T2=$(openssl rand -hex 24)
  printf '{"teo":"%s","pote":"%s"}\n' "$T1" "$T2" > "$HOME_DIR/secrets/tokens.json"
fi
[ -f "$HOME_DIR/secrets/config.json" ] || echo "${SETUP_CODE:-$(openssl rand -hex 16)}" > "$HOME_DIR/secrets/setup_code"
chown -R nacrela:nacrela "$HOME_DIR"
chmod 700 "$HOME_DIR/secrets"; chmod 600 "$HOME_DIR"/secrets/*

echo "==> Service"
cat > /etc/systemd/system/nacrela-hub.service <<EOF
[Unit]
Description=Nacrela Hub (MCP)
After=network-online.target
[Service]
User=nacrela
WorkingDirectory=$HOME_DIR
Environment=HUB_HOME=$HOME_DIR
Environment=HUB_DOMAIN=$DOMAIN
Environment=HUB_TIMEZONE=Europe/Berlin
ExecStart=$HOME_DIR/.venv/bin/python $HOME_DIR/server.py
Restart=always
RestartSec=2
[Install]
WantedBy=multi-user.target
EOF
cat > /etc/caddy/Caddyfile <<EOF
$DOMAIN {
  reverse_proxy 127.0.0.1:8000 {
    flush_interval -1
  }
}
EOF
systemctl daemon-reload
systemctl enable --now nacrela-hub >/dev/null
systemctl restart caddy

echo "==> Pare-feu"
ufw allow OpenSSH >/dev/null; ufw allow 80/tcp >/dev/null; ufw allow 443/tcp >/dev/null; ufw --force enable >/dev/null

sleep 3
echo
echo "================================================================"
if [ -f "$HOME_DIR/secrets/setup_code" ]; then
  echo " Installation terminée. Ouvre ce lien sur ton téléphone :"
  echo
  echo "   https://$DOMAIN/setup?code=$(cat $HOME_DIR/secrets/setup_code)"
else
  echo " Mise à jour terminée."
fi
echo "================================================================"
echo " (si la page ne s'ouvre pas : le DNS de $DOMAIN doit pointer vers $(curl -s4 ifconfig.me))"
