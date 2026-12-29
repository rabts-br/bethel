extends Node2D
## Aventura vista de cima: setas para andar. Pegue a chave e chegue à porta. Edite MAPA à vontade.

const CELULA := 40
const MAPA: Array[String] = [
	"################",
	"#H.....#.......#",
	"#..##..#...K...#",
	"#..##..........#",
	"#......#####...#",
	"####...........#",
	"#..........#...#",
	"#..#####.P.#...#",
	"################",
]

var heroi := Node2D.new()
var hud := CanvasLayer.new()
var aviso := Label.new()
var chave := Vector2.ZERO
var porta := Vector2.ZERO
var tem_chave := false
var venceu := false

func _ready() -> void:
	for y: int in MAPA.size():
		for x: int in MAPA[y].length():
			var centro := Vector2(x + 0.5, y + 0.5) * CELULA
			match MAPA[y][x]:
				"H": heroi.position = centro
				"K": chave = centro
				"P": porta = centro
	heroi.name = "Heroi"
	heroi.draw.connect(func() -> void:
		heroi.draw_circle(Vector2.ZERO, 13, Color("6d5cff"))
		heroi.draw_circle(Vector2(5, -4), 3, Color.WHITE))
	add_child(heroi)
	add_child(hud)
	aviso.position = Vector2(48, 4)
	hud.add_child(aviso)
	_botao("<", "ui_left", Vector2(0, 1), Vector2(16, -72))
	_botao(">", "ui_right", Vector2(0, 1), Vector2(96, -72))
	_botao("Cima", "ui_up", Vector2(1, 1), Vector2(-88, -136))
	_botao("Baixo", "ui_down", Vector2(1, 1), Vector2(-88, -72))

func _parede(p: Vector2) -> bool:
	var c := Vector2i((p / CELULA).floor())
	return c.y < 0 or c.y >= MAPA.size() or c.x < 0 or c.x >= MAPA[c.y].length() or MAPA[c.y][c.x] == "#"

func _livre(p: Vector2) -> bool:
	for canto: Vector2 in [Vector2(-12, -12), Vector2(12, -12), Vector2(-12, 12), Vector2(12, 12)]:
		if _parede(p + canto):
			return false
	return true

func _physics_process(delta: float) -> void:
	if venceu:
		return
	var passo := Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down") * 150.0 * delta
	if _livre(heroi.position + Vector2(passo.x, 0)):
		heroi.position.x += passo.x
	if _livre(heroi.position + Vector2(0, passo.y)):
		heroi.position.y += passo.y
	if not tem_chave and heroi.position.distance_to(chave) < 22:
		tem_chave = true
		queue_redraw()
	if tem_chave and heroi.position.distance_to(porta) < 22:
		venceu = true
	aviso.text = "Você venceu!" if venceu else ("Vá até a porta" if tem_chave else "Encontre a chave")

func _draw() -> void:
	for y: int in MAPA.size():
		for x: int in MAPA[y].length():
			var r := Rect2(x * CELULA, y * CELULA, CELULA, CELULA)
			draw_rect(r, Color("3a3a55") if MAPA[y][x] == "#" else Color("17171f"))
	draw_rect(Rect2(porta - Vector2(14, 18), Vector2(28, 36)), Color("49c28f") if tem_chave else Color("8a5a2b"))
	if not tem_chave:
		draw_circle(chave, 8, Color("ffcc44"))
		draw_rect(Rect2(chave + Vector2(4, -3), Vector2(14, 6)), Color("ffcc44"))

func _botao(texto: String, acao: String, ancora: Vector2, desloc: Vector2) -> void:
	var b := Button.new()
	b.text = texto
	b.focus_mode = Control.FOCUS_NONE
	b.modulate = Color(1, 1, 1, 0.55)
	b.anchor_left = ancora.x
	b.anchor_right = ancora.x
	b.anchor_top = ancora.y
	b.anchor_bottom = ancora.y
	b.offset_left = desloc.x
	b.offset_top = desloc.y
	b.offset_right = desloc.x + 72
	b.offset_bottom = desloc.y + 56
	b.button_down.connect(func() -> void: Input.action_press(acao))
	b.button_up.connect(func() -> void: Input.action_release(acao))
	hud.add_child(b)
