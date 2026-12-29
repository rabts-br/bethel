#!/usr/bin/env sh
# Instala a Bethel para o usuário atual (sem sudo).
set -e
dir="$(cd "$(dirname "$0")" && pwd)"
app="$HOME/.local/share/bethel-app"
mkdir -p "$app" "$HOME/.local/share/applications" "$HOME/.local/bin"
cp "$dir/bethel" "$dir/bethel.png" "$dir/LICENSE-ENGINE.txt" "$dir/THIRD-PARTY.txt" "$app/"
ln -sf "$app/bethel" "$HOME/.local/bin/bethel"
cat > "$HOME/.local/share/applications/com.rabts.bethel.desktop" <<DESKTOP
[Desktop Entry]
Type=Application
Name=Bethel
Comment=Home of creation.
Exec="$app/bethel" %f
Icon=$app/bethel.png
Categories=Development;IDE;
Terminal=false
DESKTOP
echo "Bethel instalada. Abra pelo menu de aplicativos ou com o comando: bethel"
