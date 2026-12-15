#!/usr/bin/env bash
set -euo pipefail

APP_DIR="${APP_DIR:-/opt/desktopgame}"
REPO_URL="https://github.com/yurenwym/desktopgame.git"
PORT="${PORT:-3000}"

echo "==> 准备部署 聚一局 (desktopgame) 到 ${APP_DIR} (端口 ${PORT})"

if [ ! -d "$APP_DIR/.git" ]; then
  mkdir -p "$(dirname "$APP_DIR")"
  git clone "$REPO_URL" "$APP_DIR"
fi

cd "$APP_DIR"
git fetch origin main
git reset --hard origin/main

if command -v docker >/dev/null 2>&1 && docker compose version >/dev/null 2>&1; then
  echo "==> 使用 Docker Compose 构建并启动..."
  if docker ps >/dev/null 2>&1; then
    PORT="$PORT" docker compose up -d --build
  else
    sudo PORT="$PORT" docker compose up -d --build
  fi
  echo "==> 部署完成！访问地址: http://$(hostname -I | awk '{print $1}'):${PORT}"
else
  echo "==> 未检测到 Docker Compose，改用 Node.js 直接构建..."
  npm install
  npm run build
  if command -v pm2 >/dev/null 2>&1; then
    pm2 delete juyiju-desktopgame >/dev/null 2>&1 || true
    PORT="$PORT" pm2 start apps/server/dist/index.js --name juyiju-desktopgame
    pm2 save
  else
    nohup env PORT="$PORT" node apps/server/dist/index.js > /var/log/juyiju.log 2>&1 &
  fi
  echo "==> Node 服务已启动，端口: ${PORT}"
fi
