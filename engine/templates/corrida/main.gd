extends Node2D
## Corrida: setas (ou botões) para trocar de faixa. Sobreviva; a pista acelera.

const FAIXAS: Array[float] = [220.0, 320.0, 420.0]

var carro := Node2D.new()
var hud := CanvasLayer.new()
var placar := Label.new()
var faixa: int = 1
var rivais: Array[Vector2] = []
var distancia: float = 0.0
var velocidade: float = 200.0
var bateu := false
var _proximo: float = 1.2
var _sorte := RandomNumberGenerator.new()

func _ready() -> void:
	_sorte.seed = 7    # trânsito sempre igual, para o teste dar o mesmo resultado
	carro.name = "Carro"
	carro.position = Vector2(FAIXAS[faixa], 300)
	carro.z_index = 1
	carro.draw.connect(func() -> void: _desenhar_carro(carro, Vector2.ZERO, Color("6d5cff")))
	add_child(carro)
	add_child(hud)
	placar.position = Vector2(16, 12)
	hud.add_child(placar)
	_botao("<", "ui_left", Vector2(0, 1), Vector2(16, -72))
	_botao(">", "ui_right", Vector2(1, 1), Vector2(-88, -72))

func _desenhar_carro(onde: CanvasItem, p: Vector2, cor: Color) -> void:
	onde.draw_rect(Rect2(p.x - 22, p.y - 34, 44, 68), cor)
	onde.draw_rect(Rect2(p.x - 15, p.y - 16, 30, 20), Color("0b0b0f"))

func _physics_process(delta: float) -> void:
	if bateu:
		if Input.is_action_just_pressed("ui_accept"):
			get_tree().reload_current_scene()
		return
	if Input.is_action_just_pressed("ui_left"):
		faixa = maxi(0, faixa - 1)
	if Input.is_action_just_pressed("ui_right"):
		faixa = mini(FAIXAS.size() - 1, faixa + 1)
	carro.position.x = move_toward(carro.position.x, FAIXAS[faixa], 700.0 * delta)
	velocidade += 6.0 * delta
	distancia += velocidade * delta / 20.0
	_proximo -= delta
	if _proximo <= 0.0:
		rivais.append(Vector2(FAIXAS[_sorte.randi_range(0, 2)], -60))
		_proximo = 240.0 / velocidade
	for i: int in range(rivais.size() - 1, -1, -1):
		rivais[i].y += velocidade * delta
		if absf(rivais[i].x - carro.position.x) < 42 and absf(rivais[i].y - carro.position.y) < 64:
			bateu = true
		if rivais[i].y > 460:
			rivais.remove_at(i)
	placar.text = "Bateu! %d m. Enter para recomeçar" % int(distancia) if bateu else "%d m" % int(distancia)
	queue_redraw()

func _draw() -> void:
	draw_rect(Rect2(170, -200, 300, 900), Color("23232b"))
	var passo := fmod(distancia * 20.0, 60.0)
	for x: float in [270.0, 370.0]:
		for y: int in range(-2, 9):
			draw_rect(Rect2(x - 2, y * 60 + passo, 4, 30), Color("f5f5f7"))
	for r: Vector2 in rivais:
		_desenhar_carro(self, r, Color("e5533d"))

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
