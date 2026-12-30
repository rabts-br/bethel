extends SceneTree
## Ferramentas embutidas na Bethel (editor e versão portátil):
##   bethel --bethel-new <modelo> <pasta>          cria um jogo pronto (funciona sem internet)
##   bethel --bethel-store list                    mostra o que há na Loja Bethel
##   bethel --bethel-store install <item> <pasta>  baixa da loja para o projeto
##   bethel --bethel-mcp [pasta]                   conector MCP para agentes (sem Node)
@warning_ignore_start("inferred_declaration", "untyped_declaration", "return_value_discarded", "unsafe_method_access", "unsafe_property_access", "unsafe_cast", "unsafe_call_argument", "integer_division", "narrowing_conversion")

const SITE := "__SITE__"
const VERSAO := "2.0.0"

var _modo := ""
var _args: PackedStringArray
var _projeto := ""


func _initialize() -> void:
	_args = OS.get_cmdline_user_args()
	for a: String in OS.get_cmdline_args():
		if a in ["--bethel-new", "--bethel-store", "--bethel-mcp"]:
			_modo = a
	var codigo := 0
	match _modo:
		"--bethel-new": codigo = _cmd_novo()
		"--bethel-store": codigo = _cmd_loja()
		"--bethel-mcp": _servir()
	quit(codigo)


func _absoluto(p: String) -> String:
	if p.is_absolute_path():
		return p.simplify_path()
	var base: String = OS.get_environment("CD" if OS.get_name() == "Windows" else "PWD")
	if base.is_empty():
		base = DirAccess.open(".").get_current_dir()
		base = ProjectSettings.globalize_path(base)
	return base.path_join(p).simplify_path()


func _erro(texto: String) -> int:
	printerr("Bethel: " + texto)
	return 1


# ---------- modelos embutidos ----------

func _modelos() -> Dictionary:
	return JSON.parse_string(BETHEL_TEMPLATES)


func _novo(modelo: String, pasta: String, nome: String = "") -> String:
	var todos: Dictionary = _modelos()
	if not todos.has(modelo):
		return "modelo desconhecido: %s. Modelos: %s" % [modelo, ", ".join(todos.keys())]
	if FileAccess.file_exists(pasta.path_join("project.godot")):
		return "já existe um projeto em " + pasta
	DirAccess.make_dir_recursive_absolute(pasta)
	var arquivos: Dictionary = todos[modelo]["files"]
	for f: String in arquivos:
		var conteudo: String = arquivos[f]
		if f == "project.godot" and not nome.is_empty():
			conteudo = conteudo.replace("config/name=\"%s\"" % todos[modelo]["title"], "config/name=" + JSON.stringify(nome))
		var erro := _gravar(pasta.path_join(f), conteudo.to_utf8_buffer(), false)
		if not erro.is_empty():
			return erro
	return ""


func _cmd_novo() -> int:
	if _args.size() < 2:
		var linhas: PackedStringArray = []
		var todos: Dictionary = _modelos()
		for k: String in todos:
			linhas.append("  %-12s %s" % [k, todos[k]["description"]])
		print("Uso: bethel --bethel-new <modelo> <pasta>\n" + "\n".join(linhas))
		return 0 if _args.is_empty() else 2
	var pasta := _absoluto(_args[1])
	var erro := _novo(_args[0], pasta)
	if not erro.is_empty():
		return _erro(erro)
	print("Jogo criado em " + pasta)
	return 0


func _gravar(caminho: String, dados: PackedByteArray, substituir: bool) -> String:
	if not substituir and FileAccess.file_exists(caminho):
		return "o arquivo já existe: " + caminho
	DirAccess.make_dir_recursive_absolute(caminho.get_base_dir())
	var f := FileAccess.open(caminho, FileAccess.WRITE)
	if f == null:
		return "não consegui gravar " + caminho
	f.store_buffer(dados)
	f.close()
	return ""


# ---------- Loja Bethel ----------

func _conectar(http: HTTPClient, destino: String, porta: int, tls: TLSOptions, prazo: int) -> bool:
	if http.connect_to_host(destino, porta, tls) != OK:
		return false
	var limite: int = Time.get_ticks_msec() + prazo
	while http.get_status() in [HTTPClient.STATUS_RESOLVING, HTTPClient.STATUS_CONNECTING] and Time.get_ticks_msec() < limite:
		http.poll()
		OS.delay_msec(20)
	return http.get_status() == HTTPClient.STATUS_CONNECTED


