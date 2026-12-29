#!/usr/bin/env python3
"""Aplica a marca Bethel sobre uma cópia limpa do código-fonte original.

Uso: python3 rebrand.py <pasta-do-fonte>
Falha em voz alta se algum ponto esperado sumir numa versão nova, para nada sair sem marca.
Os avisos de copyright e licença (LICENSE.txt, COPYRIGHT.txt e a tela de licenças) ficam intactos:
a licença MIT exige.
"""
import pathlib, re, shutil, sys

ROOT = pathlib.Path(__file__).resolve().parent
BRAND = ROOT.parent / "brand" / "out"
SITE = "https://bethel.rabts.com"
SRC = pathlib.Path(sys.argv[1]).resolve()

def read(p): return (SRC / p).read_text(encoding="utf-8")
def put(f, s):
    # open() em vez de write_text(newline=...), que só existe a partir do Python 3.10
    with open(f, "w", encoding="utf-8", newline="\n") as h:
        h.write(s)
def write(p, s): put(SRC / p, s)

def sub(path, pattern, repl, count=0):
    s, n = re.subn(pattern, repl, read(path), count=count)
    if not n:
        sys.exit(f"ERRO: padrão não encontrado em {path}: {pattern}")
    write(path, s)

def copy(asset, dest):
    if not (SRC / dest).exists():
        sys.exit(f"ERRO: arquivo de marca sumiu do fonte: {dest}")
    shutil.copyfile(BRAND / asset, SRC / dest)

# 1. identidade
sub("version.py", r'short_name = "godot"', 'short_name = "bethel"')
sub("version.py", r'name = "Godot Engine"', 'name = "Bethel Engine"')
sub("version.py", r'website = "[^"]*"', f'website = "{SITE}"')

# 2. telas de abertura (editor e jogos exportados) e ícones
copy("splash.png", "main/splash.png")
copy("app_icon.png", "main/app_icon.png")
for name in ["Logo", "TitleBarLogo", "DefaultProjectIcon", "Godot", "GodotMonochrome", "GodotFile"]:
    copy(f"{name}.svg", f"editor/icons/{name}.svg")
for ico in ["godot.ico", "godot_console.ico"]:
    copy("app.ico", f"platform/windows/{ico}")
if (SRC / "icon.svg").exists():
    copy("icon.svg", "icon.svg")

# 3. metadados do executável do Windows
for rc in (SRC / "platform/windows").glob("godot_res*.rc"):
    s = rc.read_text(encoding="utf-8")
    s = s.replace('"CompanyName",            "Godot Engine"', '"CompanyName",            "Rabts"')
    s = s.replace('"Info",                   "https://godotengine.org"', f'"Info",                   "{SITE}"')
    put(rc, s)

# 4. atualização e modelos de exportação passam a vir do nosso servidor
sub("editor/project_manager/engine_update_label.cpp", r"https://godotengine\.org/versions\.json", f"{SITE}/versions.json")
sub("editor/project_manager/engine_update_label.cpp", r'"https://godotengine\.org/download/archive/" \+ available_newer_version', f'"{SITE}/download/"')
sub("editor/export/export_template_manager.cpp", r"https://godotengine\.org/mirrorlist/", f"{SITE}/mirrorlist/")

# 5. links de comunidade e apoio
for f in ["editor/editor_node.cpp", "editor/project_manager/project_manager.cpp"]:
    sub(f, r'"https://(forum\.godotengine\.org/|godotengine\.org/community|fund\.godotengine\.org/\?ref=[a-z_]+)"', f'"{SITE}/"')

# 6. nome visível nos textos da interface e nas traduções
LITERAL = re.compile(r'"(?:\\.|[^"\\\n])*"')
NAME = re.compile(r"\bGodot Engine\b|\bGodot\b")
# nomes técnicos e créditos que não podem mudar
KEEP = re.compile(r"Physics|Godot 3|SNAME|contributors|Juan Linietsky|Copyright|COPYRIGHT|LICENSE|license|#include|ProjectSettings|GLOBAL_")
SKIP = {"editor_about.cpp", "license.gen.cpp", "authors.gen.cpp", "donors.gen.cpp"}

def rename(literal):
    # literal sem espaço é identificador (nome de ícone, chave etc.): não muda
    if " " not in literal:
        return literal
    return NAME.sub(lambda m: "Bethel Engine" if m.group(0) == "Godot Engine" else "Bethel", literal)

changed = 0
for folder in ["editor", "main", "platform", "scene", "modules"]:
    for f in (SRC / folder).rglob("*.cpp"):
        if f.name in SKIP or f.name.endswith(".gen.cpp") or "thirdparty" in f.parts:
            continue
        lines = f.read_text(encoding="utf-8").split("\n")
        out = [l if KEEP.search(l) or l.lstrip().startswith(("//", "*", "/*")) else LITERAL.sub(lambda m: rename(m.group(0)), l) for l in lines]
        if out != lines:
            put(f, "\n".join(out))
            changed += 1
for po in (SRC / "editor/translations").rglob("*.po*"):
    s = po.read_text(encoding="utf-8")
    out = "\n".join(l if KEEP.search(l) or not l.startswith(("msgid", "msgstr", '"')) else rename(l) for l in s.split("\n"))
    if out != s:
        put(po, out)
        changed += 1

if changed < 20:
    sys.exit(f"ERRO: só {changed} arquivos de texto mudaram; a estrutura do fonte mudou?")
# 7. pacote do macOS (nome, ícone e identificador do aplicativo)
for name in ["Info.plist", "Info_arm64.plist", "Info_x86_64.plist"]:
    plist = f"misc/dist/macos_tools.app/Contents/{name}"
    if not (SRC / plist).exists():
        continue
    s = read(plist)
    s = re.sub(r"(<key>CFBundle(?:Display)?Name</key>\s*<string>)Godot(</string>)", r"\1Bethel\2", s)
    s = re.sub(r"(<key>CFBundleExecutable</key>\s*<string>)Godot(</string>)", r"\1Bethel\2", s)
    s = s.replace("GodotLG", "Bethel").replace("org.godotengine.godot<", "com.rabts.bethel<").replace("Godot Engine ", "Bethel ")
    write(plist, s)

print(f"Marca Bethel aplicada ({changed} arquivos de texto).")
