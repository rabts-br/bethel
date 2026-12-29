@tool
extends Control
@warning_ignore_start("inferred_declaration", "untyped_declaration", "return_value_discarded", "unsafe_method_access", "unsafe_property_access", "unsafe_cast", "unsafe_call_argument", "integer_division", "narrowing_conversion")
## Abertura "made with bethel" dos jogos feitos na Bethel: o símbolo é desenhado, ganha cor
## e o nome entra letra por letra. Um toque ou clique pula.
## A engine define "proxima" (cena principal) e "fonte_dados" antes de colocar o nó na árvore.

const FUNDO := Color("0b0b0f")
const CLARO := Color("f5f5f7")
const VIOLETA := Color("6d5cff")
const DURACAO: float = 2.5
const SAIDA: float = 2.25          # daqui em diante é só o desaparecer
const FORA: Array[Vector3] = [Vector3(413, 145, 30), Vector3(940, 145, 34), Vector3(1108, 312, 28), Vector3(987, 485, 18), Vector3(1141, 636, 30), Vector3(962, 858, 34), Vector3(413, 858, 30)]
const PLAY: Array[Vector3] = [Vector3(610, 342, 22), Vector3(887, 503, 20), Vector3(610, 675, 22)]
const CENTRO := Vector2(777, 501)

var proxima: String = ""
var fonte_dados: PackedByteArray

var t: float = 0.0
var _fora: PackedVector2Array
var _play: PackedVector2Array
var _fina: FontVariation
var _grossa: FontVariation
var _espera: int = 0
var _carregando: bool = false
var _modo_antes: int = 0


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_fora = _contorno(FORA)
	_play = _contorno(PLAY)
	_fina = _fonte(600)
	_grossa = _fonte(800)
	# desenha na resolução real da tela, mesmo em jogo pixel art com stretch "viewport"
	_modo_antes = get_window().content_scale_mode
	get_window().content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED


func _exit_tree() -> void:
	get_window().content_scale_mode = _modo_antes as Window.ContentScaleMode


func _fonte(peso: int) -> FontVariation:
	var base := FontFile.new()
	base.data = fonte_dados
	var f := FontVariation.new()
	f.base_font = base
	f.variation_opentype = {TextServerManager.get_primary_interface().name_to_tag("wght"): peso}
	return f


## arredonda cada canto com uma curva
func _contorno(cantos: Array[Vector3]) -> PackedVector2Array:
	var out := PackedVector2Array()
	var n: int = cantos.size()
	for i: int in n:
		var c := Vector2(cantos[i].x, cantos[i].y)
		var antes := Vector2(cantos[(i + n - 1) % n].x, cantos[(i + n - 1) % n].y)
		var depois := Vector2(cantos[(i + 1) % n].x, cantos[(i + 1) % n].y)
		var raio: float = cantos[i].z
		var p: Vector2 = c + (antes - c).normalized() * raio
		var q: Vector2 = c + (depois - c).normalized() * raio
		for k: int in 7:
			var u: float = k / 6.0
			out.append(p.lerp(c, u).lerp(c.lerp(q, u), u))
	return out


func _gui_input(ev: InputEvent) -> void:
	var clique: bool = ev is InputEventMouseButton and (ev as InputEventMouseButton).pressed
	var toque: bool = ev is InputEventScreenTouch and (ev as InputEventScreenTouch).pressed
	if (clique or toque) and t > 0.3:
		t = maxf(t, SAIDA)


func _process(delta: float) -> void:
	if _carregando:
		return
	if _espera > 0:
		_espera -= 1
		return
	t += minf(delta, 0.05)        # um engasgo no carregamento não pula a animação
	if not proxima.is_empty() and t >= SAIDA:
		t = SAIDA                 # o logo fica parado na tela enquanto o jogo monta
		_abrir_jogo()
		return
	modulate.a = clampf((DURACAO - t) / 0.25, 0.0, 1.0)
	queue_redraw()
	if t >= DURACAO:
		set_process(false)
		get_parent().queue_free()


func _abrir_jogo() -> void:
	var cena: String = proxima
	proxima = ""
	# um autoload pode já ter aberto outra cena: nesse caso, ela vale
	if get_tree().current_scene != null:
		return
	_carregando = true
	# a cena monta com o modo de tela do próprio jogo
	get_window().content_scale_mode = _modo_antes as Window.ContentScaleMode
	var erro: Error = get_tree().change_scene_to_file(cena)
	if erro != OK:
		push_error("Falha ao abrir a cena principal: " + cena)
		get_tree().quit(1)
		return
	await get_tree().scene_changed
	_modo_antes = get_window().content_scale_mode
	get_window().content_scale_mode = Window.CONTENT_SCALE_MODE_DISABLED
	_carregando = false
	_espera = 2


