#!/usr/bin/env sh
# Bethel portátil para agentes e automação (Linux). Sem sudo, sem instalar nada, sem abrir janela.
# Uso: curl -fsSL https://bethel.rabts.com/install.sh | sh -s -- [--dir PASTA] [--templates] [--preview]
set -eu
site="https://bethel.rabts.com"
dir="./bethel"; templates=0; channel="stable"
while [ $# -gt 0 ]; do
  case $1 in
    --dir) dir=$2; shift 2 ;;
    --templates) templates=1; shift ;;
    --preview) channel="preview"; shift ;;
    *) echo "opção desconhecida: $1" >&2; exit 2 ;;
  esac
done
[ "$(uname -s)-$(uname -m)" = "Linux-x86_64" ] || { echo "este script é para Linux x86_64; no Windows use install.ps1 (macOS ainda não publicado)" >&2; exit 1; }
for c in curl tar xz sha256sum python3; do command -v $c >/dev/null || { echo "falta o comando: $c" >&2; exit 1; }; done
tmp=$(mktemp -d); trap 'rm -rf "$tmp"' EXIT
curl -fsSL "$site/download/manifest.json" -o "$tmp/manifest.json"
pick() { python3 -I -c '
import json,sys
r=json.load(open(sys.argv[1]))[sys.argv[2]]
f=next(f for f in r["files"] if f["name"].endswith(sys.argv[3]))
print(r["version"], f["url"], f["sha256"])' "$tmp/manifest.json" "$channel" "$1"; }
fetch() { # url sha256 destino
  curl -fsSL --retry 3 "$site$1" -o "$3"
  echo "$2  $3" | sha256sum -c --quiet - || { echo "arquivo corrompido: $1" >&2; exit 1; }
}
set -- $(pick linux-x86_64.tar.xz); version=$1
echo "Bethel $version -> $dir" >&2
fetch "$2" "$3" "$tmp/pkg.tar.xz"
mkdir -p "$dir"; tar -xJf "$tmp/pkg.tar.xz" -C "$dir"
: > "$dir/_sc_"   # modo portátil: configurações e modelos ficam dentro da pasta
if [ $templates -eq 1 ]; then
  command -v unzip >/dev/null || { echo "falta o comando: unzip" >&2; exit 1; }
  set -- $(pick export-templates.tpz)
  fetch "$2" "$3" "$tmp/templates.tpz"
  target="$dir/editor_data/export_templates/$(echo "$version" | tr '-' '.')"
  mkdir -p "$target"; unzip -qo "$tmp/templates.tpz" -d "$tmp/t"; mv "$tmp"/t/templates/* "$target/"
fi
echo "Pronto. Executável:" >&2
echo "$(cd "$dir" && pwd)/bethel"
