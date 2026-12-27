#!/usr/bin/env bash
set -euo pipefail

cd "$(dirname "${BASH_SOURCE[0]}")/.."

if ! command -v npm >/dev/null; then
  if [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
    set +u
    source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
    nvm use node
    set -u
  else
    echo 'Install or activate Node.js before running this script.' >&2
    exit 1
  fi
fi

for binary in "${TRACEGAP_FFMPEG:-ffmpeg}" "${TRACEGAP_FFPROBE:-ffprobe}"; do
  if ! command -v "$binary" >/dev/null; then
    echo "Missing $binary. Set TRACEGAP_FFMPEG and TRACEGAP_FFPROBE to the installed binaries." >&2
    exit 1
  fi
done

if [[ ! -x node_modules/.bin/vite ]]; then
  npm ci
fi
npm run build

preview_url=http://127.0.0.1:4173
mkdir -p demo/raw
node_modules/.bin/vite preview --host 127.0.0.1 --port 4173 --strictPort >demo/raw/preview.log 2>&1 &
preview_pid=$!
trap 'kill "$preview_pid" 2>/dev/null || true' EXIT

for ((attempt = 0; attempt < 50; attempt++)); do
  if ! kill -0 "$preview_pid" 2>/dev/null; then
    cat demo/raw/preview.log >&2
    exit 1
  fi
  if curl --noproxy '*' --fail --silent "$preview_url" >/dev/null; then
    break
  fi
  sleep 0.2
done
curl --noproxy '*' --fail --silent "$preview_url" >/dev/null

TRACEGAP_BASE_URL="$preview_url" npm run capture
echo 'Upload demo/tracegap.mp4. Screenshots are in demo/assets/.'
npm run test:browser -- --reporter=line
