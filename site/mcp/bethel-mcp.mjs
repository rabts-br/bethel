#!/usr/bin/env node
// Conector MCP da Bethel. Sem dependências: precisa só do Node 18 ou mais novo.
//   node bethel-mcp.mjs /caminho/do/projeto
// Fala MCP por stdin/stdout com o agente e, quando o editor está aberto com a ponte
// instalada, conversa com ele por 127.0.0.1 (protegido por uma senha gerada no projeto).
import {spawn} from 'node:child_process';
import fs from 'node:fs';
import net from 'node:net';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';

const VERSION = '1.1.0';
let project = path.resolve(process.argv[2] || process.env.BETHEL_PROJECT || process.cwd());

/* ---------- arquivos, sempre dentro do projeto ---------- */
const real = p => { try { return fs.realpathSync(p); } catch { const up = path.dirname(p); return up === p ? p : path.join(real(up), path.basename(p)); } };
function inside(rel) {
  const clean = String(rel ?? '').replace(/^res:\/\//, '');
  const full = path.resolve(project, clean), root = real(project), target = real(full);
  if (target !== root && !target.startsWith(root + path.sep)) throw new Error(`"${rel}" fica fora do projeto`);
  return full;
}
const projectFile = () => path.join(project, 'project.godot');
function needProject() { if (!fs.existsSync(projectFile())) throw new Error(`Não há projeto em ${project}. Use create_project.`); }
function walk(dir, out = [], depth = 0) {
  if (depth > 8 || out.length > 800) return out;
  for (const e of fs.readdirSync(dir, {withFileTypes: true})) {
    if (e.name.startsWith('.')) continue;
    const full = path.join(dir, e.name);
    if (e.isDirectory()) walk(full, out, depth + 1);
    else if (e.isFile()) out.push('res://' + path.relative(project, full).split(path.sep).join('/'));
  }
  return out;
}

/* ---------- executável da Bethel ---------- */
function engine() {
  const env = process.env.BETHEL_PATH;
  if (env) { if (fs.existsSync(env)) return env; throw new Error(`BETHEL_PATH aponta para um arquivo que não existe: ${env}`); }
  const home = os.homedir(), win = process.platform === 'win32';
  const places = win ? [path.join(process.env.LOCALAPPDATA || '', 'Programs', 'Bethel', 'Bethel.exe')]
    : process.platform === 'darwin' ? ['/Applications/Bethel.app/Contents/MacOS/Bethel', path.join(home, 'Applications/Bethel.app/Contents/MacOS/Bethel')]
    : [path.join(home, '.local/bin/bethel'), '/usr/local/bin/bethel'];
  for (const dir of (process.env.PATH || '').split(path.delimiter)) places.push(path.join(dir, win ? 'Bethel.exe' : 'bethel'));
  const found = places.find(p => p && fs.existsSync(p));
  if (!found) throw new Error('Não encontrei a Bethel. Instale em https://bethel.rabts.com/download/ ou defina BETHEL_PATH.');
  return found;
}
function run(args, seconds = 60, command) {
  return new Promise((resolve, reject) => {
    let out = '', timedOut = false;
    const child = spawn(command || engine(), command ? args : ['--headless', ...args], {cwd: project, stdio: ['ignore', 'pipe', 'pipe']});
    const keep = d => { out += d; if (out.length > 60000) out = out.slice(-40000); };
    child.stdout.on('data', keep); child.stderr.on('data', keep);
    const timer = setTimeout(() => { timedOut = true; child.kill('SIGKILL'); }, seconds * 1000);
    child.on('error', reject);
    child.on('close', code => { clearTimeout(timer); resolve({code, timedOut, output: out.replace(/\x1b\[[0-9;]*m/g, '').trim()}); });
  });
}
const failures = text => text.split('\n').filter(l => /SCRIPT ERROR|^ERROR:|Parse Error/.test(l.trim()));
async function imported() { if (!fs.existsSync(path.join(project, '.godot'))) await run(['--path', project, '--import'], 180); }

/* ---------- teste do jogo (a Bethel grava um relatório e sai com erro se algo falhar) ---------- */
const hasCommand = name => (process.env.PATH || '').split(path.delimiter).some(dir => dir && fs.existsSync(path.join(dir, name)));
async function agentRun(flags, {screen = false, seconds = 180} = {}) {
  needProject(); await imported();
  const out = fs.mkdtempSync(path.join(os.tmpdir(), 'bethel-test-'));
  const args = ['--path', project, '--fixed-fps', '60', '--', ...flags, `--bethel-out=${out}`];
  // fotos precisam de tela: no Windows e no Mac há uma; no Linux sem tela usamos o xvfb, se existir
  const linux = process.platform === 'linux', display = !linux || process.env.DISPLAY || process.env.WAYLAND_DISPLAY;
  let command = engine(), full = ['--headless', ...args];
  if (screen && display) full = args;
  else if (screen && hasCommand('xvfb-run')) { command = 'xvfb-run'; full = ['-a', '-s', '-screen 0 1920x1080x24', engine(), '--rendering-driver', 'opengl3', '--audio-driver', 'Dummy', ...args]; }
  const r = await run(full, seconds, command);
  let report;
  try { report = JSON.parse(fs.readFileSync(path.join(out, 'report.json'), 'utf8')); }
  catch { throw new Error(r.timedOut ? 'O jogo não terminou a tempo.' : 'Sem relatório: atualize a Bethel em https://bethel.rabts.com/download/\n' + r.output.slice(-3000)); }
  const images = report.screenshots.slice(0, 6).map(file => ({type: 'image', mimeType: 'image/png', data: fs.readFileSync(file).toString('base64')}));
  fs.rmSync(out, {recursive: true, force: true});
  return {report, images};
}

/* ---------- ponte com o editor aberto ---------- */
function editor(command, params = {}) {
  needProject();
  const file = path.join(project, '.bethel_bridge.json');
  const hint = 'O editor não está conectado. Rode install_editor_bridge, depois abra o projeto na Bethel (ou reabra, se já estava aberto).';
  let info; try { info = JSON.parse(fs.readFileSync(file, 'utf8')); } catch { throw new Error(hint); }
  return new Promise((resolve, reject) => {
    let buffer = '';
    const socket = net.connect({host: '127.0.0.1', port: info.port}, () => socket.write(JSON.stringify({token: info.token, command, params}) + '\n'));
    socket.setTimeout(20000, () => { socket.destroy(); reject(new Error('O editor não respondeu em 20 s.')); });
    socket.on('error', () => reject(new Error(hint)));
    socket.on('data', d => {
      buffer += d;
      const end = buffer.indexOf('\n'); if (end < 0) return;
      socket.end();
      const reply = JSON.parse(buffer.slice(0, end));
      reply.ok ? resolve(reply.result) : reject(new Error(reply.error));
    });
  });
}

const PLUGIN_CFG = `[plugin]

name="Bethel Bridge"
description="Permite que um agente de IA, pelo conector MCP, controle este editor."
author="Rabts"
version="${VERSION}"
script="bridge.gd"
`;
const PLUGIN_GD = String.raw`@tool
extends EditorPlugin
# Ponte entre o conector MCP e o editor. Ouve só em 127.0.0.1 e exige a senha do arquivo do projeto.

const INFO := "res://.bethel_bridge.json"
var server := TCPServer.new()
var peers: Array = []
var token := ""

func _enter_tree() -> void:
	var port := 0
	for candidate in range(8790, 8830):
		if server.listen(candidate, "127.0.0.1") == OK:
			port = candidate
			break
	if port == 0:
		push_warning("Bethel Bridge: nenhuma porta livre")
		return
	token = Crypto.new().generate_random_bytes(24).hex_encode()
	var file := FileAccess.open(INFO, FileAccess.WRITE)
	file.store_string(JSON.stringify({"port": port, "token": token}))
	file.close()
	print("Bethel Bridge pronta na porta ", port)

func _exit_tree() -> void:
	server.stop()
	DirAccess.remove_absolute(ProjectSettings.globalize_path(INFO))

func _process(_delta: float) -> void:
	while server.is_connection_available():
		peers.append({"tcp": server.take_connection(), "text": PackedByteArray()})
	for peer in peers.duplicate():
		var tcp: StreamPeerTCP = peer.tcp
		tcp.poll()
		if tcp.get_status() != StreamPeerTCP.STATUS_CONNECTED:
			peers.erase(peer)
			continue
		var available := tcp.get_available_bytes()
		if available <= 0:
			continue
		peer.text.append_array(tcp.get_data(available)[1])
		var end: int = peer.text.find(10)
		if end < 0:
			if peer.text.size() > 1000000:
				peers.erase(peer)
			continue
		var request = JSON.parse_string(peer.text.slice(0, end).get_string_from_utf8())
		tcp.put_data((JSON.stringify(_answer(request)) + "\n").to_utf8_buffer())
		peers.erase(peer)

func _fail(message: String) -> Dictionary:
	return {"ok": false, "error": message}

func _done(result) -> Dictionary:
	return {"ok": true, "result": result}

func _tree(node: Node, root: Node) -> Dictionary:
	var item := {"name": String(node.name), "type": node.get_class(), "path": String(root.get_path_to(node))}
	if node.get_script():
		item["script"] = node.get_script().resource_path
	var children := []
	for child in node.get_children():
		if child.owner == root:
			children.append(_tree(child, root))
	if not children.is_empty():
		item["children"] = children
	return item

# textos como "Vector2(10, 20)" ou "Color(1, 0, 0)" viram o valor correspondente
func _value(target: Object, property: String, value):
	var current = target.get(property)
	if value is String:
		if value.begins_with("res://") and typeof(current) != TYPE_STRING and ResourceLoader.exists(value):
			return load(value)
		if typeof(current) != TYPE_STRING and typeof(current) != TYPE_STRING_NAME:
			var parsed = str_to_var(value)
			if parsed != null:
				return parsed
	return value

func _apply(node: Node, properties: Dictionary) -> String:
	var known := {}
	for info in node.get_property_list():
		known[info.name] = true
	for property in properties:
		if not known.has(property):
			return "O nó " + node.get_class() + " não tem a propriedade " + property
		node.set(property, _value(node, property, properties[property]))
	return ""

func _answer(request) -> Dictionary:
	if not request is Dictionary or request.get("token", "") != token:
		return _fail("senha inválida")
	var params: Dictionary = request.get("params", {})
	var editor := get_editor_interface()
	var root := editor.get_edited_scene_root()
	var command: String = request.get("command", "")
	match command:
		"status":
			return _done({"project": ProjectSettings.get_setting("application/config/name"), "open_scene": root.scene_file_path if root else "", "playing": editor.is_playing_scene()})
		"new_scene":
			var path: String = params.get("path", "")
			var type: String = params.get("root_type", "Node2D")
			if not ClassDB.can_instantiate(type) or not ClassDB.is_parent_class(type, "Node"):
				return _fail("Tipo de nó desconhecido: " + type)
			var made: Node = ClassDB.instantiate(type)
			made.name = params.get("root_name", path.get_file().get_basename().to_pascal_case())
			var packed := PackedScene.new()
			packed.pack(made)
			DirAccess.make_dir_recursive_absolute(ProjectSettings.globalize_path(path.get_base_dir()))
			var error := ResourceSaver.save(packed, path)
			made.free()
			if error != OK:
				return _fail("Não consegui salvar " + path)
			editor.get_resource_filesystem().scan()
			editor.open_scene_from_path(path)
			return _done("cena criada: " + path)
		"open_scene":
			if not FileAccess.file_exists(params.get("path", "")):
				return _fail("Cena não encontrada")
			editor.open_scene_from_path(params.path)
			return _done("cena aberta")
		"play":
			if params.get("scene", "") != "":
				editor.play_custom_scene(params.scene)
			else:
				editor.play_main_scene()
			return _done("jogo rodando")
		"stop":
			editor.stop_playing_scene()
			return _done("jogo parado")
		"rescan":
			editor.get_resource_filesystem().scan()
			return _done("arquivos relidos")
	if root == null:
		return _fail("Nenhuma cena aberta. Use editor_new_scene ou editor_open_scene.")
	if command == "tree":
		return _done(_tree(root, root))
	if command == "save":
		var saved := editor.save_scene()
		return _done("salva: " + root.scene_file_path) if saved == OK else _fail("Não consegui salvar a cena")
	var path_to: String = params.get("path", params.get("parent", "."))
	var node: Node = root if path_to in ["", "."] else root.get_node_or_null(NodePath(path_to))
	if node == null:
		return _fail("Nó não encontrado: " + path_to)
	match command:
		"add_node":
			var child: Node
			if params.get("scene", "") != "":
				var source = load(params.scene)
				if not source is PackedScene:
					return _fail("Não é uma cena: " + params.scene)
				child = source.instantiate(PackedScene.GEN_EDIT_STATE_INSTANCE)
			else:
				var type: String = params.get("type", "Node")
				if not ClassDB.can_instantiate(type) or not ClassDB.is_parent_class(type, "Node"):
					return _fail("Tipo de nó desconhecido: " + type)
				child = ClassDB.instantiate(type)
			child.name = params.get("name", child.get_class())
			node.add_child(child, true)
			child.owner = root
			var problem := _apply(child, params.get("properties", {}))
			if problem != "":
				child.free()
				return _fail(problem)
			editor.mark_scene_as_unsaved()
			return _done(String(root.get_path_to(child)))
		"set_properties":
			var issue := _apply(node, params.get("properties", {}))
			if issue != "":
				return _fail(issue)
			editor.mark_scene_as_unsaved()
			return _done("propriedades alteradas")
		"attach_script":
			var script = load(params.get("script", ""))
			if not script is Script:
				return _fail("Script não encontrado")
			node.set_script(script)
			editor.mark_scene_as_unsaved()
			return _done("script anexado")
		"remove_node":
			if node == root:
				return _fail("A raiz da cena não pode ser removida")
			node.get_parent().remove_child(node)
			node.queue_free()
			editor.mark_scene_as_unsaved()
			return _done("nó removido")
	return _fail("Comando desconhecido: " + command)
`;

/* ---------- ferramentas ---------- */
const str = description => ({type: 'string', description});
const tools = [];
const tool = (name, description, properties, required, handler) => tools.push({name, description, inputSchema: {type: 'object', properties, required}, handler});

tool('project_info', 'Resumo do projeto Bethel: nome, cena principal e arquivos. Comece por aqui.', {}, [], () => {
  needProject();
  const text = fs.readFileSync(projectFile(), 'utf8');
  return {folder: project, name: text.match(/config\/name="(.*)"/)?.[1], main_scene: text.match(/run\/main_scene="(.*)"/)?.[1] || null, files: walk(project)};
});
tool('create_project', 'Cria um projeto novo na pasta configurada (precisa estar sem projeto).', {name: str('Nome do jogo')}, ['name'], ({name}) => {
  if (fs.existsSync(projectFile())) throw new Error('Já existe um projeto nesta pasta.');
  fs.mkdirSync(project, {recursive: true});
  fs.writeFileSync(projectFile(), `config_version=5\n\n[application]\n\nconfig/name=${JSON.stringify(String(name))}\n`);
  fs.writeFileSync(path.join(project, '.gitignore'), '.godot/\n.bethel_bridge.json\n');
  return `Projeto criado em ${project}`;
});
tool('read_file', 'Lê um arquivo de texto do projeto (cena, script, configuração).', {path: str('res://...')}, ['path'], ({path: p}) => fs.readFileSync(inside(p), 'utf8').slice(0, 200000));
tool('write_file', 'Cria ou substitui um arquivo de texto do projeto (.gd, .tscn, .tres, project.godot...).', {path: str('res://...'), content: str('Conteúdo completo')}, ['path', 'content'], async ({path: p, content}) => {
  const full = inside(p);
  fs.mkdirSync(path.dirname(full), {recursive: true}); fs.writeFileSync(full, String(content));
  try { await editor('rescan'); } catch {}
  return `Gravado: ${p}`;
});
tool('set_main_scene', 'Define a cena que o jogo abre primeiro.', {path: str('res://...tscn')}, ['path'], ({path: p}) => {
  needProject(); inside(p);
  let text = fs.readFileSync(projectFile(), 'utf8');
  const line = `run/main_scene=${JSON.stringify(String(p))}`;
  text = /^run\/main_scene=.*$/m.test(text) ? text.replace(/^run\/main_scene=.*$/m, () => line)
    : /^\[application\]$/m.test(text) ? text.replace(/^\[application\]\n\n?/m, m => m + line + '\n') : text + `\n[application]\n\n${line}\n`;
  fs.writeFileSync(projectFile(), text);
  return `Cena principal: ${p}`;
});
tool('check_scripts', 'Verifica a sintaxe de todos os scripts GDScript do projeto.', {}, [], async () => {
  needProject(); await imported();
  const scripts = walk(project).filter(f => f.endsWith('.gd') && !f.startsWith('res://addons/bethel_bridge/')), bad = [];
  for (const file of scripts) {
    const r = await run(['--path', project, '--check-only', '--script', file], 60);
    if (r.code !== 0 || failures(r.output).length) bad.push({file, output: r.output});
  }
  return {checked: scripts.length, ok: !bad.length, errors: bad};
});
tool('run_project', 'Roda o jogo sem janela por alguns segundos e devolve as mensagens e os erros.', {seconds: {type: 'number', description: 'Duração, 1 a 60 (padrão 5)'}, scene: str('Cena específica, opcional')}, [], async ({seconds = 5, scene}) => {
  needProject(); await imported();
  if (scene) inside(scene);
  const frames = Math.round(Math.min(60, Math.max(1, Number(seconds) || 5)) * 60);
  const r = await run(['--path', project, ...(scene ? [String(scene)] : []), '--fixed-fps', '60', '--quit-after', String(frames)], 120);
  return {ok: r.code === 0 && !r.timedOut && !failures(r.output).length, exit_code: r.code, timed_out: r.timedOut, errors: failures(r.output), output: r.output.slice(-8000)};
});
tool('run_script', 'Executa um script que estende SceneTree (testes, geração de conteúdo). Ele deve chamar quit().', {path: str('res://...gd')}, ['path'], async ({path: p}) => {
  needProject(); inside(p); await imported();
  const r = await run(['--path', project, '--script', String(p)], 180);
  return {exit_code: r.code, timed_out: r.timedOut, output: r.output.slice(-12000)};
});
tool('check_project', 'Abre o projeto e carrega todos os scripts e cenas; devolve os erros com arquivo e linha.', {}, [], async () => {
  const {report} = await agentRun(['--bethel-check']);
  return {ok: report.ok, errors: report.errors, warnings: report.warnings, failures: report.failures};
});
tool('test_game', 'Joga e confere o jogo: roda um plano de passos, fotografa a tela e devolve erros, falhas, fotos e a árvore de nós. Passos: {"wait":30}, {"press":"ui_right"}, {"release":"ui_right"}, {"tap":"ui_accept"}, {"key":"Space"}, {"click":[x,y]}, {"shot":"nome"}, {"expect":{"node":"Heroi","property":"position:x","greater_than":100}} (também equals e less_than). 60 quadros = 1 segundo.',
  {steps: {type: 'array', description: 'Plano; sem ele espera 1 s e fotografa', items: {type: 'object'}}, max_frames: {type: 'number', description: 'Limite de quadros (padrão 3600)'}}, [], async ({steps, max_frames}) => {
  const file = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bethel-plan-')), 'plan.json');
  fs.writeFileSync(file, JSON.stringify({steps: steps || [], max_frames: max_frames || 3600}));
  const {report, images} = await agentRun([`--bethel-test=${file}`], {screen: true});
  fs.rmSync(path.dirname(file), {recursive: true, force: true});
  const {screenshots, ...rest} = report;
  return {content: [{type: 'text', text: JSON.stringify(rest, null, 2)}, ...images]};
});
tool('export_project', 'Exporta o jogo usando um preset de export_presets.cfg (precisa dos modelos de exportação instalados).', {preset: str('Nome do preset, ex.: Web'), output: str('Arquivo de saída dentro do projeto, ex.: build/web/index.html'), debug: {type: 'boolean'}}, ['preset', 'output'], async ({preset, output, debug}) => {
  needProject(); await imported();
  const full = inside(output); fs.mkdirSync(path.dirname(full), {recursive: true});
  const r = await run(['--path', project, debug ? '--export-debug' : '--export-release', String(preset), full], 900);
  return {ok: r.code === 0 && fs.existsSync(full), exit_code: r.code, output: r.output.slice(-8000)};
});
tool('install_editor_bridge', 'Instala no projeto o complemento que permite controlar o editor aberto.', {}, [], () => {
  needProject();
  const dir = inside('addons/bethel_bridge'); fs.mkdirSync(dir, {recursive: true});
  fs.writeFileSync(path.join(dir, 'plugin.cfg'), PLUGIN_CFG);
  fs.writeFileSync(path.join(dir, 'bridge.gd'), PLUGIN_GD);
  let text = fs.readFileSync(projectFile(), 'utf8');
  const entry = '"res://addons/bethel_bridge/plugin.cfg"';
  if (!text.includes(entry)) {
    const current = text.match(/^enabled=PackedStringArray\((.*)\)$/m);
    if (/^\[editor_plugins\]$/m.test(text) && current) text = text.replace(current[0], () => `enabled=PackedStringArray(${[current[1], entry].filter(Boolean).join(', ')})`);
    else text += `\n[editor_plugins]\n\nenabled=PackedStringArray(${entry})\n`;
    fs.writeFileSync(projectFile(), text);
  }
  const ignore = path.join(project, '.gitignore'), list = fs.existsSync(ignore) ? fs.readFileSync(ignore, 'utf8') : '';
  if (!list.includes('.bethel_bridge.json')) fs.writeFileSync(ignore, list + (list && !list.endsWith('\n') ? '\n' : '') + '.bethel_bridge.json\n');
  return 'Ponte instalada. Abra o projeto na Bethel; se ele já estava aberto, use Projeto → Recarregar projeto atual.';
});

const obj = description => ({type: 'object', description});
const bridge = (name, command, description, properties = {}, required = []) => tool(name, description, properties, required, params => editor(command, params));
bridge('editor_status', 'status', 'Diz se o editor está conectado, qual cena está aberta e se o jogo está rodando.');
bridge('editor_new_scene', 'new_scene', 'Cria uma cena e a abre no editor.', {path: str('res://...tscn'), root_type: str('Node2D, Node3D, Control...'), root_name: str('Nome do nó raiz')}, ['path']);
bridge('editor_open_scene', 'open_scene', 'Abre uma cena no editor.', {path: str('res://...tscn')}, ['path']);
bridge('editor_scene_tree', 'tree', 'Lista os nós da cena aberta.');
bridge('editor_add_node', 'add_node', 'Adiciona um nó (ou uma instância de outra cena) à cena aberta.', {parent: str('Caminho do pai; "." é a raiz'), type: str('Classe do nó, ex.: Sprite2D'), scene: str('Ou uma cena res:// para instanciar'), name: str('Nome'), properties: obj('Ex.: {"position": "Vector2(100, 200)"}')}, []);
bridge('editor_set_properties', 'set_properties', 'Altera propriedades de um nó.', {path: str('Caminho do nó; "." é a raiz'), properties: obj('Ex.: {"modulate": "Color(1, 0, 0)"}')}, ['path', 'properties']);
bridge('editor_attach_script', 'attach_script', 'Anexa um script a um nó.', {path: str('Caminho do nó'), script: str('res://...gd')}, ['path', 'script']);
bridge('editor_remove_node', 'remove_node', 'Remove um nó da cena aberta.', {path: str('Caminho do nó')}, ['path']);
bridge('editor_save_scene', 'save', 'Salva a cena aberta.');
bridge('editor_play', 'play', 'Roda o jogo no editor, com janela.', {scene: str('Cena específica, opcional')});
bridge('editor_stop', 'stop', 'Para o jogo que está rodando no editor.');

/* ---------- protocolo MCP (JSON-RPC por linha) ---------- */
const send = message => process.stdout.write(JSON.stringify({jsonrpc: '2.0', ...message}) + '\n');
async function handle({id, method, params}) {
  if (id === undefined) return;   // notificações não pedem resposta
  if (method === 'initialize') return send({id, result: {protocolVersion: params?.protocolVersion || '2025-06-18', capabilities: {tools: {}}, serverInfo: {name: 'bethel', version: VERSION},
    instructions: 'Ferramentas para criar jogos na engine Bethel. Cenas (.tscn) e scripts (.gd, GDScript) são texto. Comece com project_info, confira com check_project e jogue com test_game (devolve fotos).'}});
  if (method === 'ping') return send({id, result: {}});
  if (method === 'tools/list') return send({id, result: {tools: tools.map(({handler, ...t}) => t)}});
  if (method === 'tools/call') {
    const found = tools.find(t => t.name === params?.name);
    if (!found) return send({id, error: {code: -32602, message: `Ferramenta desconhecida: ${params?.name}`}});
    try {
      const args = params.arguments || {};
      const missing = (found.inputSchema.required || []).filter(k => args[k] === undefined);
      if (missing.length) throw new Error(`Faltou informar: ${missing.join(', ')}`);
      const result = await found.handler(args);
      return send({id, result: {content: result?.content && Array.isArray(result.content) ? result.content : [{type: 'text', text: typeof result === 'string' ? result : JSON.stringify(result, null, 2)}]}});
    } catch (error) {
      return send({id, result: {content: [{type: 'text', text: error.message}], isError: true}});
    }
  }
  send({id, error: {code: -32601, message: `Método não suportado: ${method}`}});
}
let queue = Promise.resolve();
readline.createInterface({input: process.stdin}).on('line', line => {
  if (!line.trim()) return;
  let message; try { message = JSON.parse(line); } catch { return send({id: null, error: {code: -32700, message: 'JSON inválido'}}); }
  queue = queue.then(() => handle(message)).catch(e => console.error(e));   // um pedido de cada vez
});
