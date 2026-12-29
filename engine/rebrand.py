#!/usr/bin/env python3
"""Aplica a marca Bethel sobre uma cópia limpa do código-fonte original.

Uso: python3 rebrand.py <pasta-do-fonte>
Falha em voz alta se algum ponto esperado sumir numa versão nova, para nada sair sem marca.
Os avisos de copyright e licença (LICENSE.txt, COPYRIGHT.txt e a tela de licenças) ficam intactos:
a licença MIT exige.
"""
import json, os, pathlib, re, shutil, subprocess, sys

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

# 7b. modelos de Android, iOS e macOS: ícones, imagem de abertura e textos
mobile = BRAND / "mobile"
for asset in sorted(f for f in mobile.rglob("*") if f.is_file()):
    dest = asset.relative_to(mobile).as_posix()
    if (SRC / dest).exists():
        copy(f"mobile/{dest}", dest)
    elif "/mipmap" not in dest:
        sys.exit(f"ERRO: arquivo de marca sumiu do fonte: {dest}")
for strings in (SRC / "platform/android/java/lib/src/main/res").glob("values*/strings.xml"):
    s = strings.read_text(encoding="utf-8")
    put(strings, re.sub(r">[^<]*<", lambda m: re.sub(r"\bGodot Engine\b|\bGodot\b", "Bethel", m.group(0)), s))

# 8. aberturas animadas (programa e jogos) no lugar da imagem estática
def gd_string(text):
    '''Texto como constante do GDScript (mesmas regras de escape do JSON).'''
    return json.dumps(text, ensure_ascii=False)

def tool_source():
    '''tool.gd com o endereço do site, os modelos de jogo e a ponte do editor embutidos.'''
    base = ROOT / "templates"
    templates = {}
    for slug, info in json.loads((base / "index.json").read_text(encoding="utf-8")).items():
        files = {f.name: f.read_text(encoding="utf-8") for f in sorted((base / slug).iterdir()) if f.is_file()}
        templates[slug] = {**info, "files": files}
    bridge = (ROOT.parent / "site/mcp/bethel-mcp.mjs").read_text(encoding="utf-8").split("const PLUGIN_GD = String.raw`", 1)[1].split("`;\n", 1)[0]
    source = (SPLASH / "tool.gd").read_text(encoding="utf-8").replace("__SITE__", os.environ.get("BETHEL_SITE") or SITE)
    return (source + "\nconst BETHEL_TEMPLATES := " + gd_string(json.dumps(templates, ensure_ascii=False))
            + "\nconst BETHEL_BRIDGE := " + gd_string(bridge) + "\n")

def bytes_c(nome, dados):
    return f"static const unsigned char {nome}[] = {{ " + ",".join(map(str, dados)) + " };\n"

SPLASH = ROOT / "splash"
# revisão da Bethel: momento do último commit; o programa avisa quando o servidor tem uma maior
BUILD = os.environ.get("BETHEL_BUILD") or subprocess.check_output(["git", "-C", str(ROOT), "log", "-1", "--format=%ct"], text=True).strip()
put(SRC / "bethel_build.txt", BUILD + "\n")
UPDATE = (SPLASH / "update.gd").read_text(encoding="utf-8").replace("__SITE__", os.environ.get("BETHEL_SITE") or SITE).replace("__BUILD__", BUILD)
put(SRC / "main/bethel_splash_data.h", "#pragma once\n// Gerado por engine/rebrand.py. Fonte Plus Jakarta Sans: OFL-1.1.\n"
    + bytes_c("BETHEL_SPLASH_GAME", (SPLASH / "game.gd").read_bytes() + b"\0")
    + bytes_c("BETHEL_SPLASH_APP", (SPLASH / "app.gd").read_bytes() + b"\0")
    + bytes_c("BETHEL_UPDATE", UPDATE.encode() + b"\0")
    + bytes_c("BETHEL_AGENT", (SPLASH / "agent.gd").read_bytes() + b"\0")
    + bytes_c("BETHEL_TOOL", tool_source().encode() + b"\0")
    + bytes_c("BETHEL_SPLASH_FONT", (SPLASH / "PlusJakartaSans.ttf").read_bytes()))

M = "main/main.cpp"
def insert(path, anchor, text, before=False):
    s = read(path)
    if s.count(anchor) != 1:
        sys.exit(f"ERRO: ponto de inserção mudou em {path}: {anchor!r} aparece {s.count(anchor)}x")
    write(path, s.replace(anchor, text + anchor if before else anchor + text))