func _baixar(url: String) -> PackedByteArray:
	var tls: bool = url.begins_with("https://")
	var resto: String = url.get_slice("://", 1)
	var servidor: String = resto.get_slice("/", 0)
	var caminho: String = resto.substr(servidor.length())
	var porta: int = 443 if tls else 80
	if servidor.contains(":"):
		porta = int(servidor.get_slice(":", 1))
		servidor = servidor.get_slice(":", 0)
	var limite: int = Time.get_ticks_msec() + 60000
	# IPv4 primeiro: há redes em que o endereço IPv6 não responde e a conexão fica presa nele
	var http := HTTPClient.new()
	var ipv4: String = IP.resolve_hostname(servidor, IP.TYPE_IPV4)
	if ipv4.is_empty() or not _conectar(http, ipv4, porta, TLSOptions.client(null, servidor) if tls else null, 8000):
		http = HTTPClient.new()
		if not _conectar(http, servidor, porta, TLSOptions.client() if tls else null, 40000):
			return PackedByteArray()
	if http.request(HTTPClient.METHOD_GET, caminho, ["User-Agent: Bethel", "Host: " + servidor]) != OK:
		return PackedByteArray()
	while http.get_status() == HTTPClient.STATUS_REQUESTING and Time.get_ticks_msec() < limite:
		http.poll()
		OS.delay_msec(20)
	if http.get_response_code() != 200:
		return PackedByteArray()
	var dados := PackedByteArray()
	while http.get_status() == HTTPClient.STATUS_BODY and Time.get_ticks_msec() < limite:
		http.poll()
		var parte := http.read_response_body_chunk()
		if parte.is_empty():
			OS.delay_msec(5)
		else:
			dados.append_array(parte)
	return dados


func _catalogo() -> Array:
	var lido: Variant = JSON.parse_string(_baixar(SITE + "/loja/catalog.json").get_string_from_utf8())
	return lido if lido is Array else []


func _instalar(item: String, pasta: String) -> Dictionary:
	var achado: Dictionary = {}
	for i: Dictionary in _catalogo():
		if i.get("slug") == item:
			achado = i
	if achado.is_empty():
		return {"error": "item não encontrado na loja (ou sem internet): " + item}
	var modelo: bool = achado.get("type") == "template"
	if modelo and FileAccess.file_exists(pasta.path_join("project.godot")):
		return {"error": "já existe um projeto em " + pasta}
	if not modelo and not FileAccess.file_exists(pasta.path_join("project.godot")):
		return {"error": "não há projeto em " + pasta}
	var url: String = achado["file_url"]
	if not url.begins_with(SITE + "/loja/files/"):
		return {"error": "endereço inesperado na loja"}
	var zip := OS.get_cache_dir().path_join("bethel-loja-%d.zip" % Time.get_ticks_usec())
	var dados := _baixar(url)
	if dados.is_empty() or not _gravar(zip, dados, true).is_empty() or FileAccess.get_sha256(zip) != achado["sha256"]:
		return {"error": "o download falhou ou veio corrompido"}
	var leitor := ZIPReader.new()
	if leitor.open(zip) != OK:
		return {"error": "arquivo inválido"}
	var gravados: PackedStringArray = []
	var mantidos: PackedStringArray = []
	for f: String in leitor.get_files():
		if f.ends_with("/") or f.contains("..") or f.is_absolute_path():
			continue
		if _gravar(pasta.path_join(f), leitor.read_file(f), false).is_empty():
			gravados.append(f)
		else:
			mantidos.append(f)
	leitor.close()
	DirAccess.remove_absolute(zip)
	return {"installed": gravados, "kept_existing": mantidos, "license": achado.get("license")}


func _cmd_loja() -> int:
	if _args.size() >= 1 and _args[0] == "list":
		var itens := _catalogo()
		if itens.is_empty():
			return _erro("não consegui falar com a loja")
		for i: Dictionary in itens:
			print("%-20s %-9s %s" % [i["slug"], i["type"], i["description"]])
		return 0
	if _args.size() >= 3 and _args[0] == "install":
		var r := _instalar(_args[1], _absoluto(_args[2]))
		if r.has("error"):
			return _erro(r["error"])
		print("Instalado (%s): %s" % [r["license"], ", ".join(r["installed"])])
		return 0
	print("Uso: bethel --bethel-store list | install <item> <pasta>")
	return 2


