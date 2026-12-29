@tool
extends Node
## Teste por agentes: roda o jogo seguindo um plano (esperar, apertar, clicar, fotografar,
## conferir), recolhe erros e grava um relatório JSON. Sai com código 1 se algo falhar.
##   bethel --path jogo -- --bethel-check
##   bethel --path jogo --fixed-fps 60 -- --bethel-test=plano.json --bethel-out=pasta
@warning_ignore_start("inferred_declaration", "untyped_declaration", "return_value_discarded", "unsafe_method_access", "unsafe_property_access", "unsafe_cast", "unsafe_call_argument", "integer_division", "narrowing_conversion")


class Coletor extends Logger:
	var erros: Array = []
	var avisos: Array = []
	var saida: Array = []
	var trava := Mutex.new()

	func _log_message(message: String, error: bool) -> void:
		trava.lock()
		if saida.size() < 500:
			saida.append(message.strip_edges())
		trava.unlock()

	func _log_error(function: String, file: String, line: int, code: String, rationale: String,
			_editor_notify: bool, error_type: int, script_backtraces: Array) -> void:
		trava.lock()
		var item := {"message": rationale if not rationale.is_empty() else code, "file": file, "line": line, "function": function}
		# erro dentro do motor causado por um script do jogo: o que interessa é a linha do script
		if not file.begins_with("res://"):
			for pilha in script_backtraces:
				if pilha.get_frame_count() > 0 and pilha.get_frame_file(0).begins_with("res://"):
					item["file"] = pilha.get_frame_file(0)
					item["line"] = pilha.get_frame_line(0)
					item["function"] = pilha.get_frame_function(0)
					break
		var lista: Array = avisos if error_type == 1 else erros
		if lista.size() < 100 and not lista.has(item):
			lista.append(item)
		trava.unlock()


var _log := Coletor.new()
var _plano: String = ""
var _passos: Array = []
var _indice: int = 0
var _espera: int = 2
var _quadros: int = 0
var _limite: int = 3600
var _soltar: Array = []
var _fotos: Array = []
var _falhas: Array = []
var _estados: Dictionary = {}
var _saida: String = "bethel-test"
var _so_checar: bool = false
var _ocupado: bool = false
var _gravado: bool = false


func _init() -> void:
	OS.add_logger(_log)
	process_mode = Node.PROCESS_MODE_ALWAYS
	for arg: String in OS.get_cmdline_user_args():
		if arg == "--bethel-check":
			_so_checar = true
		elif arg.begins_with("--bethel-test="):
			_plano = arg.trim_prefix("--bethel-test=")
		elif arg.begins_with("--bethel-out="):
			_saida = arg.trim_prefix("--bethel-out=")


func _ready() -> void:
	var plano: String = _plano
	if not plano.is_empty():
		var lido: Variant = JSON.parse_string(FileAccess.get_file_as_string(plano))
		if lido is Dictionary and lido.get("steps") is Array:
			_passos = lido["steps"]
			_limite = int(lido.get("max_frames", _limite))
		else:
			_falhas.append("plano inválido ou não encontrado: " + plano)
	if _passos.is_empty():
		_passos = [{"wait": 60}, {"shot": "final"}]
	if DisplayServer.get_name() == "headless":
		# sem tela a janela fica com 64x64 e os cliques caem fora dela
		get_window().size = Vector2i(ProjectSettings.get_setting("display/window/size/viewport_width"),
				ProjectSettings.get_setting("display/window/size/viewport_height"))
	elif not OS.get_cmdline_user_args().has("--bethel-visible"):
		get_window().position = Vector2i(-20000, -20000)     # não atrapalha quem usa o computador


func _process(_delta: float) -> void:
	if _ocupado or _gravado:
		return
	_quadros += 1
	if _so_checar:
		_checar("res://")
		_fim()
		return
	for item: Array in _soltar.duplicate():
		item[1] -= 1
		if item[1] <= 0:
			_enviar(item[0], false)
			_soltar.erase(item)
	if _quadros > _limite:
		_falhas.append("passou do limite de %d quadros" % _limite)
		_fim()
		return
	if _espera > 0:
		_espera -= 1
		return
	if _indice >= _passos.size():
		if _soltar.is_empty():
			_fim()
		return
	var passo: Variant = _passos[_indice]
	_indice += 1
	if passo is Dictionary:
		_executar(passo)


func _executar(passo: Dictionary) -> void:
	var quadros: int = int(passo.get("frames", 2))
	if passo.has("wait"):
		_espera = int(passo["wait"])
	elif passo.has("press") or passo.has("release"):
		var nome: String = str(passo.get("press", passo.get("release")))
		if not InputMap.has_action(nome):
			_falhas.append("ação não existe no InputMap: " + nome)
		else:
			_enviar({"action": nome}, passo.has("press"))
	elif passo.has("tap"):
		var nome: String = str(passo["tap"])
		if not InputMap.has_action(nome):
			_falhas.append("ação não existe no InputMap: " + nome)
		else:
			_enviar({"action": nome}, true)
			_soltar.append([{"action": nome}, quadros])
	elif passo.has("key"):
		var tecla: int = OS.find_keycode_from_string(str(passo["key"]))
		if tecla == KEY_NONE:
			_falhas.append("tecla desconhecida: " + str(passo["key"]))
		else:
			_enviar({"key": tecla}, true)
			_soltar.append([{"key": tecla}, quadros])
	elif passo.has("click"):
		var p: Array = passo["click"]
		var alvo := {"click": Vector2(float(p[0]), float(p[1]))}
		_enviar(alvo, true)
		_soltar.append([alvo, quadros])
	elif passo.has("shot"):
		_foto(str(passo["shot"]))
	elif passo.has("expect"):
		_conferir(passo["expect"])
	else:
		_falhas.append("passo desconhecido: " + JSON.stringify(passo))


