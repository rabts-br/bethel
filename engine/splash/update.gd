@tool
extends Node
## Aviso de atualização do programa Bethel. Ao abrir o Gerenciador de Projetos, consulta o
## servidor; havendo versão ou revisão mais nova, oferece baixar, trocar os arquivos e reiniciar.
@warning_ignore_start("inferred_declaration", "untyped_declaration", "return_value_discarded", "unsafe_method_access", "unsafe_property_access", "unsafe_cast", "unsafe_call_argument", "integer_division", "narrowing_conversion")

const SITE := "__SITE__"
const REVISAO: int = __BUILD__

const TEXTOS := {
	"pt": ["Atualização da Bethel", "Há uma versão nova da Bethel (%s). Feche os projetos abertos antes de atualizar.", "Atualizar e reiniciar", "Depois", "Baixando... %d%%", "Não foi possível atualizar. Baixe pelo site.", "Abrir o site"],
	"es": ["Actualización de Bethel", "Hay una versión nueva de Bethel (%s). Cierra los proyectos abiertos antes de actualizar.", "Actualizar y reiniciar", "Después", "Descargando... %d%%", "No se pudo actualizar. Descárgala del sitio.", "Abrir el sitio"],
	"en": ["Bethel update", "A new Bethel is available (%s). Close open projects before updating.", "Update and restart", "Later", "Downloading... %d%%", "Could not update. Download it from the site.", "Open the site"],
}

var _texto: Array
var _pedido: HTTPRequest
var _janela: ConfirmationDialog
var _arquivo: Dictionary
var _pacote: String = ""
var _baixando: bool = false
var _falhou: bool = false


func _ready() -> void:
	_texto = TEXTOS.get(OS.get_locale_language(), TEXTOS["en"])
	_pedido = HTTPRequest.new()
	_pedido.timeout = 20.0
	add_child(_pedido)
	_pedido.request_completed.connect(_chegou_lista, CONNECT_ONE_SHOT)
	_pedido.request(SITE + "/download/manifest.json", PackedStringArray(["Cache-Control: no-cache"]))


## "4.8.1-rc2" -> [4, 8, 1, 2, 2], para comparar versões
static func ordem(versao: String) -> Array:
	var partes: PackedStringArray = versao.split("-")
	var numeros: PackedStringArray = partes[0].split(".")
	var rotulo: String = partes[1] if partes.size() > 1 else "stable"
	var tipo: int = 3
	var indice: int = 0
	var nomes := ["dev", "beta", "rc", "stable"]
	for i: int in nomes.size():
		if rotulo.begins_with(nomes[i]):
			tipo = i
			indice = rotulo.substr(nomes[i].length()).to_int()
	return [numeros[0].to_int(), numeros[1].to_int() if numeros.size() > 1 else 0, numeros[2].to_int() if numeros.size() > 2 else 0, tipo, indice]


static func minha_versao() -> String:
	var v: Dictionary = Engine.get_version_info()
	var numero: String = "%d.%d" % [v["major"], v["minor"]]
	if v["patch"] > 0:
		numero += ".%d" % v["patch"]
	return numero + "-" + str(v["status"])


## devolve o lançamento a oferecer, ou vazio
static func escolher(lista: Dictionary, atual: String, revisao: int) -> Dictionary:
	var melhor: Dictionary = {}
	for canal: String in ["stable", "preview"]:
		if not lista.get(canal) is Dictionary:
			continue
		var item: Dictionary = lista[canal]
		var versao: String = str(item.get("version", ""))
		if versao.is_empty():
			continue
		var mesma_mais_nova: bool = versao == atual and int(item.get("build", 0)) > revisao
		# versões de teste só chegam a quem já usa uma versão de teste
		var mais_nova: bool = ordem(versao) > ordem(atual) and (canal == "stable" or not atual.ends_with("stable"))
		if (mesma_mais_nova or mais_nova) and (melhor.is_empty() or ordem(versao) > ordem(str(melhor["version"]))):
			melhor = item
	return melhor


func _chegou_lista(resultado: int, codigo: int, _c: PackedStringArray, corpo: PackedByteArray) -> void:
	if resultado != HTTPRequest.RESULT_SUCCESS or codigo != 200:
		return
	var lista: Variant = JSON.parse_string(corpo.get_string_from_utf8())
	if not lista is Dictionary:
		return
	var item: Dictionary = escolher(lista, minha_versao(), REVISAO)
	if item.is_empty():
		return
	var fim: String = {"Windows": "-windows-x86_64.zip", "Linux": "-linux-x86_64.tar.xz", "macOS": "-macos.dmg"}.get(OS.get_name(), "?")
	for f: Dictionary in item.get("files", []):
		if str(f.get("name", "")).ends_with(fim):
			_arquivo = f
	if _arquivo.is_empty():
		return
	_janela = ConfirmationDialog.new()
	_janela.title = _texto[0]
	_janela.dialog_text = _texto[1] % item["version"]
	_janela.dialog_autowrap = true
	_janela.min_size = Vector2i(460, 140)
	_janela.ok_button_text = _texto[2]
	_janela.cancel_button_text = _texto[3]
	_janela.dialog_hide_on_ok = false
	_janela.confirmed.connect(atualizar)
	_janela.canceled.connect(func() -> void: _pedido.cancel_request())
	add_child(_janela)
	_janela.popup_centered()