# ---------- rodar outra cópia da Bethel ----------

func _rodar(args: PackedStringArray, segundos: int = 180, comando: String = "") -> Dictionary:
	var exe := comando if not comando.is_empty() else OS.get_executable_path()
	var p: Dictionary = OS.execute_with_pipe(exe, args, false)
	if p.is_empty():
		return {"code": -1, "output": "não consegui executar " + exe, "timed_out": false}
	var saida := PackedByteArray()
	var limite: int = Time.get_ticks_msec() + segundos * 1000
	var estourou := false
	while true:
		var vivo: bool = OS.is_process_running(p["pid"])
		var leu := false
		for canal: String in ["stdio", "stderr"]:
			var parte: PackedByteArray = p[canal].get_buffer(65536)
			if not parte.is_empty():
				saida.append_array(parte)
				leu = true
		if saida.size() > 200000:
			saida = saida.slice(saida.size() - 100000)
		if not vivo and not leu:
			break
		if Time.get_ticks_msec() > limite:
			OS.kill(p["pid"])
			estourou = true
			break
		if not leu:
			OS.delay_msec(20)
	var cores := RegEx.create_from_string("\\x1b\\[[0-9;]*m")
	var texto: String = cores.sub(saida.get_string_from_utf8(), "", true).strip_edges()
	return {"code": -1 if estourou else OS.get_process_exit_code(p["pid"]), "output": texto, "timed_out": estourou}


func _falhas(texto: String) -> Array:
	return Array(texto.split("\n")).filter(func(l: String) -> bool: return l.contains("SCRIPT ERROR") or l.strip_edges().begins_with("ERROR:") or l.contains("Parse Error"))


func _importar() -> void:
	if not DirAccess.dir_exists_absolute(_projeto.path_join(".godot")):
		_rodar(["--headless", "--path", _projeto, "--import"], 300)


## usa o teste por agentes (agent.gd) e devolve o relatório e as fotos
func _testar(flags: PackedStringArray, tela: bool) -> Dictionary:
	_importar()
	var pasta := OS.get_cache_dir().path_join("bethel-test-%d" % Time.get_ticks_usec())
	var args: PackedStringArray = ["--path", _projeto, "--fixed-fps", "60", "--"]
	args.append_array(flags)
	args.append("--bethel-out=" + pasta)
	var comando := ""
	var linux: bool = OS.get_name() == "Linux"
	var tem_tela: bool = not linux or not OS.get_environment("DISPLAY").is_empty() or not OS.get_environment("WAYLAND_DISPLAY").is_empty()
	var completos: PackedStringArray = []
	if tela and tem_tela:
		completos = args
	elif tela and OS.execute("which", ["xvfb-run"]) == 0:
		comando = "xvfb-run"
		completos = ["-a", "-s", "-screen 0 1920x1080x24", OS.get_executable_path(), "--rendering-driver", "opengl3", "--audio-driver", "Dummy"]
		completos.append_array(args)
	else:
		completos = ["--headless"]
		completos.append_array(args)
	var r := _rodar(completos, 180, comando)
	var lido: Variant = JSON.parse_string(FileAccess.get_file_as_string(pasta.path_join("report.json")))
	if not lido is Dictionary:
		return {"error": "o jogo não terminou a tempo" if r["timed_out"] else "sem relatório:\n" + str(r["output"]).right(3000)}
	var imagens: Array = []
	for foto: String in lido.get("screenshots", []).slice(0, 6):
		imagens.append({"type": "image", "mimeType": "image/png", "data": Marshalls.raw_to_base64(FileAccess.get_file_as_bytes(foto))})
		DirAccess.remove_absolute(foto)
	DirAccess.remove_absolute(pasta.path_join("report.json"))
	DirAccess.remove_absolute(pasta)
	lido.erase("screenshots")
	return {"report": lido, "images": imagens}


# ---------- arquivos, sempre dentro do projeto ----------

