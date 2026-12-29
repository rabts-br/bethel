extends Node2D
## Plataforma: setas para andar, Enter/Espaço para pular. Edite CHAO e ESTRELAS para criar a fase.

const GRAVIDADE := 900.0
const VELOCIDADE := 180.0
const PULO := 380.0
const CHAO: Array[Rect2] = [Rect2(0, 320, 420, 40), Rect2(470, 320, 420, 40), Rect2(200, 240, 110, 16),
	Rect2(380, 180, 110, 16), Rect2(590, 240, 120, 16), Rect2(950, 280, 260, 80)]
const ESTRELAS: Array[Vector2] = [Vector2(120, 290), Vector2(255, 210), Vector2(435, 150), Vector2(650, 210), Vector2(1080, 250)]

var heroi := Node2D.new()
var camera := Camera2D.new()
var hud := CanvasLayer.new()
var placar := Label.new()
var velocidade := Vector2.ZERO
var no_chao := false
var pontos: int = 0
var restantes: Array[Vector2] = ESTRELAS.duplicate()

func _ready() -> void:
	heroi.name = "Heroi"
	heroi.position = Vector2(60, 300)
	heroi.draw.connect(func() -> void:
		heroi.draw_rect(Rect2(-12, -28, 24, 28), Color("6d5cff"))
		heroi.draw_circle(Vector2(5, -20), 3, Color.WHITE))
	add_child(heroi)
	camera.position = Vector2(320, 225)    # sobra espaço embaixo para os botões de toque
	add_child(camera)
	add_child(hud)
	placar.position = Vector2(16, 12)
	hud.add_child(placar)
	_botao("<", "ui_left", Vector2(0, 1), Vector2(16, -72))
	_botao(">", "ui_right", Vector2(0, 1), Vector2(96, -72))
	_botao("Pular", "ui_accept", Vector2(1, 1), Vector2(-88, -72))
	_atualizar()

func _physics_process(delta: float) -> void:
	velocidade.x = Input.get_axis("ui_left", "ui_right") * VELOCIDADE
	velocidade.y += GRAVIDADE * delta
	if no_chao and Input.is_action_just_pressed("ui_accept"):
		velocidade.y = -PULO
	var antes := heroi.position.y
	heroi.position += velocidade * delta
	no_chao = false
	for p: Rect2 in CHAO:
		# só apoia quem vem de cima
		if velocidade.y >= 0.0 and antes <= p.position.y + 0.5 and heroi.position.y >= p.position.y \
				and heroi.position.x + 12 > p.position.x and heroi.position.x - 12 < p.end.x:
			heroi.position.y = p.position.y
			velocidade.y = 0.0
			no_chao = true
	if heroi.position.y > 500:
		heroi.position = Vector2(60, 300)
		velocidade = Vector2.ZERO
	for e: Vector2 in restantes.duplicate():
		if e.distance_to(heroi.position + Vector2(0, -14)) < 22:
			restantes.erase(e)
			pontos += 1
			_atualizar()
	camera.position.x = maxf(320.0, heroi.position.x)

func _atualizar() -> void:
	placar.text = "Estrelas: %d de %d" % [pontos, ESTRELAS.size()] if not restantes.is_empty() else "Fase completa!"
	queue_redraw()

func _draw() -> void:
	for p: Rect2 in CHAO:
		draw_rect(p, Color("2f8f6b"))
		draw_rect(Rect2(p.position, Vector2(p.size.x, 5)), Color("49c28f"))
	for e: Vector2 in restantes:
		draw_circle(e, 9, Color("ffcc44"))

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
