#!/usr/bin/env bash
# Met à jour Nacrela Hub (serveur MCP + site studio) : curl -fsSL <SRC>/update.sh | sudo bash
set -euo pipefail
SRC=${SRC:-https://raw.githubusercontent.com/t3mrn/nacrela-hub/main}
H=/opt/nacrela-hub
STUDIO=${STUDIO:-studio.nacrelastudio.com}
mkdir -p $H/web/static/logos
for f in server.py core.py webapp.py crea.py shopify.py invoices.py web/index.html web/login.html web/static/app.css web/static/app.js web/static/logos/facebook.png web/static/logos/google.png web/static/logos/instagram.png web/static/logos/pinterest.png web/static/logos/threads.png web/static/logos/tiktok.png web/static/logos/x.png web/static/logos/youtube.png ; do
  curl -fsSL "$SRC/$f?$(date +%s)" -o "$H/$f"
done
V=$(date +%s); sed -i "s#/static/app.css\"#/static/app.css?v=$V\"#; s#/static/app.js\"#/static/app.js?v=$V\"#" $H/web/index.html $H/web/login.html
$H/.venv/bin/pip install -q httpx python-multipart imageio-ffmpeg
grep -q HUB_STUDIO_DOMAIN /etc/systemd/system/nacrela-hub.service || \
  sed -i "/^Environment=HUB_DOMAIN=/a Environment=HUB_STUDIO_DOMAIN=$STUDIO" /etc/systemd/system/nacrela-hub.service
grep -q "$STUDIO" /etc/caddy/Caddyfile || cat >> /etc/caddy/Caddyfile <<C
$STUDIO {
  reverse_proxy 127.0.0.1:8000
  request_body {
    max_size 4GB
  }
}
C
chown -R nacrela:nacrela $H
systemctl daemon-reload
systemctl restart nacrela-hub
systemctl reload caddy || systemctl restart caddy
sleep 3
systemctl is-active nacrela-hub && echo "OK : https://$STUDIO"