func _dentro(rel: String) -> String:
	var limpo: String = rel.trim_prefix("res://")
	var cheio: String = _projeto.path_join(limpo).simplify_path()
	if limpo.is_absolute_path() or not (cheio == _projeto or cheio.begins_with(_projeto + "/")):
		return ""
	# um atalho dentro do projeto não pode levar para fora
	var atual := _projeto
	for parte: String in cheio.trim_prefix(_projeto).split("/", false):
		var pai := DirAccess.open(atual)
		if pai and pai.is_link(parte):
			return ""
		atual = atual.path_join(parte)
	return cheio


func _listar(pasta: String, lista: Array, nivel: int = 0) -> Array:
	var dir := DirAccess.open(pasta)
	if dir == null or nivel > 8 or lista.size() > 800:
		return lista
	for sub: String in dir.get_directories():
		if not sub.begins_with("."):
			_listar(pasta.path_join(sub), lista, nivel + 1)
	for f: String in dir.get_files():
		if not f.begins_with("."):
			lista.append("res://" + pasta.path_join(f).trim_prefix(_projeto + "/"))
	return lista


func _config() -> String:
	return FileAccess.get_file_as_string(_projeto.path_join("project.godot"))


func _ajustar_config(texto: String) -> void:
	_gravar(_projeto.path_join("project.godot"), texto.to_utf8_buffer(), true)


# ---------- ponte com o editor aberto ----------

func _editor(comando: String, parametros: Dictionary) -> Variant:
	var dica := "O editor não está conectado. Use install_editor_bridge e abra (ou reabra) o projeto na Bethel."
	var arquivo := _projeto.path_join(".bethel_bridge.json")
	var info: Variant = JSON.parse_string(FileAccess.get_file_as_string(arquivo)) if FileAccess.file_exists(arquivo) else null
	if not info is Dictionary:
		return _falha(dica)
	var tcp := StreamPeerTCP.new()
	tcp.connect_to_host("127.0.0.1", int(info["port"]))
	var limite: int = Time.get_ticks_msec() + 20000
	while tcp.get_status() == StreamPeerTCP.STATUS_CONNECTING and Time.get_ticks_msec() < limite:
		tcp.poll()
		OS.delay_msec(10)
	if tcp.get_status() != StreamPeerTCP.STATUS_CONNECTED:
		return _falha(dica)
	tcp.put_data((JSON.stringify({"token": info["token"], "command": comando, "params": parametros}) + "\n").to_utf8_buffer())
	var resposta := PackedByteArray()
	while resposta.find(10) < 0 and Time.get_ticks_msec() < limite:
		tcp.poll()
		if tcp.get_status() != StreamPeerTCP.STATUS_CONNECTED:
			break
		var n := tcp.get_available_bytes()
		if n > 0:
			resposta.append_array(tcp.get_data(n)[1])
		else:
			OS.delay_msec(10)
	if resposta.is_empty():
		return _falha(dica)
	var r: Variant = JSON.parse_string(resposta.get_string_from_utf8())
	if not r is Dictionary:
		return _falha("O editor não respondeu.")
	return r["result"] if r["ok"] else _falha(r["error"])


# ---------- ferramentas do conector ----------

func _falha(texto: String) -> Dictionary:
	return {"__erro": texto}


func _f(nome: String, descricao: String, props: Dictionary = {}, obrigatorios: Array = []) -> Dictionary:
	return {"name": nome, "description": descricao, "inputSchema": {"type": "object", "properties": props, "required": obrigatorios}}


