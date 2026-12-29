#!/usr/bin/env bash
# Compila o editor do macOS em um Mac comum, sem Xcode, sem sudo e sem abrir janelas.
# Tudo fica dentro de ~/bethel-build. Uso: mac-local.sh <versao>   (ex.: 4.8-stable)
set -euo pipefail
V=$1
B="$HOME/bethel-build"
mkdir -p "$B/out"; cd "$B"
export PYTHONDONTWRITEBYTECODE=1

[ -d repo ] || git clone -q --depth 1 https://github.com/rabts-br/bethel.git repo
git -C repo pull -q
[ -x venv/bin/scons ] || { python3 -m venv venv; venv/bin/pip -q install scons zstandard; }
[ -d MoltenVK ] || curl -sSfL https://github.com/KhronosGroup/MoltenVK/releases/latest/download/MoltenVK-macos.tar | tar x

if [ ! -f "src-$V/.bethel-pronto" ]; then
  rm -rf "src-$V"
  git clone -q --depth 1 --branch "$V" https://github.com/godotengine/godot.git "src-$V"
  venv/bin/python repo/engine/rebrand.py "src-$V"
  touch "src-$V/.bethel-pronto"
fi

flags="platform=macos target=editor production=yes debug_symbols=no accesskit=no metal=no lto=none vulkan_sdk_path=$B"
for a in x86_64 arm64; do
  echo "== $V $a $(date)"
  (cd "src-$V" && "$B/venv/bin/scons" $flags arch=$a -j2)
done
bash repo/engine/ci/package.sh macos "src-$V" out "$V"
echo "== PRONTO $V $(date)"
ls -l out
