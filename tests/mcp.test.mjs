// Teste de ponta a ponta do conector: BETHEL_PATH=/caminho/do/editor node tests/mcp.test.mjs
// Com BETHEL_EMBUTIDO=1 testa o conector de dentro do programa (bethel --bethel-mcp).
import {spawn} from 'node:child_process';
import assert from 'node:assert';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import readline from 'node:readline';
import {fileURLToPath} from 'node:url';

const here = path.dirname(fileURLToPath(import.meta.url));
const dir = path.join(fs.mkdtempSync(path.join(os.tmpdir(), 'bethel-mcp-')), 'jogo');
const embedded = !!process.env.BETHEL_EMBUTIDO;
const server = embedded ? spawn(process.env.BETHEL_PATH, ['--bethel-mcp', dir], {stdio: ['pipe', 'pipe', 'inherit']})
  : spawn(process.execPath, [path.join(here, '../site/mcp/bethel-mcp.mjs'), dir], {stdio: ['pipe', 'pipe', 'inherit']});
const waiting = new Map(); let next = 0;
readline.createInterface({input: server.stdout}).on('line', l => { const m = JSON.parse(l); waiting.get(m.id)?.(m); });
const rpc = (method, params) => new Promise(ok => { const id = ++next; waiting.set(id, ok); server.stdin.write(JSON.stringify({jsonrpc: '2.0', id, method, params}) + '\n'); });
const call = async (name, args = {}, expectError = false) => {
  const {result} = await rpc('tools/call', {name, arguments: args});
  const text = result.content[0].text;
  assert.strictEqual(!!result.isError, expectError, `${name}: ${text}`);
  console.log('ok', name, text.replace(/\s+/g, ' ').slice(0, 140));
  try { return JSON.parse(text); } catch { return text; }
};

let editor;
try {
  assert.ok((await rpc('initialize', {protocolVersion: '2025-06-18'})).result.serverInfo);
  console.log('ferramentas:', (await rpc('tools/list')).result.tools.length);
  await call('create_project', {name: 'Teste "um"'});
  await call('write_file', {path: '../fora.txt', content: 'x'}, true);
  await call('write_file', {path: 'res://main.gd', content: 'extends Node2D\n\nfunc _ready():\n\tprint("ola do jogo")\n'});
  await call('write_file', {path: 'res://main.tscn', content: '[gd_scene load_steps=2 format=3]\n\n[ext_resource type="Script" path="res://main.gd" id="1"]\n\n[node name="Main" type="Node2D"]\nscript = ExtResource("1")\n'});
  await call('set_main_scene', {path: 'res://main.tscn'});
  if (!embedded) assert.ok((await call('check_scripts')).ok);
  const ran = await call('run_project', {seconds: 2});
  assert.ok(ran.ok && ran.output.includes('ola do jogo'), ran.output);
  await call('write_file', {path: 'res://ruim.gd', content: 'extends Node\nfunc x(:\n'});
  assert.strictEqual((await call(embedded ? 'check_project' : 'check_scripts')).ok, false);
  fs.rmSync(path.join(dir, 'ruim.gd'));
  assert.ok((await call('check_project')).ok);
  const played = (await rpc('tools/call', {name: 'test_game', arguments: {steps: [{wait: 5}, {shot: 'tela'}, {expect: {node: '.', property: 'name', equals: 'Main'}}]}})).result;
  assert.ok(!played.isError && JSON.parse(played.content[0].text).ok, played.content[0].text);
  console.log('ok test_game, imagens:', played.content.filter(c => c.type === 'image').length);
  await call('editor_status', {}, true);
  await call('install_editor_bridge');

  editor = spawn(process.env.BETHEL_PATH, ['--headless', '--editor', '--path', dir], {stdio: 'ignore'});
  for (let i = 0; i < 120 && !fs.existsSync(path.join(dir, '.bethel_bridge.json')); i++) await new Promise(r => setTimeout(r, 500));
  await new Promise(r => setTimeout(r, 4000));
  await call('editor_status');
  await call('editor_new_scene', {path: 'res://fases/um.tscn', root_type: 'Node2D'});
  await new Promise(r => setTimeout(r, 1500));
  await call('editor_add_node', {type: 'Sprite2D', name: 'Heroi', properties: {position: 'Vector2(120, 80)', modulate: 'Color(1, 0, 0, 1)'}});
  await call('editor_add_node', {type: 'NaoExiste'}, true);
  await call('editor_add_node', {type: 'Node', properties: {nada: 1}}, true);
  await call('editor_set_properties', {path: 'Heroi', properties: {scale: 'Vector2(2, 2)'}});
  await call('editor_attach_script', {path: '.', script: 'res://main.gd'});
  await call('editor_scene_tree');
  await call('editor_save_scene');
  const saved = fs.readFileSync(path.join(dir, 'fases/um.tscn'), 'utf8');
  assert.match(saved, /position = Vector2\(120, 80\)/); assert.match(saved, /scale = Vector2\(2, 2\)/);
  const info = JSON.parse(fs.readFileSync(path.join(dir, '.bethel_bridge.json')));
  const net = await import('node:net');
  const refused = await new Promise(ok => { const s = net.connect(info.port, '127.0.0.1', () => s.write('{"token":"errado","command":"status"}\n')); s.on('data', d => { ok(String(d)); s.end(); }); });
  assert.match(refused, /senha/);
  if (embedded) {
    editor.kill('SIGKILL');
    fs.writeFileSync(path.join(dir, 'acentos.txt'), '');
    const grande = 'ação é única — '.repeat(30000);
    await call('write_file', {path: 'res://acentos.txt', content: grande});
    assert.strictEqual(fs.readFileSync(path.join(dir, 'acentos.txt'), 'utf8'), grande);
  }
  console.log('TUDO CERTO');
} finally {
  editor?.kill('SIGKILL'); server.kill();
}
