#!/bin/zsh
set -eu
cd "${0:A:h}"
if ! command -v node >/dev/null && [[ -s "${NVM_DIR:-$HOME/.nvm}/nvm.sh" ]]; then
  source "${NVM_DIR:-$HOME/.nvm}/nvm.sh"
fi
if ! command -v node >/dev/null; then
  echo "Install Node.js 22.13+ and run npm ci, then npm start from this folder."
  exit 1
fi
if [[ ! -d node_modules/ws ]]; then npm ci --ignore-scripts --no-audit --no-fund; fi
exec node subtitles/server.mjs --open