func _ferramentas() -> Array:
	var s := func(d: String) -> Dictionary: return {"type": "string", "description": d}
	var o := func(d: String) -> Dictionary: return {"type": "object", "description": d}
	var lista: Array = [
		_f("project_info", "Resumo do projeto: nome, cena principal e arquivos. Comece por aqui."),
		_f("create_project", "Cria um jogo na pasta. Com template já vem um jogo jogável e testado: %s." % ", ".join(_modelos().keys()), {"name": s.call("Nome do jogo"), "template": s.call("Modelo, opcional")}, ["name"]),
		_f("read_file", "Lê um arquivo de texto do projeto.", {"path": s.call("res://...")}, ["path"]),
		_f("write_file", "Cria ou substitui um arquivo de texto do projeto (.gd, .tscn, project.godot...).", {"path": s.call("res://..."), "content": s.call("Conteúdo completo")}, ["path", "content"]),
		_f("set_main_scene", "Define a cena que o jogo abre primeiro.", {"path": s.call("res://...tscn")}, ["path"]),
		_f("check_project", "Carrega todos os scripts e cenas e devolve os erros com arquivo e linha."),
		_f("run_project", "Roda o jogo sem janela e devolve as mensagens e os erros.", {"seconds": {"type": "number", "description": "1 a 60 (padrão 5)"}}),
		_f("test_game", "Joga e confere: roda um plano e devolve erros, falhas, fotos da tela e a árvore de nós. Passos: {\"wait\":30}, {\"press\":\"ui_right\"}, {\"release\":\"ui_right\"}, {\"tap\":\"ui_accept\"}, {\"key\":\"Space\"}, {\"click\":[x,y]}, {\"shot\":\"nome\"}, {\"expect\":{\"node\":\"Heroi\",\"property\":\"position:x\",\"greater_than\":100}} (também equals, less_than). 60 quadros = 1 s.", {"steps": {"type": "array", "items": {"type": "object"}}, "max_frames": {"type": "number"}}),
		_f("run_script", "Executa um script que estende SceneTree. Ele deve chamar quit().", {"path": s.call("res://...gd")}, ["path"]),
		_f("export_project", "Exporta usando um preset de export_presets.cfg (precisa dos modelos de exportação).", {"preset": s.call("ex.: Web"), "output": s.call("ex.: build/web/index.html"), "debug": {"type": "boolean"}}, ["preset", "output"]),
		_f("store_list", "Lista os modelos e pacotes gratuitos da Loja Bethel."),
		_f("store_install", "Instala um item da Loja Bethel no projeto.", {"item": s.call("slug do item")}, ["item"]),
		_f("install_editor_bridge", "Instala o complemento que permite controlar o editor aberto."),
		_f("editor_status", "Diz se o editor está conectado e qual cena está aberta."),
		_f("editor_new_scene", "Cria uma cena e a abre no editor.", {"path": s.call("res://...tscn"), "root_type": s.call("Node2D, Control..."), "root_name": s.call("Nome")}, ["path"]),
		_f("editor_open_scene", "Abre uma cena no editor.", {"path": s.call("res://...tscn")}, ["path"]),
		_f("editor_scene_tree", "Lista os nós da cena aberta."),
		_f("editor_add_node", "Adiciona um nó ou uma instância de cena.", {"parent": s.call("\".\" é a raiz"), "type": s.call("ex.: Sprite2D"), "scene": s.call("cena res://"), "name": s.call("Nome"), "properties": o.call("ex.: {\"position\":\"Vector2(1, 2)\"}")}),
		_f("editor_set_properties", "Altera propriedades de um nó.", {"path": s.call("Caminho do nó"), "properties": o.call("ex.: {\"modulate\":\"Color(1, 0, 0)\"}")}, ["path", "properties"]),
		_f("editor_attach_script", "Anexa um script a um nó.", {"path": s.call("Caminho do nó"), "script": s.call("res://...gd")}, ["path", "script"]),
		_f("editor_remove_node", "Remove um nó.", {"path": s.call("Caminho do nó")}, ["path"]),
		_f("editor_save_scene", "Salva a cena aberta."),
		_f("editor_play", "Roda o jogo no editor.", {"scene": s.call("opcional")}),
		_f("editor_stop", "Para o jogo no editor."),
	]
	return lista


