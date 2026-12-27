#!/usr/bin/env bash
set -euo pipefail

# ==============================================================================
# Lumio 2D Studio — One-Command ARM64 Ubuntu 22.04/24.04 Installer
# Isolated on port :7890 with Nice=10 so Lumio Pro (:7860) is never affected.
# ==============================================================================

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_USER="${SUDO_USER:-$(whoami)}"
SERVICE_NAME="lumio-studio"
PORT="7890"

echo "============================================================"
echo "  Lumio 2D Studio Installer (Oracle ARM64 Optimized)"
echo "  Install Dir : $APP_DIR"
echo "  Run User    : $APP_USER"
echo "  Port        : $PORT"
echo "============================================================"

# 1. System packages + Chromium + FFmpeg + Python venv
echo "[1/6] Installing system dependencies, Chromium, FFmpeg, and Python3 venv..."
sudo apt-get update -y
sudo apt-get install -y \
  curl ca-certificates gnupg git ffmpeg \
  python3 python3-venv python3-pip \
  libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
  libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
  libgbm1 libasound2 libpango-1.0-0 libcairo2 fonts-noto fonts-noto-core

# Install Chromium (ARM64 Ubuntu 22.04 uses chromium-browser or snap chromium)
CHROMIUM_PATH=""
if command -v chromium-browser >/dev/null 2>&1; then
  CHROMIUM_PATH="$(command -v chromium-browser)"
elif command -v chromium >/dev/null 2>&1; then
  CHROMIUM_PATH="$(command -v chromium)"
else
  echo "Installing chromium via apt/snap..."
  if sudo apt-get install -y chromium-browser 2>/dev/null; then
    CHROMIUM_PATH="$(command -v chromium-browser || true)"
  elif command -v snap >/dev/null 2>&1; then
    sudo snap install chromium
    CHROMIUM_PATH="/snap/bin/chromium"
  fi
fi
echo "Detected Chromium: ${CHROMIUM_PATH:-auto (Remotion managed)}"

# 2. Node.js 20 LTS
echo "[2/6] Checking Node.js 20 LTS..."
NEED_NODE=1
if command -v node >/dev/null 2>&1; then
  NODE_MAJOR="$(node -v | sed 's/v//' | cut -d. -f1)"
  if [ "$NODE_MAJOR" -ge 20 ]; then
    NEED_NODE=0
    echo "Node.js $(node -v) already installed."
  fi
fi

if [ "$NEED_NODE" -eq 1 ]; then
  curl -fsSL https://deb.nodesource.com/setup_20.x | sudo -E bash -
  sudo apt-get install -y nodejs
  echo "Installed Node.js $(node -v)"
fi

# 3. Python virtualenv + edge-tts (Free Microsoft Neural Hindi/English Voices)
echo "[3/6] Setting up Python venv and edge-tts..."
cd "$APP_DIR"
if [ ! -d "$APP_DIR/.venv" ]; then
  python3 -m venv "$APP_DIR/.venv"
fi
"$APP_DIR/.venv/bin/pip" install --upgrade pip >/dev/null
"$APP_DIR/.venv/bin/pip" install --upgrade edge-tts

EDGE_TTS_PATH="$APP_DIR/.venv/bin/edge-tts"
echo "edge-tts ready at: $EDGE_TTS_PATH"

# 4. NPM Dependencies
echo "[4/6] Installing Node.js & Remotion dependencies..."
npm install --no-audit --no-fund

# 5. Prepare data directories and .env
echo "[5/6] Preparing data directories and .env..."
mkdir -p "$APP_DIR/data/renders" "$APP_DIR/data/audio" "$APP_DIR/data/jobs"

if [ ! -f "$APP_DIR/.env" ]; then
  cat > "$APP_DIR/.env" <<ENVEOF
PORT=$PORT
HOST=0.0.0.0
AI_PROVIDER=gemini
GEMINI_API_KEY=
GROQ_API_KEY=
RENDER_CONCURRENCY=2
CHROMIUM_EXECUTABLE_PATH=$CHROMIUM_PATH
EDGE_TTS_BIN=$EDGE_TTS_PATH
STUDIO_PIN=
ENVEOF
  echo "Created default .env file."
else
  echo ".env already exists, keeping existing settings."
fi

# 6. Install & start systemd service (Nice=10 so Lumio Pro :7860 keeps priority)
echo "[6/6] Installing systemd service ($SERVICE_NAME.service)..."
NODE_BIN="$(command -v node)"
sudo tee "/etc/systemd/system/${SERVICE_NAME}.service" >/dev/null <<SVCEOF
[Unit]
Description=Lumio 2D Studio (Self-Hosted Remotion Shorts Generator)
After=network-online.target
Wants=network-online.target

[Service]
Type=simple
User=${APP_USER}
WorkingDirectory=${APP_DIR}
EnvironmentFile=${APP_DIR}/.env
ExecStart=${NODE_BIN} ${APP_DIR}/server.js
Restart=always
RestartSec=3
Nice=10
CPUQuota=300%
MemoryMax=8G
StandardOutput=journal
StandardError=journal

[Install]
WantedBy=multi-user.target
SVCEOF

sudo systemctl daemon-reload
sudo systemctl enable "${SERVICE_NAME}.service"
sudo systemctl restart "${SERVICE_NAME}.service"

sleep 2
echo ""
echo "============================================================"
echo "  Lumio 2D Studio is LIVE!"
echo "============================================================"
sudo systemctl status "${SERVICE_NAME}.service" --no-pager -l | head -n 15 || true
echo ""
echo "Local URL   : http://127.0.0.1:${PORT}"
echo "Health API  : curl http://127.0.0.1:${PORT}/api/health"
echo "Logs        : journalctl -u ${SERVICE_NAME} -f"
echo ""
echo "Next Step (Nginx subdomain e.g. studio.urp.pp.ua):"
echo "See README.md for the ready-to-paste Nginx + Certbot block."