func _suave(x: float) -> float:
	x = clampf(x, 0.0, 1.0)
	return x * x * (3.0 - 2.0 * x)


## a parte já desenhada de um contorno fechado
func _traco(c: PackedVector2Array, parte: float) -> PackedVector2Array:
	var total: float = 0.0
	for i: int in c.size():
		total += c[i].distance_to(c[(i + 1) % c.size()])
	var resta: float = total * clampf(parte, 0.0, 1.0)
	var out := PackedVector2Array([c[0]])
	for i: int in c.size():
		var a: Vector2 = c[i]
		var b: Vector2 = c[(i + 1) % c.size()]
		var trecho: float = a.distance_to(b)
		if trecho >= resta:
			out.append(a.lerp(b, resta / maxf(trecho, 0.001)))
			break
		out.append(b)
		resta -= trecho
	return out


func _na_tela(c: PackedVector2Array, meio: Vector2, escala: float) -> PackedVector2Array:
	var out := PackedVector2Array()
	for p: Vector2 in c:
		out.append(meio + (p - CENTRO) * escala)
	return out


## texto centralizado, letra por letra: cada uma sobe e acende um pouco depois da anterior
func _letras(fonte: Font, texto: String, base: float, tam: int, aperto: float, cor: Color,
		inicio: float, passo: float, sobe: float) -> void:
	var largura: float = fonte.get_string_size(texto, HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x + aperto * tam * (texto.length() - 1)
	var x0: float = (size.x - largura) * 0.5
	for i: int in texto.length():
		var a: float = _suave((t - inicio - i * passo) / 0.28)
		if a <= 0.0:
			continue
		var x: float = x0 + fonte.get_string_size(texto.left(i), HORIZONTAL_ALIGNMENT_LEFT, -1, tam).x + aperto * tam * i
		var c: Color = VIOLETA.lerp(cor, _suave((t - inicio - i * passo - 0.1) / 0.35))
		draw_string(fonte, Vector2(x, base + sobe * (1.0 - a)), texto[i], HORIZONTAL_ALIGNMENT_LEFT, -1, tam, Color(c, cor.a * a))


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), FUNDO)
	# tudo é medido numa unidade que cabe em pé ou deitado, do relógio à TV
	var u: float = minf(size.x / 270.0, size.y / 420.0)
	var meio := Vector2(size.x * 0.5, size.y * 0.5 - 46.0 * u)
	var cheio: float = _suave((t - 0.5) / 0.28)
	var pulo: float = 1.0 + 0.09 * sin(clampf((t - 0.5) / 0.35, 0.0, 1.0) * PI)
	var escala: float = 0.13 * pulo * u
	var fora: PackedVector2Array = _na_tela(_fora, meio, escala)
	for i: int in 12:
		draw_circle(meio, (34.0 + i * 9.0) * u, Color(VIOLETA, 0.028 * cheio), true, -1.0, true)
	var onda: float = clampf((t - 0.65) / 0.6, 0.0, 1.0)
	if onda > 0.0 and onda < 1.0:
		draw_arc(meio, (40.0 + 130.0 * _suave(onda)) * u, 0.0, TAU, 96, Color(VIOLETA, 0.55 * (1.0 - onda)), 2.0 * u, true)
	if cheio > 0.0:
		draw_colored_polygon(fora, Color(CLARO, cheio))
	var riscado: PackedVector2Array = _traco(fora, _suave(t / 0.55))
	if riscado.size() > 1:
		draw_polyline(riscado, VIOLETA.lerp(CLARO, cheio), maxf(1.5, 2.6 * u), true)
	var p: float = _suave((t - 0.72) / 0.25)
	if p > 0.05:
		var centro_play: Vector2 = meio + (Vector2(702, 507) - CENTRO) * escala
		var tri := PackedVector2Array()
		for q: Vector2 in _na_tela(_play, meio, escala):
			tri.append(centro_play + (q - centro_play) * (p + 0.25 * sin(p * PI)))
		draw_colored_polygon(tri, FUNDO)
	_letras(_fina, "made with", meio.y + 90.0 * u, maxi(8, int(13.0 * u)), 0.06, Color(CLARO, 0.6), 0.9, 0.02, 5.0 * u)
	_letras(_grossa, "bethel", meio.y + 138.0 * u, maxi(12, int(50.0 * u)), -0.04, CLARO, 1.02, 0.07, 14.0 * u)
