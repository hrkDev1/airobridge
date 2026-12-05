#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "${BASH_SOURCE[0]}")/.." && pwd)"
cd "$ROOT_DIR"

if [[ ! -f "configs/airbridge.toml" ]]; then
  cp configs/airbridge.example.toml configs/airbridge.toml
  echo "Created configs/airbridge.toml from example template."
fi

mkdir -p data transfers
echo "Local runtime directories initialized."