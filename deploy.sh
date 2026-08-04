#!/bin/bash
set -e

PROJECT_DIR=/home/ubuntu/S15P11A704
BRANCH=${1:-dev}
FRONTEND_BUILD_DIR=/home/ubuntu/S15P11A704/frontend/dist
NGINX_WEB_ROOT=/var/www/bidlive

echo "== move to project =="
cd $PROJECT_DIR

echo "== fetch latest =="
git fetch origin

echo "== checkout branch =="
git checkout $BRANCH
git reset --hard origin/$BRANCH

echo "== build backend =="
cd $PROJECT_DIR/backend
./gradlew clean build -x test

echo "== restart backend containers =="
docker compose down
docker compose up --build -d

echo "== build frontend =="
cd $PROJECT_DIR/frontend

export NVM_DIR="$HOME/.nvm"
[ -s "$NVM_DIR/nvm.sh" ] && \. "$NVM_DIR/nvm.sh"
nvm use --lts

node -v
npm -v

npm ci
npm run build

echo "== deploy frontend files =="
sudo mkdir -p $NGINX_WEB_ROOT
sudo rm -rf ${NGINX_WEB_ROOT:?}/*
sudo cp -r $FRONTEND_BUILD_DIR/* $NGINX_WEB_ROOT/
sudo chown -R www-data:www-data $NGINX_WEB_ROOT
sudo chmod -R 755 $NGINX_WEB_ROOT

echo "== reload nginx =="
sudo nginx -t
sudo systemctl restart nginx

echo "== deployment complete =="
docker ps