SETTING = 'GLOBAL_DEF_BASIC("application/boot_splash/bethel_animation", true)'
insert(M, '#include "core/io/resource_loader.h"\n', '#include "main/bethel_splash_data.h"\n#include "scene/gui/control.h"\n#include "scene/main/canvas_layer.h"\n')
insert(M, "int Main::start() {", """// Coloca a abertura animada da Bethel por cima de tudo. Falso se este binário não tem GDScript.
static bool bethel_splash_add(SceneTree *p_tree, const unsigned char *p_source, const String &p_next) {
	Object *object = ClassDB::instantiate(SNAME("GDScript"));
	Ref<Script> splash_script = Ref<Script>(Object::cast_to<Script>(object));
	if (splash_script.is_null()) {
		return false;
	}
	splash_script->set_source_code(String::utf8((const char *)p_source));
	if (splash_script->reload() != OK) {
		return false;
	}
	PackedByteArray font;
	font.resize(sizeof(BETHEL_SPLASH_FONT));
	memcpy(font.ptrw(), BETHEL_SPLASH_FONT, sizeof(BETHEL_SPLASH_FONT));
	Control *splash = memnew(Control);
	splash->set_script(splash_script);
	splash->set("fonte_dados", font);
	if (!p_next.is_empty()) {
		splash->set("proxima", p_next);
	}
	CanvasLayer *layer = memnew(CanvasLayer);
	layer->set_layer(128);
	layer->add_child(splash);
	p_tree->get_root()->add_child(layer);
	return true;
}

""", before=True)
insert(M, '		const bool boot_logo_image = GLOBAL_DEF_BASIC("application/boot_splash/show_image", true);\n', f"		{SETTING};\n")

# jogo: a abertura entra primeiro e carrega a cena principal; testes, headless, gravação de
# vídeo, "rodar cena atual" e splash próprio seguem como antes
insert(M, "			if (!game_path.is_empty()) {\n				Node *scene = nullptr;\n", f"""			const bool bethel_animation = bool({SETTING}) && !game_path.is_empty() && !cmdline_tool && !movie_writer &&
					DisplayServer::get_singleton()->get_name() != "headless" && OS::get_singleton()->get_cmdline_user_args().is_empty() &&
					String(GLOBAL_DEF_BASIC("application/boot_splash/image", String())).is_empty() &&
					local_game_path == ResourceUID::ensure_path(String(GLOBAL_GET("application/run/main_scene")));
			const bool bethel_deferred = bethel_animation && bethel_splash_add(sml, BETHEL_SPLASH_GAME, local_game_path);

""", before=True)
s = read(M)
old = s[s.index("				Node *scene = nullptr;\n				Ref<PackedScene> scenedata"):s.index("				sml->add_current_scene(scene);\n")+len("				sml->add_current_scene(scene);\n")]
new = "				if (!bethel_deferred) {\n" + "".join("\t" + l + "\n" if l else "\n" for l in old.rstrip("\n").split("\n")) + "				}\n"
write(M, s.replace(old, new))

# programa: a abertura toca sobre o Gerenciador de Projetos
insert(M, "			sml->get_root()->add_child(pmanager);\n", """			if (DisplayServer::get_singleton()->get_name() != "headless" && OS::get_singleton()->get_cmdline_user_args().is_empty()) {
				bethel_splash_add(sml, BETHEL_SPLASH_APP, String());
			}
""")

# aviso de atualização no Gerenciador de Projetos (só com o modo de rede ligado)
insert(M, "static bool bethel_splash_add(SceneTree *p_tree, const unsigned char *p_source, const String &p_next) {", """#ifdef TOOLS_ENABLED
static void bethel_update_add(SceneTree *p_tree) {
	Object *object = ClassDB::instantiate(SNAME("GDScript"));
	Ref<Script> update_script = Ref<Script>(Object::cast_to<Script>(object));
	if (update_script.is_null()) {
		return;
	}
	update_script->set_source_code(String::utf8((const char *)BETHEL_UPDATE));
	if (update_script->reload() != OK) {
		return;
	}
	Node *node = memnew(Node);
	node->set_script(update_script);
	p_tree->get_root()->add_child(node);
}
#endif

""", before=True)
s = read(M)
call = "				bethel_splash_add(sml, BETHEL_SPLASH_APP, String());\n			}\n"
if s.count(call) != 1:
    sys.exit("ERRO: ponto do aviso de atualização mudou")
write(M, s.replace(call, call + """#ifdef TOOLS_ENABLED
			if (DisplayServer::get_singleton()->get_name() != "headless" && OS::get_singleton()->get_cmdline_user_args().is_empty() &&
					int(EDITOR_GET("network/connection/network_mode")) == EditorSettings::NETWORK_ONLINE) {
				bethel_update_add(sml);
			}
#endif
"""))
# a rede vem ligada, para o aviso de atualização e a loja funcionarem desde o primeiro uso
sub("editor/settings/editor_settings.cpp", r"int network_mode = 0;", "int network_mode = 1;")