func _enviar(o: Dictionary, apertado: bool) -> void:
	var ev: InputEvent
	if o.has("action"):
		var a := InputEventAction.new()
		a.action = o["action"]
		a.pressed = apertado
		ev = a
	elif o.has("key"):
		var k := InputEventKey.new()
		k.keycode = o["key"]
		k.physical_keycode = o["key"]
		k.pressed = apertado
		ev = k
	else:
		var m := InputEventMouseButton.new()
		m.button_index = MOUSE_BUTTON_LEFT
		# o plano usa as coordenadas do jogo; a entrada chega em pixels da janela
		m.position = get_tree().root.get_final_transform() * (o["click"] as Vector2)
		m.global_position = m.position
		m.pressed = apertado
		ev = m
	Input.parse_input_event(ev)


func _foto(nome: String) -> void:
	nome = nome.validate_filename()
	_estados[nome] = _arvore(get_tree().current_scene, 0)
	if DisplayServer.get_name() == "headless":
		return
	_ocupado = true
	await RenderingServer.frame_post_draw
	DirAccess.make_dir_recursive_absolute(_saida)
	var arquivo: String = _saida.path_join(nome + ".png")
	if get_viewport().get_texture().get_image().save_png(arquivo) == OK:
		_fotos.append(arquivo)
	else:
		_falhas.append("não foi possível salvar " + arquivo)
	_ocupado = false


func _arvore(no: Node, nivel: int) -> Variant:
	if no == null:
		return null
	var d := {"name": str(no.name), "type": no.get_class()}
	if "position" in no:
		d["position"] = str(no.get("position"))
	if "visible" in no and not no.get("visible"):
		d["visible"] = false
	if "text" in no:
		d["text"] = str(no.get("text")).left(200)
	if nivel < 6 and no.get_child_count() > 0:
		d["children"] = no.get_children().slice(0, 40).map(func(f: Node) -> Variant: return _arvore(f, nivel + 1))
	return d


func _conferir(e: Dictionary) -> void:
	var cena: Node = get_tree().current_scene
	var no: Node = cena.get_node_or_null(str(e.get("node", "."))) if cena else null
	if no == null:
		_falhas.append("nó não encontrado: " + str(e.get("node")))
		return
	var prop: String = str(e.get("property", ""))
	var valor: Variant = no.get_indexed(NodePath(prop))
	var texto: String = "%s.%s = %s" % [e.get("node", "."), prop, str(valor)]
	var numero: bool = valor is int or valor is float
	if e.has("equals"):
		var quer: Variant = e["equals"]
		var igual: bool = is_equal_approx(float(valor), float(quer)) if numero and (quer is float or quer is int) else str(valor) == str(quer)
		if not igual:
			_falhas.append("%s, esperado %s" % [texto, str(quer)])
	if e.has("greater_than") and not (numero and valor > float(e["greater_than"])):
		_falhas.append("%s, esperado maior que %s" % [texto, str(e["greater_than"])])
	if e.has("less_than") and not (numero and valor < float(e["less_than"])):
		_falhas.append("%s, esperado menor que %s" % [texto, str(e["less_than"])])


## carrega cada script e cena do projeto, para os erros aparecerem sem precisar chegar até eles
func _checar(pasta: String) -> void:
	var dir := DirAccess.open(pasta)
	if dir == null:
		return
	for sub: String in dir.get_directories():
		if not sub.begins_with(".") and not FileAccess.file_exists(pasta.path_join(sub).path_join(".gdignore")):
			_checar(pasta.path_join(sub))
	for nome: String in dir.get_files():
		if nome.get_extension() in ["gd", "tscn", "tres", "gdshader"]:
			var caminho: String = pasta.path_join(nome)
			if ResourceLoader.load(caminho) == null:
				_falhas.append("não carregou: " + caminho)


func _fim() -> void:
	var codigo: int = _gravar()
	get_tree().quit(codigo)


func _gravar() -> int:
	_gravado = true
	var ok: bool = _log.erros.is_empty() and _falhas.is_empty()
	var relatorio := {
		"ok": ok, "mode": "check" if _so_checar else "test", "frames": _quadros, "errors": _log.erros,
		"warnings": _log.avisos, "failures": _falhas, "screenshots": _fotos, "states": _estados, "output": _log.saida,
		"headless": DisplayServer.get_name() == "headless",
	}
	var texto: String = JSON.stringify(relatorio, "  ")
	DirAccess.make_dir_recursive_absolute(_saida)
	var f := FileAccess.open(_saida.path_join("report.json"), FileAccess.WRITE)
	if f:
		f.store_string(texto)
		f.close()
	print("BETHEL_REPORT " + JSON.stringify(relatorio))
	return 0 if ok else 1


## o jogo saiu por conta própria: o relatório sai mesmo assim
func _exit_tree() -> void:
	if not _gravado:
		_falhas.append("o jogo encerrou antes do fim do plano")
		_gravar()
		(Engine.get_main_loop() as SceneTree).quit(1)     # nunca sair com sucesso sem terminar o teste


## nem chegou a começar (cena principal que não abre, por exemplo)
func _notification(o_que: int) -> void:
	if o_que == NOTIFICATION_PREDELETE:
		if not _gravado:
			_falhas.append("o jogo não chegou a abrir; veja errors")
			_gravar()
		OS.remove_logger(_log)