func atualizar() -> void:
	if _falhou or OS.get_name() == "macOS":
		OS.shell_open(SITE + "/download/")
		if _janela:
			_janela.hide()
		return
	var nome: String = str(_arquivo["name"])
	if nome != nome.get_file() or not str(_arquivo["url"]).begins_with("/download/files/"):
		return _erro()
	var pasta: String = OS.get_cache_dir().path_join("bethel-update")
	DirAccess.make_dir_recursive_absolute(pasta)
	_pacote = pasta.path_join(nome)
	_pedido.timeout = 0.0
	_pedido.download_file = _pacote
	_pedido.request_completed.connect(_chegou_pacote, CONNECT_ONE_SHOT)
	if _pedido.request(SITE + str(_arquivo["url"])) != OK:
		return _erro()
	_baixando = true
	if _janela:
		_janela.get_ok_button().disabled = true


func _process(_delta: float) -> void:
	if _baixando and _janela:
		_janela.dialog_text = _texto[4] % (100 * _pedido.get_downloaded_bytes() / maxi(1, int(_arquivo["size"])))


func _erro() -> void:
	_baixando = false
	_falhou = true
	push_warning("Bethel: a atualização automática falhou.")
	if _janela:
		_janela.dialog_text = _texto[5]
		_janela.ok_button_text = _texto[6]
		_janela.get_ok_button().disabled = false


func _chegou_pacote(resultado: int, codigo: int, _c: PackedStringArray, _corpo: PackedByteArray) -> void:
	_baixando = false
	if resultado != HTTPRequest.RESULT_SUCCESS or codigo != 200:
		return _erro()
	if FileAccess.get_sha256(_pacote) != str(_arquivo["sha256"]):
		return _erro()
	var exe: String = OS.get_executable_path()
	var destino: String = exe.get_base_dir()
	var teste: String = destino.path_join(".bethel-escrita")
	if FileAccess.open(teste, FileAccess.WRITE) == null:
		return _erro()
	DirAccess.remove_absolute(teste)
	var novos: String = _pacote.get_base_dir().path_join("novos-%d" % OS.get_process_id())
	DirAccess.make_dir_recursive_absolute(novos)
	if not (_abrir_zip(novos) if OS.get_name() == "Windows" else OS.execute("tar", ["-xJf", _pacote, "-C", novos]) == 0):
		return _erro()
	if _trocar_e_reiniciar(novos, exe) <= 0:
		return _erro()
	get_tree().quit()


func _abrir_zip(novos: String) -> bool:
	var zip := ZIPReader.new()
	if zip.open(_pacote) != OK:
		return false
	for nome: String in zip.get_files():
		# "_sc_" liga o modo portátil: nunca entra numa instalação que já existe
		if nome.ends_with("/") or nome == "_sc_" or nome.contains(".."):
			continue
		var caminho: String = novos.path_join(nome)
		DirAccess.make_dir_recursive_absolute(caminho.get_base_dir())
		var saida := FileAccess.open(caminho, FileAccess.WRITE)
		if saida == null:
			return false
		saida.store_buffer(zip.read_file(nome))
		saida.close()
	return true


## os arquivos só podem ser trocados com o programa fechado: um pequeno script espera e troca
func _trocar_e_reiniciar(novos: String, exe: String) -> int:
	var pid: int = OS.get_process_id()
	var windows: bool = OS.get_name() == "Windows"
	var script: String = _pacote.get_base_dir().path_join("aplicar.cmd" if windows else "aplicar.sh")
	var linhas: PackedStringArray
	if windows:
		var de: String = novos.replace("/", "\\")
		var para: String = exe.get_base_dir().replace("/", "\\")
		linhas = [
			"@echo off",
			"chcp 65001 >nul",
			":espera",
			"tasklist /fi \"PID eq %d\" 2>nul | find \" %d \" >nul && (ping -n 2 127.0.0.1 >nul & goto espera)" % [pid, pid],
			"xcopy /y /q /e \"%s\\*\" \"%s\\\" >nul" % [de, para],
			"start \"\" \"%s\"" % exe.replace("/", "\\"),
		]
	else:
		linhas = [
			"while kill -0 %d 2>/dev/null; do sleep 1; done" % pid,
			"cp -f %s %s && chmod +x %s" % [_aspas(novos.path_join("bethel")), _aspas(exe), _aspas(exe)],
			"nohup %s >/dev/null 2>&1 &" % _aspas(exe),
		]
	var saida := FileAccess.open(script, FileAccess.WRITE)
	if saida == null:
		return -1
	saida.store_string(("\r\n" if windows else "\n").join(linhas) + ("\r\n" if windows else "\n"))
	saida.close()
	if windows:
		return OS.create_process("cmd.exe", ["/c", script.replace("/", "\\")])
	return OS.create_process("/bin/sh", [script])


static func _aspas(s: String) -> String:
	return "'" + s.replace("'", "'\\''") + "'"
