#!/usr/bin/env bash
# Empacota os binários já compilados. Uso: package.sh <linux|windows|macos> <fonte> <saida> <versao>
set -euo pipefail
os=$1; src=$(cd "$2" && pwd); mkdir -p "$3"; out=$(cd "$3" && pwd); ver=$4
here=$(cd "$(dirname "$0")" && pwd)
tmp=$(mktemp -d)
cp "$src/LICENSE.txt" "$tmp/LICENSE-ENGINE.txt"
cp "$src/COPYRIGHT.txt" "$tmp/THIRD-PARTY.txt"
# a revisão vai junto do lançamento, para o aviso de atualização
cp "$src/bethel_build.txt" "$out/BUILD"
case $os in
  linux)
    install -m755 "$src"/bin/*.linuxbsd.editor.x86_64 "$tmp/bethel"
    cp "$here/../../brand/out/icon-256.png" "$tmp/bethel.png"
    cp "$here/linux-install.sh" "$tmp/install.sh"; chmod +x "$tmp/install.sh"
    tar -C "$tmp" -cJf "$out/Bethel-$ver-linux-x86_64.tar.xz" . ;;
  windows)
    cp "$src"/bin/*.windows.editor.x86_64.exe "$tmp/Bethel.exe"
    cp "$src"/bin/*.windows.editor.x86_64.console.exe "$tmp/Bethel_console.exe" 2>/dev/null || true
    (cd "$tmp" && 7z a -bso0 "$out/Bethel-$ver-windows-x86_64.zip" .)
    makensis -V2 -DVERSION="$ver" -DSRC="$(cygpath -w "$tmp")" -DOUT="$(cygpath -w "$out/Bethel-$ver-windows-setup.exe")" "$(cygpath -w "$here/windows.nsi")"
    # "_sc_" ao lado do executável deixa a versão portátil guardar tudo na própria pasta.
    # Entra só no zip, depois de montado o instalador.
    : > "$tmp/_sc_"; (cd "$tmp" && 7z a -bso0 "$out/Bethel-$ver-windows-x86_64.zip" _sc_) ;;
  macos)
    cp -R "$src/misc/dist/macos_tools.app" "$tmp/Bethel.app"
    app="$tmp/Bethel.app/Contents"; mkdir -p "$app/MacOS" "$app/Resources"
    lipo -create "$src"/bin/*.macos.editor.x86_64 "$src"/bin/*.macos.editor.arm64 -output "$app/MacOS/Bethel"
    chmod +x "$app/MacOS/Bethel"
    rm -f "$app/Resources/Assets.car"
    set_icon=$(mktemp -d)/Bethel.iconset; mkdir -p "$set_icon"
    for s in 16 32 128 256 512; do
      sips -z $s $s "$here/../../brand/out/icon-1024.png" --out "$set_icon/icon_${s}x${s}.png" >/dev/null
      sips -z $((s*2)) $((s*2)) "$here/../../brand/out/icon-1024.png" --out "$set_icon/icon_${s}x${s}@2x.png" >/dev/null
    done
    iconutil -c icns "$set_icon" -o "$app/Resources/Bethel.icns"
    cp "$tmp/LICENSE-ENGINE.txt" "$tmp/THIRD-PARTY.txt" "$app/Resources/"
    rm "$tmp/LICENSE-ENGINE.txt" "$tmp/THIRD-PARTY.txt"
    codesign --force --deep -s - "$tmp/Bethel.app"
    ln -s /Applications "$tmp/Applications"
    hdiutil create -quiet -volname Bethel -srcfolder "$tmp" -ov -format UDZO "$out/Bethel-$ver-macos.dmg" ;;
esac
rm -rf "$tmp"
