#!/usr/bin/env bash
# Acrescenta arquivos a um lançamento sem apagar o que outra compilação já publicou.
# Uso: publish.sh <versao> <pasta-dos-arquivos> <pasta-dos-modelos>
# Os modelos novos entram por cima dos que já estão no pacote; o SHA256SUMS é juntado.
set -euo pipefail
V=$1; dist=$2; tpl=$3; tag="v$V"; here=$(cd "$(dirname "$0")" && pwd)
mkdir -p "$dist"
old=$(mktemp -d)
gh release download "$tag" -p '*-export-templates.tpz' -p SHA256SUMS -D "$old" || true
if [ -d "$tpl" ] && [ -n "$(ls -A "$tpl")" ]; then
  all=$(mktemp -d)
  if ls "$old"/*.tpz >/dev/null 2>&1; then
    unzip -q "$old"/*.tpz -d "$old/x"; cp "$old"/x/templates/* "$all/"
  fi
  cp "$tpl"/* "$all/"
  bash "$here/templates.sh" "$all" "$dist" "$V"
fi
[ -n "$(ls -A "$dist")" ] || { echo "nada para publicar"; exit 1; }
(cd "$dist" && sha256sum -- * > "$old/new")
# fica a soma nova de cada arquivo enviado agora e a antiga dos demais
awk 'NR==FNR {seen[$2]=1; print; next} !($2 in seen)' "$old/new" <(cat "$old/SHA256SUMS" 2>/dev/null) > "$dist/SHA256SUMS"
gh release upload "$tag" "$dist"/* --clobber
