#!/usr/bin/env bash

set -euo pipefail

UUID="screen-timeout@zorin.local"
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
SOURCE_DIR="$SCRIPT_DIR"
DEST_DIR="$HOME/.local/share/gnome-shell/extensions/$UUID"

echo "Instalando $UUID..."
mkdir -p "$DEST_DIR"
install -m 0644 "$SOURCE_DIR/metadata.json" "$DEST_DIR/metadata.json"
install -m 0644 "$SOURCE_DIR/extension.js" "$DEST_DIR/extension.js"

STAGING_DIR="$(mktemp -d)"
trap 'rm -rf "$STAGING_DIR"' EXIT
install -m 0644 "$SOURCE_DIR/metadata.json" "$STAGING_DIR/metadata.json"
install -m 0644 "$SOURCE_DIR/extension.js" "$STAGING_DIR/extension.js"

echo "Creando paquete ZIP limpio..."
gnome-extensions pack --force --out-dir "$SCRIPT_DIR" "$STAGING_DIR"

echo "Instalación local completada en: $DEST_DIR"
echo "Paquete creado en: $SCRIPT_DIR/$UUID.shell-extension.zip"
