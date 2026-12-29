#!/usr/bin/env bash
# Junta os modelos de exportação de todas as plataformas num .tpz. Uso: templates.sh <pasta> <saida> <versao>
set -euo pipefail
in=$(cd "$1" && pwd); mkdir -p "$2"; out=$(cd "$2" && pwd); ver=$3
t=$(mktemp -d)/templates; mkdir -p "$t"
cp "$in"/* "$t/"
echo "${ver/-/.}" > "$t/version.txt"
(cd "$(dirname "$t")" && zip -qr "$out/Bethel-$ver-export-templates.tpz" templates)
