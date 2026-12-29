#!/usr/bin/env bash
# Baixa o código original de uma versão para ./src e aplica a marca. Uso: source.sh <versao>
set -euo pipefail
v=$1
case "$v" in
  *-stable) git clone -q --depth 1 --branch "$v" https://github.com/godotengine/godot.git src ;;
  # as versões de teste não têm marcação no repositório do código: vêm no pacote do lançamento
  *) mkdir src
     curl -sSfL "https://github.com/godotengine/godot-builds/releases/download/$v/godot-$v.tar.xz" | tar xJ -C src --strip-components=1 ;;
esac
python3 engine/rebrand.py src || python engine/rebrand.py src
