#!/bin/bash
# Double-click to run the site on this Mac.
cd "$(dirname "$0")" || exit 1
stop() { echo; echo "$1"; read -r -p "Press Enter to close"; exit 1; }

command -v node >/dev/null || { open "https://nodejs.org/en/download"; stop "Install Node.js from the page that opened, then run this file again."; }
command -v docker >/dev/null || { open "https://www.docker.com/products/docker-desktop/"; stop "Install Docker Desktop from the page that opened, open it once, then run this file again."; }
docker info >/dev/null 2>&1 || { open -a Docker; stop "Docker Desktop is starting. Wait until it is running, then run this file again."; }

npm install && npm run setup:local || stop "Something went wrong. Copy the text above and send it to Claude."
(sleep 6; open "http://localhost:3000") &
echo "The site: http://localhost:3000   Keep this window open while using it."
npm run dev