func _chamar(nome: String, a: Dictionary) -> Variant:
	var existe: bool = FileAccess.file_exists(_projeto.path_join("project.godot"))
	if nome == "create_project":
		if existe:
			return _falha("Já existe um projeto nesta pasta.")
		var modelo: String = str(a.get("template", ""))
		if modelo.is_empty():
			DirAccess.make_dir_recursive_absolute(_projeto)
			_ajustar_config("config_version=5\n\n[application]\n\nconfig/name=%s\n" % JSON.stringify(str(a["name"])))
		else:
			var erro := _novo(modelo, _projeto, str(a["name"]))
			if not erro.is_empty():
				return _falha(erro)
		_gravar(_projeto.path_join(".gitignore"), ".godot/\n.bethel_bridge.json\n".to_utf8_buffer(), false)
		return "Projeto criado em " + _projeto
	if nome == "store_list":
		var itens := _catalogo()
		return itens if not itens.is_empty() else _falha("Não consegui falar com a loja.")
	if nome == "store_install":
		var r := _instalar(str(a["item"]), _projeto)
		return _falha(r["error"]) if r.has("error") else r
	if not existe:
		return _falha("Não há projeto em %s. Use create_project." % _projeto)
	var alvo := ""
	for chave: String in ["path", "output"]:
		if a.has(chave) and not nome.begins_with("editor_"):
			alvo = _dentro(str(a[chave]))
			if alvo.is_empty():
				return _falha("\"%s\" fica fora do projeto" % a[chave])
	match nome:
		"project_info":
			var achar := func(chave: String) -> Variant:
				var m := RegEx.create_from_string(chave + "=\"(.*)\"").search(_config())
				return m.get_string(1) if m else null
			return {"folder": _projeto, "name": achar.call("config/name"), "main_scene": achar.call("run/main_scene"), "files": _listar(_projeto, [])}
		"read_file":
			return FileAccess.get_file_as_string(alvo).left(200000) if FileAccess.file_exists(alvo) else _falha("Arquivo não encontrado")
		"write_file":
			var erro := _gravar(alvo, str(a["content"]).to_utf8_buffer(), true)
			if not erro.is_empty():
				return _falha(erro)
			if FileAccess.file_exists(_projeto.path_join(".bethel_bridge.json")):
				_editor("rescan", {})
			return "Gravado: " + str(a["path"])
		"set_main_scene":
			var linha := "run/main_scene=" + JSON.stringify(str(a["path"]))
			var texto := _config()
			var re := RegEx.create_from_string("(?m)^run/main_scene=.*$")
			if re.search(texto):
				texto = texto.replace(re.search(texto).get_string(), linha)
			elif texto.contains("[application]\n"):
				texto = texto.replace("[application]\n", "[application]\n\n" + linha)
			else:
				texto += "\n[application]\n\n" + linha + "\n"
			_ajustar_config(texto)
			return "Cena principal: " + str(a["path"])
		"check_project":
			var r := _testar(["--bethel-check"], false)
			if r.has("error"):
				return _falha(r["error"])
			var rel: Dictionary = r["report"]
			return {"ok": rel["ok"], "errors": rel["errors"], "warnings": rel["warnings"], "failures": rel["failures"]}
		"test_game":
			var plano := OS.get_cache_dir().path_join("bethel-plan-%d.json" % Time.get_ticks_usec())
			_gravar(plano, JSON.stringify({"steps": a.get("steps", []), "max_frames": a.get("max_frames", 3600)}).to_utf8_buffer(), true)
			var r := _testar(["--bethel-test=" + plano], true)
			DirAccess.remove_absolute(plano)
			if r.has("error"):
				return _falha(r["error"])
			var conteudo: Array = [{"type": "text", "text": JSON.stringify(r["report"], "  ")}]
			conteudo.append_array(r["images"])
			return {"__conteudo": conteudo}
		"run_project":
			_importar()
			var quadros: int = int(clampf(float(a.get("seconds", 5)), 1, 60) * 60)
			var r := _rodar(["--headless", "--path", _projeto, "--fixed-fps", "60", "--quit-after", str(quadros)], 120)
			return {"ok": r["code"] == 0 and _falhas(r["output"]).is_empty(), "exit_code": r["code"], "timed_out": r["timed_out"], "errors": _falhas(r["output"]), "output": str(r["output"]).right(8000)}
		"run_script":
			_importar()
			var r := _rodar(["--headless", "--path", _projeto, "--script", str(a["path"])], 180)
			return {"exit_code": r["code"], "timed_out": r["timed_out"], "output": str(r["output"]).right(12000)}
		"export_project":
			_importar()
			DirAccess.make_dir_recursive_absolute(alvo.get_base_dir())
			var r := _rodar(["--headless", "--path", _projeto, "--export-debug" if a.get("debug", false) else "--export-release", str(a["preset"]), alvo], 900)
			return {"ok": r["code"] == 0 and FileAccess.file_exists(alvo), "exit_code": r["code"], "output": str(r["output"]).right(8000)}
		"install_editor_bridge":
			var dir := _projeto.path_join("addons/bethel_bridge")
			_gravar(dir.path_join("plugin.cfg"), ("[plugin]\n\nname=\"Bethel Bridge\"\ndescription=\"Permite que um agente de IA controle este editor.\"\nauthor=\"Rabts\"\nversion=\"%s\"\nscript=\"bridge.gd\"\n" % VERSAO).to_utf8_buffer(), true)
			_gravar(dir.path_join("bridge.gd"), BETHEL_BRIDGE.to_utf8_buffer(), true)
			var texto := _config()
			var entrada := "\"res://addons/bethel_bridge/plugin.cfg\""
			if not texto.contains(entrada):
				var atual := RegEx.create_from_string("(?m)^enabled=PackedStringArray\\((.*)\\)$").search(texto)
				if texto.contains("[editor_plugins]") and atual:
					var itens: String = atual.get_string(1)
					texto = texto.replace(atual.get_string(), "enabled=PackedStringArray(%s)" % (entrada if itens.is_empty() else itens + ", " + entrada))
				else:
					texto += "\n[editor_plugins]\n\nenabled=PackedStringArray(%s)\n" % entrada
				_ajustar_config(texto)
			return "Ponte instalada. Abra o projeto na Bethel; se já estava aberto, use Projeto → Recarregar projeto atual."
	if nome.begins_with("editor_"):
		var comandos := {"editor_status": "status", "editor_new_scene": "new_scene", "editor_open_scene": "open_scene", "editor_scene_tree": "tree", "editor_add_node": "add_node", "editor_set_properties": "set_properties", "editor_attach_script": "attach_script", "editor_remove_node": "remove_node", "editor_save_scene": "save", "editor_play": "play", "editor_stop": "stop"}
		return _editor(comandos[nome], a)
	return _falha("Ferramenta desconhecida: " + nome)


