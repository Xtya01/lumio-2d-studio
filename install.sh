#!/usr/bin/env bash
set -euo pipefail

APP_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")" && pwd)"
APP_USER="${SUDO_USER:-$(whoami)}"
SERVICE_NAME="lumio-studio"
PORT="7890"

echo "============================================================"
echo "  Lumio 2D Studio v6 Installer (Prompt-Driven Auto-Scene)"
echo "  Install Dir : $APP_DIR"
echo "  Run User    : $APP_USER"
echo "  Port        : $PORT"
echo "============================================================"

sudo mkdir -p /etc/needrestart/conf.d
sudo tee /etc/needrestart/conf.d/99-no-prompt.conf >/dev/null << 'NREOF'
$nrconf{restart} = 'a';
$nrconf{kernelhints} = 0;
NREOF

echo "[1/6] Installing system dependencies, Chromium, FFmpeg, and Python3 venv..."
sudo DEBIAN_FRONTEND=noninteractive apt-get update -y
sudo DEBIAN_FRONTEND=noninteractive apt-get install -y \
  curl ca-certificates gnupg git ffmpeg \
  python3 python3-venv python3-pip \
  libnss3 libatk1.0-0 libatk-bridge2.0-0 libcups2 libdrm2 \
  libxkbcommon0 libxcomposite1 libxdamage1 libxfixes3 libxrandr2 \
  libgbm1 libasound2 libpango-1.0-0 libcairo2 fonts-noto fonts-noto-core

CHROMIUM_PATH=""
if command -v chromium-browser >/dev/null 2>&1; then
  CHROMIUM_PATH="$(command -v chromium-browser)"
elif command -v chromium >/dev/null 2>&1; then
  CHROMIUM_PATH="$(command -v chromium)"
fi

echo "[2/6] Checking Node.js 20+ LTS..."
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
  sudo DEBIAN_FRONTEND=noninteractive apt-get install -y nodejs
fi

echo "[3/6] Setting up Python venv, edge-tts & gTTS..."
cd "$APP_DIR"
if [ ! -d "$APP_DIR/.venv" ]; then
  python3 -m venv "$APP_DIR/.venv"
fi
"$APP_DIR/.venv/bin/pip" install --upgrade pip >/dev/null
"$APP_DIR/.venv/bin/pip" install --upgrade edge-tts gTTS
EDGE_TTS_PATH="$APP_DIR/.venv/bin/edge-tts"

echo "[4/6] Installing Node.js & Remotion dependencies..."
npm install --no-audit --no-fund

echo "[5/6] Preparing data directories and .env..."
mkdir -p "$APP_DIR/data/renders" "$APP_DIR/data/audio" "$APP_DIR/data/music" "$APP_DIR/data/jobs"

if [ ! -f "$APP_DIR/.env" ]; then
  cat > "$APP_DIR/.env" <<ENVEOF
PORT=$PORT
HOST=127.0.0.1
AI_PROVIDER=gemini
GEMINI_API_KEY=
GEMINI_MODEL=gemini-3.5-flash-lite
GROQ_API_KEY=
OLLAMA_MODEL=qwen3:4b
RENDER_CONCURRENCY=2
CHROMIUM_EXECUTABLE_PATH=$CHROMIUM_PATH
EDGE_TTS_BIN=$EDGE_TTS_PATH
STUDIO_PIN=
ENVEOF
fi

echo "[6/6] Installing systemd service ($SERVICE_NAME.service)..."
NODE_BIN="$(command -v node)"
sudo tee "/etc/systemd/system/${SERVICE_NAME}.service" >/dev/null <<SVCEOF
[Unit]
Description=Lumio 2D Studio (Prompt-Driven Remotion Shorts Generator)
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
echo "Lumio 2D Studio v6 is LIVE on http://127.0.0.1:${PORT}"
