extends CanvasLayer
## Controles de toque: um direcional à esquerda e um botão à direita.
## Adicione este script a um nó CanvasLayer (ou use como autoload). Ele aciona ações do InputMap,
## então o jogo continua lendo Input.get_vector("ui_left", "ui_right", "ui_up", "ui_down") como no teclado.

@export var acao_botao: String = "ui_accept"
@export var raio: float = 56.0

var _dedo: int = -1
var _centro := Vector2.ZERO
var _alavanca := Vector2.ZERO
var _desenho := Control.new()
var _botao := Button.new()

func _ready() -> void:
	_desenho.set_anchors_preset(Control.PRESET_FULL_RECT)
	_desenho.mouse_filter = Control.MOUSE_FILTER_IGNORE
	_desenho.draw.connect(_desenhar)
	add_child(_desenho)
	_botao.text = "A"
	_botao.focus_mode = Control.FOCUS_NONE
	_botao.modulate = Color(1, 1, 1, 0.6)
	_botao.set_anchors_preset(Control.PRESET_BOTTOM_RIGHT)
	_botao.offset_left = -96
	_botao.offset_top = -96
	_botao.offset_right = -24
	_botao.offset_bottom = -24
	_botao.button_down.connect(func() -> void: Input.action_press(acao_botao))
	_botao.button_up.connect(func() -> void: Input.action_release(acao_botao))
	add_child(_botao)

func _centro_parado() -> Vector2:
	return Vector2(raio + 32.0, _desenho.size.y - raio - 32.0)

func _input(e: InputEvent) -> void:
	if e is InputEventScreenTouch:
		var t := e as InputEventScreenTouch
		if t.pressed and _dedo < 0 and t.position.x < _desenho.size.x * 0.5:
			_dedo = t.index
			_centro = t.position
			_mover(t.position)
		elif not t.pressed and t.index == _dedo:
			_dedo = -1
			_mover(_centro)
	elif e is InputEventScreenDrag and (e as InputEventScreenDrag).index == _dedo:
		_mover((e as InputEventScreenDrag).position)

func _mover(p: Vector2) -> void:
	_alavanca = (p - _centro).limit_length(raio)
	var v := _alavanca / raio
	_acao("ui_left", -v.x)
	_acao("ui_right", v.x)
	_acao("ui_up", -v.y)
	_acao("ui_down", v.y)
	_desenho.queue_redraw()

func _acao(nome: String, forca: float) -> void:
	if forca > 0.25:
		Input.action_press(nome, minf(forca, 1.0))
	else:
		Input.action_release(nome)

func _desenhar() -> void:
	var c := _centro if _dedo >= 0 else _centro_parado()
	_desenho.draw_circle(c, raio, Color(1, 1, 1, 0.12))
	_desenho.draw_circle(c + (_alavanca if _dedo >= 0 else Vector2.ZERO), raio * 0.45, Color(1, 1, 1, 0.35))
