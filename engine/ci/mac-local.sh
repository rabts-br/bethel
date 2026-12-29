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
# o SCons pede Python 3.10+; se o do sistema for mais antigo, baixa um só para esta pasta
export UV_CACHE_DIR="$B/uv-cache" UV_PYTHON_INSTALL_DIR="$B/python"
if ! venv/bin/python -c 'import sys; sys.exit(sys.version_info < (3, 10))' 2>/dev/null; then
  if [ ! -x uv/uv ]; then
    mkdir -p uv
    curl -sSfL "https://github.com/astral-sh/uv/releases/latest/download/uv-$(uname -m | sed s/arm64/aarch64/)-apple-darwin.tar.gz" | tar xz -C uv --strip-components=1
  fi
  rm -rf venv
  uv/uv venv -q --seed --python 3.12 venv
fi
[ -x venv/bin/scons ] || venv/bin/pip -q install scons zstandard
[ -d MoltenVK ] || curl -sSfL https://github.com/KhronosGroup/MoltenVK/releases/latest/download/MoltenVK-macos.tar | tar x

if [ ! -f "src-$V/.bethel-pronto" ]; then
  rm -rf "src-$V"
  git clone -q --depth 1 --branch "$V" https://github.com/godotengine/godot.git "src-$V"
  venv/bin/python repo/engine/rebrand.py "src-$V"
  touch "src-$V/.bethel-pronto"
fi

flags="platform=macos target=editor production=yes debug_symbols=no accesskit=no metal=no lto=none angle=no vulkan_sdk_path=$B/MoltenVK/MoltenVK/static/MoltenVK.xcframework"
for a in x86_64 arm64; do
  echo "== $V $a $(date)"
  (cd "src-$V" && "$B/venv/bin/scons" $flags arch=$a -j2)
done
bash repo/engine/ci/package.sh macos "src-$V" out "$V"
echo "== PRONTO $V $(date)"
ls -l out
