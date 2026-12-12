#!/usr/bin/env bash
# Gates Crash arcade launcher for Linux / macOS.
cd "$(dirname "$0")"
command -v node >/dev/null || { echo "Install Node.js from https://nodejs.org first."; exit 1; }
node server/server.js --port 8080 &
sleep 2
URL="http://localhost:8080/?kiosk"
FLAGS="--kiosk --autoplay-policy=no-user-gesture-required --no-first-run --user-data-dir=$PWD/data/chrome-profile"
for b in google-chrome chromium chromium-browser "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome"; do
  if command -v "$b" >/dev/null 2>&1 || [ -x "$b" ]; then "$b" $FLAGS "$URL"; exit; fi
done
echo "Open $URL in a browser."
wait
