@tool
extends Control
@warning_ignore_start("inferred_declaration", "untyped_declaration", "return_value_discarded", "unsafe_method_access", "unsafe_property_access", "unsafe_cast", "unsafe_call_argument", "integer_division", "narrowing_conversion")
## Abertura do programa Bethel (opção A5, "Mínima"): o símbolo aparece, abre espaço
## e o nome desliza para fora dele. Um clique ou toque pula.

const FUNDO := Color("0b0b0f")
const CLARO := Color("f5f5f7")
const VIOLETA := Color("8b7bff")
const DURACAO: float = 1.8
const FORA: Array[Vector3] = [Vector3(413, 145, 30), Vector3(940, 145, 34), Vector3(1108, 312, 28), Vector3(987, 485, 18), Vector3(1141, 636, 30), Vector3(962, 858, 34), Vector3(413, 858, 30)]
const PLAY: Array[Vector3] = [Vector3(610, 342, 22), Vector3(887, 503, 20), Vector3(610, 675, 22)]
const CENTRO := Vector2(777, 501)

var fonte_dados: PackedByteArray
var t: float = 0.0
var _fora: PackedVector2Array
var _play: PackedVector2Array
var _grossa: FontVariation


func _ready() -> void:
	process_mode = Node.PROCESS_MODE_ALWAYS
	set_anchors_and_offsets_preset(Control.PRESET_FULL_RECT)
	mouse_filter = Control.MOUSE_FILTER_STOP
	texture_filter = CanvasItem.TEXTURE_FILTER_LINEAR
	_fora = _contorno(FORA)
	_play = _contorno(PLAY)
	_grossa = _fonte(800)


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
	if clique:
		t = maxf(t, DURACAO - 0.2)


func _process(delta: float) -> void:
	t += minf(delta, 0.05)
	modulate.a = clampf((DURACAO - t) / 0.2, 0.0, 1.0)
	queue_redraw()
	if t >= DURACAO:
		set_process(false)
		get_parent().queue_free()


func _parte(a: float, b: float) -> float:
	return clampf((t - a) / (b - a), 0.0, 1.0)


func _solta(x: float) -> float:
	return 1.0 - pow(1.0 - x, 3.0)


func _vai_e_vem(x: float) -> float:
	return 4.0 * x * x * x if x < 0.5 else 1.0 - pow(-2.0 * x + 2.0, 3.0) / 2.0


func _draw() -> void:
	draw_rect(Rect2(Vector2.ZERO, size), FUNDO)
	# cabe em qualquer janela, em pé ou deitada
	var u: float = minf(size.x, size.y * 1.15)
	var lado: float = u * 0.34 * 0.55
	var px: int = maxi(12, int(u * 0.15))
	var aperto: float = -0.04 * px
	var nome: String = "bethel"
	var largura: float = _grossa.get_string_size(nome, HORIZONTAL_ALIGNMENT_LEFT, -1, px).x + aperto * (nome.length() - 1)
	var total: float = lado + px * 0.35 + largura
	var x: float = size.x * 0.5 - total * 0.5
	var y: float = size.y * 0.5

	# o nome desliza da direita do símbolo; o que ainda está atrás dele fica coberto
	var chega: float = _vai_e_vem(_parte(0.4, 0.95))
	var tx: float = x + lado + px * 0.35 - (1.0 - chega) * largura * 0.6
	var alfa: float = _parte(0.5, 0.9)
	if alfa > 0.0:
		var base: float = y + (_grossa.get_ascent(px) - _grossa.get_descent(px)) * 0.5
		for i: int in nome.length():
			var antes: float = _grossa.get_string_size(nome.left(i), HORIZONTAL_ALIGNMENT_LEFT, -1, px).x
			draw_string(_grossa, Vector2(tx + antes + aperto * i, base), nome[i], HORIZONTAL_ALIGNMENT_LEFT, -1, px, Color(CLARO, alfa))

	var meio := Vector2(x + lado * 0.5 + (total - lado) * 0.5 * (1.0 - _vai_e_vem(_parte(0.35, 0.85))), y)
	draw_rect(Rect2(0.0, 0.0, meio.x + lado * 0.5, size.y), FUNDO)
	var a: float = _solta(_parte(0.0, 0.5))
	if a > 0.0:
		var escala: float = lado / 729.0
		var fora := PackedVector2Array()
		for q: Vector2 in _fora:
			fora.append(meio + (q - CENTRO) * escala)
		var tri := PackedVector2Array()
		for q: Vector2 in _play:
			tri.append(meio + (q - CENTRO) * escala)
		draw_colored_polygon(fora, Color(CLARO, a))
		draw_polyline(fora + PackedVector2Array([fora[0]]), Color(CLARO, a), 1.0, true)
		draw_colored_polygon(tri, FUNDO)

	# barra de carregamento
	var bw: float = u * 0.5
	var by: float = y + u * 0.39
	draw_rect(Rect2((size.x - bw) * 0.5, by, bw, 3.0), Color(1, 1, 1, 0.12))
	draw_rect(Rect2((size.x - bw) * 0.5, by, bw * _vai_e_vem(_parte(0.2, 1.65)), 3.0), VIOLETA)