# ---------- protocolo MCP (JSON-RPC, uma mensagem por linha) ----------

func _enviar(mensagem: Dictionary) -> void:
	mensagem["jsonrpc"] = "2.0"
	print(JSON.stringify(mensagem))


func _servir() -> void:
	_projeto = _absoluto(_args[0] if not _args.is_empty() else ".").trim_suffix("/")
	OS.set_environment("BETHEL_LINE_STDIN", "1")
	while true:
		var linha := OS.read_string_from_stdin(8 * 1024 * 1024)
		if linha.is_empty():
			return
		var m: Variant = JSON.parse_string(linha)
		if m is Dictionary and m.has("id"):
			_tratar(m)


func _tratar(m: Dictionary) -> void:
	var id: Variant = m["id"]
	if id is float and id == floorf(id):
		id = int(id)
	var metodo: String = str(m.get("method", ""))
	var p: Dictionary = m.get("params", {})
	match metodo:
		"initialize":
			_enviar({"id": id, "result": {"protocolVersion": p.get("protocolVersion", "2025-06-18"), "capabilities": {"tools": {}}, "serverInfo": {"name": "bethel", "version": VERSAO},
					"instructions": "Ferramentas para criar jogos na engine Bethel. Cenas (.tscn) e scripts (.gd) são texto. Comece com project_info; para um jogo novo use create_project com um template; confira com check_project e jogue com test_game."}})
		"ping":
			_enviar({"id": id, "result": {}})
		"tools/list":
			_enviar({"id": id, "result": {"tools": _ferramentas()}})
		"tools/call":
			var nome: String = str(p.get("name", ""))
			var args: Dictionary = p.get("arguments", {})
			var achada: Array = _ferramentas().filter(func(f: Dictionary) -> bool: return f["name"] == nome)
			if achada.is_empty():
				_enviar({"id": id, "error": {"code": -32602, "message": "Ferramenta desconhecida: " + nome}})
				return
			var faltam: Array = achada[0]["inputSchema"]["required"].filter(func(k: String) -> bool: return not args.has(k))
			var r: Variant = _falha("Faltou informar: " + ", ".join(faltam)) if not faltam.is_empty() else _chamar(nome, args)
			if r is Dictionary and r.has("__erro"):
				_enviar({"id": id, "result": {"content": [{"type": "text", "text": r["__erro"]}], "isError": true}})
			elif r is Dictionary and r.has("__conteudo"):
				_enviar({"id": id, "result": {"content": r["__conteudo"]}})
			else:
				_enviar({"id": id, "result": {"content": [{"type": "text", "text": r if r is String else JSON.stringify(r, "  ")}]}})
		_:
			_enviar({"id": id, "error": {"code": -32601, "message": "Método não suportado: " + metodo}})
