#!/usr/bin/env sh
set -e
cd "$(dirname "$0")"
if ! command -v node >/dev/null 2>&1; then
  echo "Node.js was not found. Install Node.js LTS and run this script again."
  exit 1
fi
PORT=5500 node server.js