# teste por agentes: ligado só por argumento de linha de comando, e só no editor/portátil
insert(M, "static bool bethel_splash_add(SceneTree *p_tree, const unsigned char *p_source, const String &p_next) {", """#ifdef TOOLS_ENABLED
static void bethel_agent_add(SceneTree *p_tree) {
	bool wanted = false;
	for (const String &arg : OS::get_singleton()->get_cmdline_user_args()) {
		wanted = wanted || arg == "--bethel-check" || arg.begins_with("--bethel-test=");
	}
	if (!wanted) {
		return;
	}
	Object *object = ClassDB::instantiate(SNAME("GDScript"));
	Ref<Script> agent_script = Ref<Script>(Object::cast_to<Script>(object));
	if (agent_script.is_null()) {
		return;
	}
	agent_script->set_source_code(String::utf8((const char *)BETHEL_AGENT));
	if (agent_script->reload() != OK) {
		return;
	}
	Node *node = memnew(Node);
	node->set_script(agent_script);
	p_tree->get_root()->add_child(node);
}
#endif

""", before=True)
# entra antes dos autoloads, para os erros deles também serem recolhidos
anchor = "			if (!game_path.is_empty() || !script.is_empty()) {\n"
insert(M, anchor, """#ifdef TOOLS_ENABLED
			if (!editor && !project_manager && script.is_empty()) {
				bethel_agent_add(sml);
			}
#endif
""", before=True)

# ferramentas embutidas: --bethel-new, --bethel-store e --bethel-mcp (roda tool.gd sem janela e sem projeto)
insert(M, '		} else if (arg == "--" || arg == "++") {\n', """#ifdef TOOLS_ENABLED
		} else if (arg == "--bethel-new" || arg == "--bethel-store" || arg == "--bethel-mcp") {
			main_args.push_back(arg);
			adding_user_args = true; // o que vem depois é da ferramenta
			cmdline_tool = true;
			audio_driver = NULL_AUDIO_DRIVER;
			display_driver = NULL_DISPLAY_DRIVER;
			Engine::get_singleton()->_print_header = false;
#endif
""", before=True)
insert(M, "	main_timer_sync.init(OS::get_singleton()->get_ticks_usec());\n	List<String> args = OS::get_singleton()->get_cmdline_args();\n", """
#ifdef TOOLS_ENABLED
	if (args.find("--bethel-new") || args.find("--bethel-store") || args.find("--bethel-mcp")) {
		Ref<Script> tool_script = Ref<Script>(Object::cast_to<Script>(ClassDB::instantiate(SNAME("GDScript"))));
		ERR_FAIL_COND_V(tool_script.is_null(), EXIT_FAILURE);
		tool_script->set_source_code(String::utf8((const char *)BETHEL_TOOL));
		ERR_FAIL_COND_V(tool_script->reload() != OK, EXIT_FAILURE);
		SceneTree *tool_loop = memnew(SceneTree);
		tool_loop->set_script(tool_script);
		OS::get_singleton()->set_main_loop(tool_loop);
		return EXIT_SUCCESS;
	}
#endif
""")

# no Windows, ler o stdin linha a linha quando o conector MCP pedir (nos outros sistemas já é assim)
insert("platform/windows/os_windows.cpp", "	Vector<uint8_t> data;\n	data.resize(p_buffer_size);\n	DWORD count = 0;\n	if (ReadFile(GetStdHandle(STD_INPUT_HANDLE), data.ptrw(), data.size(), &count, nullptr)) {\n		return String::utf8(", """	if (has_environment("BETHEL_LINE_STDIN")) {
		LocalVector<char> bytes;
		char c = 0;
		DWORD got = 0;
		while (ReadFile(GetStdHandle(STD_INPUT_HANDLE), &c, 1, &got, nullptr) && got == 1 && c != '\\n') {
			if (c != '\\r') {
				bytes.push_back(c);
			}
		}
		return bytes.is_empty() ? String() : String::utf8(bytes.ptr(), bytes.size());
	}

""", before=True)

# a loja do Godot continua sendo a principal (abre primeiro); a Loja Bethel é a segunda opção
insert("editor/settings/editor_settings.cpp", '	default_urls["godotengine.org (Official)"] = "https://store.godotengine.org/api/v1";\n',
       '	default_urls["Loja Bethel"] = "%s/loja/api/v1";\n' % (os.environ.get("BETHEL_SITE") or SITE))

# imagem estática lisa, na mesma cor da animação, para não aparecer logo duas vezes
sub("main/main_builders.py", r"boot_splash_bg_color = Color\(0\.14, 0\.14, 0\.14\)", "boot_splash_bg_color = Color(0.043137, 0.043137, 0.058824)")
copy("blank.png", "main/splash.png")

# licença da fonte nos avisos de terceiros
insert("COPYRIGHT.txt", "Files: thirdparty/fonts/Inter*.woff2\n", """Files: main/bethel_splash_data.h
Comment: Plus Jakarta Sans font (Bethel splash screen)
Copyright: 2020, The Plus Jakarta Sans Project Authors
License: OFL-1.1

""", before=True)

print(f"Marca Bethel aplicada ({changed} arquivos de texto).")
