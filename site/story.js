/* A história do personagem: nasce conforme a página rola, cai na fase e pode ser controlado. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';
import * as CANNON from 'cannon-es';
import {buildForest, HAZE} from './forest.js?v=14';

const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const story = $('#story'), stick = story.querySelector('.stick'), canvas = $('#hero3d');
const phone = matchMedia('(pointer: coarse)').matches;
const weak = (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 3;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const span = (p, a, b) => clamp((p - a) / (b - a));
const smooth = k => k * k * (3 - 2 * k);
const damp = (from, to, k, dt) => from + (to - from) * (1 - Math.exp(-k * dt));

/* limites de cada fase na rolagem */
const AT = {hero: 0, bones: .08, wire: .19, mesh: .30, tex: .41, anim: .52, fall: .62, play: .72, end: 1};
const NAMES = ['hero', 'bones', 'wire', 'mesh', 'tex', 'anim', 'fall', 'play'];
const STAGE_Y = 14, LEVEL = 40;

async function start() {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: !weak, alpha: true, powerPreference: 'high-performance'});
  let ratio = Math.min(devicePixelRatio || 1, weak ? 1 : phone ? 1.6 : 2);
  renderer.localClippingEnabled = true;
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.12;
  const scene = new THREE.Scene();
  scene.fog = new THREE.Fog(HAZE, 17, 52);
  const camera = new THREE.PerspectiveCamera(34, 1, .1, 200);
  const hemi = new THREE.HemisphereLight(0xffffff, 0x8880b8, 2.1); scene.add(hemi);
  const key = new THREE.DirectionalLight(0xffffff, 2); key.position.set(4, 8, 6); scene.add(key, key.target);
  const shadows = !weak && !phone;
  if (shadows) {
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    key.castShadow = true; key.shadow.mapSize.set(1024, 1024); key.shadow.bias = -.0008;
    Object.assign(key.shadow.camera, {left: -12, right: 12, top: 10, bottom: -6, near: 1, far: 30});
  }
  const rim = new THREE.DirectionalLight(0x9c8cff, 1.8); rim.position.set(-6, 4, -5); scene.add(rim);

  const gltf = await new GLTFLoader().loadAsync('hero.glb');
  const model = gltf.scene;
  /* a personagem vem em centímetros: ajusta para 2,5 de altura, com os pés no chão */
  model.updateMatrixWorld(true);
  const bounds = new THREE.Box3().setFromObject(model, true);
  const SCALE = 2.5 / (bounds.max.y - bounds.min.y);
  model.scale.multiplyScalar(SCALE);

  /* quatro versões da mesma malha, presas ao mesmo esqueleto */
  const meshes = []; model.traverse(o => { if (o.isMesh) meshes.push(o); });
  const layer = {tex: [], clay: [], wire: [], bone: []};
  const planes = {tex: new THREE.Plane(), clay: new THREE.Plane(), wire: new THREE.Plane(), bone: new THREE.Plane()};
  const clayMat = new THREE.MeshStandardMaterial({color: 0xcfcbe6, roughness: .7, clippingPlanes: [planes.clay]});
  const wireMat = new THREE.MeshBasicMaterial({color: 0x6d5cff, wireframe: true, transparent: true, opacity: .55, clippingPlanes: [planes.wire]});
  const boneMat = new THREE.MeshStandardMaterial({color: 0xffc21f, emissive: 0x7a4b00, flatShading: true, roughness: .4, clippingPlanes: [planes.bone]});
  const twin = (m, mat) => {
    const t = m.isSkinnedMesh ? new THREE.SkinnedMesh(m.geometry, mat) : new THREE.Mesh(m.geometry, mat);
    m.parent.add(t); t.position.copy(m.position); t.quaternion.copy(m.quaternion); t.scale.copy(m.scale);
    if (mat === clayMat || mat === wireMat) t.material = mat;
    if (m.isSkinnedMesh) t.bind(m.skeleton, m.bindMatrix);
    t.frustumCulled = false; return t;
  };
  for (const m of meshes) {
    m.frustumCulled = false;
    const own = [m.material].flat().map(x => { const c = x.clone(); c.clippingPlanes = [planes.tex]; return c; });
    m.material = Array.isArray(m.material) ? own : own[0];
    m.castShadow = true;
    layer.tex.push(m); layer.clay.push(twin(m, clayMat)); layer.wire.push(twin(m, wireMat));
  }

  /* ossos desenhados como peças facetadas entre uma junta e a seguinte */
  const bones = {};
  model.traverse(o => { if (o.isBone) bones[o.name.replace(/^Bip01_?/, '').replace(/_/g, '')] = o; });
  const DEFORM = ['Pelvis', 'Spine', 'Spine1', 'Spine2', 'Neck', 'Head'];
  for (const side of ['L', 'R']) for (const part of ['Clavicle', 'UpperArm', 'Forearm', 'Hand', 'Thigh', 'Calf', 'Foot']) DEFORM.push(side + part);
  const deform = new Set(DEFORM.map(n => bones[n]).filter(Boolean));
  const octa = new THREE.OctahedronGeometry(1, 0), up = new THREE.Vector3(0, 1, 0);
  model.updateMatrixWorld(true);
  const unit = 1 / bones.Pelvis.getWorldScale(new THREE.Vector3()).x; // unidades do osso por unidade do mundo
  const addBone = (parent, to, thick) => {
    const len = to.length(); if (len < .02 * unit) return;
    const m = new THREE.Mesh(octa, boneMat);
    m.position.copy(to).multiplyScalar(.5); m.quaternion.setFromUnitVectors(up, to.clone().normalize()); m.scale.set(thick * unit, len / 2, thick * unit);
    parent.add(m); layer.bone.push(m);
  };
  for (const b of deform) {
    b.children.filter(c => deform.has(c)).forEach(c => addBone(b, c.position, .055));
    if (b === bones.Head) addBone(b, b.worldToLocal(b.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, .34, 0))), .13);
    const joint = new THREE.Mesh(octa, boneMat); joint.scale.setScalar(.045 * unit); b.add(joint); layer.bone.push(joint);
  }

  /* personagem: grupo que anda pelo mundo > corpo que gira na cambalhota */
  const hero = new THREE.Group(), body = new THREE.Group();
  body.position.y = 1.25; model.position.y = -1.25 - bounds.min.y * SCALE; body.add(model); hero.add(body); scene.add(hero);

  const mixer = new THREE.AnimationMixer(model), acts = {};
  gltf.animations.forEach(a => acts[a.name] = mixer.clipAction(a));
  const weight = {idle: 1, walk: 0, run: 0, cheer: 0};
  for (const n in acts) { acts[n].play(); acts[n].setEffectiveWeight(weight[n] || 0); }
  /* velocidade (unidades por segundo) decide quanto de parada, caminhada e corrida aparece */
  const locomotion = (speed, cheer, dt) => {
    const v = Math.abs(speed), run = smooth(span(v, 2.6, 5.2)), move = smooth(span(v, .15, 1.3));
    const goal = {idle: (1 - move) * (1 - cheer), walk: move * (1 - run), run: move * run, cheer: cheer * (1 - move)};
    for (const n in weight) if (acts[n]) { weight[n] = damp(weight[n], goal[n], 9, dt || 1); acts[n].setEffectiveWeight(weight[n]); }
    if (acts.walk) acts.walk.timeScale = clamp(v / 2.3, .8, 1.5);
    if (acts.run) acts.run.timeScale = clamp(v / 6.4, .75, 1.4);
  };

  /* movimentos que a biblioteca não traz (pulo, soco, chute, cabeça): girados direto nos ossos,
     em eixos da própria personagem, e desfeitos antes do quadro seguinte */
  const AX = new THREE.Vector3(1, 0, 0), AY = new THREE.Vector3(0, 1, 0), axis = new THREE.Vector3(), pq = new THREE.Quaternion(), dq = new THREE.Quaternion();
  const posed = new Map();
  const turn = (name, around, angle) => {
    const b = bones[name]; if (!b || !angle) return;
    if (!posed.has(b)) posed.set(b, b.quaternion.clone());
    hero.updateWorldMatrix(true, true);
    axis.copy(around).applyQuaternion(hero.quaternion).applyQuaternion(b.parent.getWorldQuaternion(pq).invert()).normalize();
    b.quaternion.premultiply(dq.setFromAxisAngle(axis, angle));
  };
  const undo = () => { posed.forEach((q, b) => b.quaternion.copy(q)); posed.clear(); };
  const poseJump = k => {
    turn('Spine', AX, .25 * k);
    turn('LThigh', AX, -1.25 * k); turn('LCalf', AX, 1.5 * k);
    turn('RThigh', AX, -.55 * k); turn('RCalf', AX, 1.1 * k);
    turn('LUpperArm', AX, -1.1 * k); turn('RUpperArm', AX, -.7 * k);
    turn('LForearm', AX, -.6 * k); turn('RForearm', AX, -.6 * k);
  };
  const posePunch = (arm, k) => {
    const other = arm === 'R' ? 'L' : 'R';
    turn('Spine1', AY, (arm === 'R' ? .5 : -.5) * k); turn('Spine', AX, .15 * k);
    turn(arm + 'UpperArm', AX, -1.75 * k); turn(arm + 'Forearm', AX, -.15 * k);
    turn(other + 'UpperArm', AX, -.5 * k); turn(other + 'Forearm', AX, -1.7 * k);
  };
  const poseKick = k => {
    turn('Spine', AX, -.3 * k);
    turn('RThigh', AX, -1.6 * k); turn('RCalf', AX, .5 * (1 - k) * Math.min(1, k * 4));
    turn('LCalf', AX, .2 * k);
    turn('LUpperArm', AX, -.7 * k); turn('RUpperArm', AX, .5 * k);
  };
  let strike = 'punchR', tuck = 0;

  /* linha de varredura que revela a próxima camada */
  const scan = new THREE.Mesh(new THREE.RingGeometry(1.05, 1.12, 64).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: 0x7c6bff, side: THREE.DoubleSide, transparent: true}));
  scene.add(scan);

  /* pedestal do estúdio */
  const stage = new THREE.Group(); scene.add(stage); stage.position.y = STAGE_Y;
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.6, .24, 48), new THREE.MeshStandardMaterial({color: 0xffffff, roughness: .35, transparent: true}));
  disc.position.y = -.12; stage.add(disc);
  const grid = new THREE.GridHelper(14, 28, 0x8a7dff, 0xcfcbe6); grid.position.y = -.25; grid.material.transparent = true; grid.material.opacity = .45; stage.add(grid);

  /* a fase: floresta em 3D (forest.js), com objetos do Poly Haven (CC0) */
  const world = new THREE.Group(); scene.add(world);
  const low = weak || phone;
  const forestry = buildForest({world, LEVEL, low, shadows});
  scene.add(forestry.sky);
  const JUMPS = [{x: 8, h: 2.3}, {x: 17, h: 2.8, flip: true}];
  const FOES = [{x: 23, anim: 'punchR'}, {x: 27.5, anim: 'punchL'}, {x: 32, anim: 'kick'}];
  const coinGeo = new THREE.CylinderGeometry(.26, .26, .07, 24).rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({color: 0xffcc33, emissive: 0xa87400, metalness: .7, roughness: .25});
  const coins = [[4, .9], [5, .9], [6, .9], [7.2, 2.6], [8, 2.9], [8.8, 2.6], [12, .9], [13, .9], [16, 3.2], [17, 3.6], [18, 3.2], [36, .9], [37, .9], [38, .9]].map(([x, y]) => {
    const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(x, y, 0); world.add(m); return {m, x, y};
  });
  let lid = null;

  /* física de verdade para os barris: peso, atrito, batida e rolagem */
  const phys = new CANNON.World({gravity: new CANNON.Vec3(0, -22, 0), allowSleep: true});
  phys.defaultContactMaterial.friction = .45; phys.defaultContactMaterial.restitution = .22;
  const floor = new CANNON.Body({mass: 0, shape: new CANNON.Plane()}); floor.quaternion.setFromEuler(-Math.PI / 2, 0, 0); phys.addBody(floor);
  const R = .4, H = 1.02;
  const barrels = [];
  for (const f of FOES) for (const [dx, dy, dz] of [[-.43, 0, .05], [.43, 0, -.05], [0, H + .004, 0]]) {
    const body = new CANNON.Body({mass: 8, shape: new CANNON.Cylinder(R, R, H, 14), linearDamping: .05, angularDamping: .18, sleepSpeedLimit: .2});
    const home = new CANNON.Vec3(f.x + dx, H / 2 + dy, dz);
    const mesh = new THREE.Group(); world.add(mesh);
    const b = {body, home, mesh, foe: f}; barrels.push(b); phys.addBody(body);
    b.reset = () => { body.position.copy(home); body.quaternion.set(0, 0, 0, 1); body.velocity.setZero(); body.angularVelocity.setZero(); body.sleep(); mesh.position.copy(home); mesh.quaternion.set(0, 0, 0, 1); b.moved = false; };
    b.reset();
  }
  /* a própria personagem empurra o que encontrar */
  const me = new CANNON.Body({type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(.42)}); phys.addBody(me);
  function hit(range, power) {
    const dir = Math.sin(face) >= 0 ? 1 : -1;
    for (const b of barrels) {
      const d = (b.body.position.x - x) * dir;
      if (d < -.3 || d > range || y > 1.6 || Math.abs(b.body.position.z) > 1.4) continue;
      b.moved = true; b.body.wakeUp();
      const j = power * (1 - clamp(d / range) * .45) * (.85 + Math.random() * .3);
      b.body.applyImpulse(new CANNON.Vec3(dir * j * 7.2, j * (1 + b.body.position.y * .5), -j * (.6 + Math.random() * 1.6)), new CANNON.Vec3((Math.random() - .5) * .2, .28, (Math.random() - .5) * .3));
    }
  }

  /* poeira quando a personagem pousa ou um golpe acerta */
  const puffTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(225,205,170,.9)'); r.addColorStop(1, 'rgba(225,205,170,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const puffs = Array.from({length: 24}, () => { const m = new THREE.Sprite(new THREE.SpriteMaterial({map: puffTex, transparent: true, depthWrite: false, opacity: 0})); m.visible = false; world.add(m); return {m, life: 0, vx: 0}; });
  let puffAt = 0;
  const dust = (px, n = 6) => { for (let i = 0; i < n; i++) { const d = puffs[puffAt++ % puffs.length]; d.life = 1; d.vx = (Math.random() - .5) * 3.2; d.m.position.set(px + (Math.random() - .5) * .5, .15, (Math.random() - .5) * .7); d.m.visible = true; } };

  async function forest() {
    const tl = new THREE.TextureLoader(), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const tex = async (f, color) => { const t = await tl.loadAsync('env/' + f); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    /* a fotografia 360° serve só para a luz e os reflexos, não aparece na tela */
    tex('sky-s.jpg', true).then(t => { t.mapping = THREE.EquirectangularReflectionMapping; scene.environment = t; });

    const W = LEVEL + 70, D = 50;
    const [diff, nor] = await Promise.all([tex('ground_diff.jpg', true), tex('ground_nor.jpg')]);
    [diff, nor].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(W / 4, D / 4); });
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({map: diff, normalMap: nor, roughness: .95, color: 0xd9d2c4}));
    ground.position.set(LEVEL / 2, 0, -15); ground.receiveShadow = true; world.add(ground);

    const load = async n => (await gl.loadAsync(`env/${n}.glb`)).scene;
    const variants = scene0 => { const list = []; scene0.updateMatrixWorld(true); scene0.traverse(o => { if (o.isMesh) list.push(o); }); return list; };
    /* encaixa o objeto: altura pedida, base no chão, centrado em x/z */
    const fit = (source, h, x, z, turnY = 0, parent = world) => {
      const o = source.clone(true); o.position.set(0, 0, 0);
      const wrap = new THREE.Group(); wrap.add(o); wrap.updateMatrixWorld(true);
      let b = new THREE.Box3().setFromObject(wrap, true);
      const c = b.getCenter(new THREE.Vector3()), k = h / (b.max.y - b.min.y);
      o.position.set(-c.x, -b.min.y, -c.z);
      wrap.scale.setScalar(k); wrap.rotation.y = turnY; wrap.position.set(x, 0, z);
      wrap.traverse(m => { if (m.isMesh) { m.castShadow = shadows; m.receiveShadow = true; } });
      parent.add(wrap); return wrap;
    };
    let seed = 7; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
    const many = weak || phone ? .55 : 1;
    const scatter = (list, count, h, z) => { for (let i = 0; i < count * many; i++) {
      const o = fit(list[i % list.length], rnd(...h), rnd(-10, LEVEL + 12), rnd(...z), rnd(0, 6.28));
      o.traverse(m => m.castShadow = false);
    } };
    const leafy = s0 => { s0.traverse(o => { if (o.isMesh) Object.assign(o.material, {transparent: false, alphaTest: .45, side: THREE.DoubleSide}); }); return variants(s0); };

    load('fern_02').then(s0 => { const v = leafy(s0); scatter(v, 60, [.5, 1.3], [-9, -1.7]); scatter(v, 9, [.35, .6], [2.6, 4.2]); });
    load('grass_medium_01').then(s0 => { const v = leafy(s0); scatter(v, 90, [.22, .6], [-8, -1.1]); scatter(v, 34, [.15, .35], [1.3, 4.5]); });
    load('rock_moss_set_01').then(s0 => { const v = variants(s0); fit(v[1], 1.05, 8, 0, 1.2); scatter(v, 16, [.5, 1.7], [-7, -2.8]); scatter(v, 7, [.18, .4], [2.4, 4]); });
    load('dead_tree_trunk_02').then(s0 => { fit(s0, 1.1, 30, -4.2, .4); fit(s0, .9, 12, -3.6, 2.2); });
    load('tree_stump_01').then(s0 => { fit(s0, 1.45, 17, 0, .6); fit(s0, 1.1, 2, -4, 2); });
    load('barrel').then(s0 => barrels.forEach((b, i) => { fit(s0, H, 0, 0, i * 1.7, b.mesh).position.y = -H / 2; }));
    load('treasure_chest').then(s0 => {
      const chest = fit(s0, 1.15, LEVEL + 1.3, -.2, -.9);
      const top = chest.getObjectByName('treasure_chest_lid'); if (!top) return;
      /* dobradiça na borda de trás da caixa, na altura da boca */
      const base = chest.getObjectByName('treasure_chest_bottom'), inner = chest.children[0];
      chest.updateMatrixWorld(true);
      const bb = new THREE.Box3().setFromObject(base, true).applyMatrix4(inner.matrixWorld.clone().invert());
      /* a caixa está girada no mundo: a medida é feita com o giro desligado */
      const turn = chest.rotation.y; chest.rotation.y = 0; chest.updateMatrixWorld(true);
      bb.setFromObject(base, true).applyMatrix4(inner.matrixWorld.clone().invert());
      lid = new THREE.Group(); lid.position.set((bb.min.x + bb.max.x) / 2, bb.max.y, bb.min.z); inner.add(lid); lid.updateMatrixWorld(true); lid.attach(top);
      chest.rotation.y = turn;
    });
  }

  /* estado */
  let vx = 0, idleFor = 0, moves = 0, pending = 0, fallDone = false, p = 0, shown = 0, manual = false, x = 0, y = 0, vy = 0, face = 0, attack = 0, flipT = 0, combo = 0, got = 0, phase = '';
  const look = {x: 0, y: 0}, keys = new Set();
  const inPlay = () => p >= AT.play;

  const progress = () => { const r = story.getBoundingClientRect(); return clamp(-r.top / (r.height - stick.clientHeight || 1)); };
  if (window.gsap && window.ScrollTrigger) {
    const proxy = {p: progress()}; shown = proxy.p;
    gsap.to(proxy, {p: 1, ease: 'none', scrollTrigger: {trigger: story, start: 'top top', end: 'bottom bottom', scrub: true}, onUpdate: () => p = proxy.p});
    p = proxy.p;
  } else addEventListener('scroll', () => p = progress(), {passive: true});

  addEventListener('pointermove', e => { look.x = clamp(e.clientX / innerWidth * 2 - 1, -1, 1); look.y = clamp(e.clientY / innerHeight * 2 - 1, -1, 1); }, {passive: true});
  let startScroll = 0;
  const take = () => { if (!manual) { manual = true; startScroll = scrollY; stick.classList.add('manual'); } };
  addEventListener('scroll', () => { if (manual && Math.abs(scrollY - startScroll) > 60) { manual = false; keys.clear(); stick.classList.remove('manual'); } }, {passive: true});
  const press = a => {
    if (!inPlay()) return;
    take();
    if ((a === 'jump' || a === 'flip') && y === 0) jump(a === 'flip' ? 2.9 : 2.2, a === 'flip');
    else if (a === 'attack' && attack <= 0) swing(['punchR', 'punchL', 'kick'][combo++ % 3]);
  };
  const G = 26;
  const jump = (h, flip) => { vy = Math.sqrt(2 * G * h); if (flip) flipT = .001; dust(x, 4); };
  const swing = kind => { attack = .46; strike = kind; pending = .2; };
  const MAP = {ArrowLeft: 'left', KeyA: 'left', ArrowRight: 'right', KeyD: 'right', ArrowUp: 'jump', KeyW: 'jump', Space: 'jump', KeyK: 'flip', KeyJ: 'attack'};
  addEventListener('keydown', e => {
    const a = MAP[e.code];
    if (!a || !inPlay() || e.target.closest('input,select,a,button')) return;
    const r = story.getBoundingClientRect(); if (r.bottom < innerHeight * .6) return;
    e.preventDefault(); if (e.repeat) return;
    if (a === 'left' || a === 'right') { take(); keys.add(a); } else press(a);
  });
  addEventListener('keyup', e => keys.delete(MAP[e.code]));
  $$('#pad button').forEach(b => {
    const a = b.dataset.a;
    b.addEventListener('pointerdown', e => { e.preventDefault(); if (a === 'left' || a === 'right') { take(); keys.add(a); } else press(a); });
    ['pointerup', 'pointerleave', 'pointercancel'].forEach(n => b.addEventListener(n, () => keys.delete(a)));
    b.addEventListener('click', e => { if (e.detail === 0) press(a); });
  });
  canvas.addEventListener('click', () => press('attack'));

  $$('#rail button').forEach(b => b.onclick = () => {
    const k = b.dataset.k, at = k === 'play' ? .8 : AT[k] + .09;
    scrollTo({top: story.offsetTop + at * (story.offsetHeight - stick.clientHeight), behavior: 'smooth'});
  });

  function resize() {
    const W = stick.clientWidth, H = stick.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stick); resize();

  const eyeNow = new THREE.Vector3(), tgtNow = new THREE.Vector3(), eye = new THREE.Vector3(), cam = new THREE.Vector3(), tgt = new THREE.Vector3();
  let frames = 0, spent = 0, first = true;

  function frame(dt, t) {
    if (dt) { spent += dt; if (++frames === 90) { if (spent / 90 > .028) { ratio = Math.max(.8, ratio * .75); resize(); } frames = 0; spent = 0; } }
    shown = damp(shown, p, 6.5, dt || .016);
    const s = first ? p : shown; first = false;
    const tall = camera.aspect < .9;

    /* fase atual → textos e botões */
    const now = [...NAMES].reverse().find(n => s >= AT[n] - .001);
    if (now !== phase) {
      phase = now; stick.dataset.phase = now;
      $$('#rail button').forEach(b => b.setAttribute('aria-current', b.dataset.k === now));
      if (now !== 'play') { manual = false; stick.classList.remove('manual'); keys.clear(); }
    }

    /* revelação em camadas: acima da linha já é a camada nova */
    const order = {bones: 'bone', wire: 'wire', mesh: 'clay', tex: 'tex'};
    let layerNow = 'clay', next = null, k = 0;
    for (const name of ['bones', 'wire', 'mesh', 'tex']) {
      const w = span(s, AT[name], AT[name] + .075);
      if (w >= 1) layerNow = order[name]; else if (w > 0) { next = order[name]; k = w; break; }
    }
    const fallK = smooth(span(s, AT.fall, AT.play - .015));
    const worldY = (s < AT.fall ? STAGE_Y : hero.position.y) + THREE.MathUtils.lerp(3.1, -.15, k);
    for (const n of ['tex', 'clay', 'wire', 'bone']) {
      let on = n === layerNow || n === next;
      const also = n === 'bone' && (layerNow === 'wire' || next === 'wire');
      const plane = planes[n];
      if (n === next) plane.set(up, -worldY);                  // visível acima da linha
      else if (n === layerNow && next) plane.set(eye.set(0, -1, 0), worldY); // visível abaixo
      else plane.set(up, 1000);
      if (also && !on) { on = true; plane.set(up, 1000); }
      layer[n].forEach(m => m.visible = on);
    }
    boneMat.depthTest = layerNow !== 'wire' || !!next;
    scan.visible = !!next; scan.position.set(hero.position.x, worldY, 0);

    /* posição do personagem */
    const goal = smooth(span(s, AT.play, .985)) * LEVEL;
    let speed = 0, air = false;
    if (s < AT.fall) { x = 0; y = 0; vy = 0; vx = 0; flipT = 0; hero.position.set(0, STAGE_Y, 0); }
    else if (s < AT.play) { x = 0; y = 0; vx = 0; hero.position.set(0, STAGE_Y * (1 - fallK * fallK), 0); air = fallK > .02 && fallK < .98; fallDone = false; }
    else {
      if (!fallDone) { fallDone = true; dust(0, 10); }
      const h = Math.min(dt, .033), before = x;
      if (manual) {
        const dir = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
        vx = damp(vx, dir * 7.5, 10, h);
        x = clamp(x + vx * h, -3, LEVEL + 3);
      } else {
        /* mola com amortecimento: acelera e freia como um corpo, em vez de grudar na rolagem */
        vx = clamp(vx + ((goal - x) * 14 - vx * 7.5) * h, -10, 10);
        x += vx * h;
        for (const j of JUMPS) { const lead = clamp(Math.abs(vx) * .34, 1.5, 3); if (y === 0 && ((vx > .6 && before < j.x - lead && x >= j.x - lead) || (vx < -.6 && before > j.x + lead && x <= j.x + lead))) jump(j.h, j.flip && vx > 0); }
        for (const f of FOES) {
          const lead = clamp(1.1 + vx * .2, 1.3, 3);
          if (vx > .5 && before < f.x - lead && x >= f.x - lead && barrels.some(b => b.foe === f && !b.moved)) swing(f.anim);
          /* ninguém fica parado em cima de um obstáculo */
        }
        for (const j of JUMPS) if (y === 0 && Math.abs(x - j.x) < 1 && Math.abs(vx) < 1.2) jump(1.4, false), vx = goal > j.x ? 4 : -4;
      }
      if (y > 0 || vy > 0) {
        vy -= G * h; y += vy * h;
        if (y <= 0) { y = 0; vy = 0; flipT = 0; dust(x, 7); }
      }
      if (manual) for (const [ox, oh] of [[8, 1], [17, 1.5]]) if (y < oh && Math.abs(x - ox) < .9) { x = before < ox ? ox - .9 : ox + .9; vx = 0; }
      speed = vx; air = y > .05;
      hero.position.set(x, y, 0);

      /* parada no jogo, ela treina sozinha */
      idleFor = Math.abs(vx) < .4 && y === 0 && !manual && x < LEVEL - 1.5 ? idleFor + dt : 0;
      if (idleFor > 1.1 && attack <= 0) {
        const m = moves++ % 5;
        if (m === 3) jump(2.4, true); else swing(['punchR', 'punchL', 'kick', '', 'punchR'][m]);
        idleFor = m < 2 ? .75 : -.1;
      }
    }

    /* no estúdio ela também não para: cada etapa tem o seu movimento */
    let gait = speed, cheer = s >= AT.play && x > LEVEL - .8 ? 1 : 0;
    if (s < AT.fall) {
      gait = {hero: 0, bones: 1.8, wire: 2.2, mesh: 6, tex: 1.6, anim: 0}[now] || 0;
      if (now === 'anim') {
        const c = t % 8;
        cheer = c < 2.2 ? 1 : 0;
        if (c >= 5.4) gait = 6.4;
        const at = k => c >= k && c - (dt || 0) < k;
        if (at(2.5)) swing('punchR'); if (at(3)) swing('punchL'); if (at(3.6)) swing('kick'); if (at(4.4)) flipT = .001;
        if (flipT > 0 && flipT < 1 && y === 0) air = true;
      }
    }
    attack = Math.max(0, attack - dt);
    if (pending > 0 && (pending -= dt) <= 0) { if (s >= AT.play) { hit(strike === 'kick' ? 2.6 : 2.2, strike === 'kick' ? 4.2 : 3); dust(x + 1, 3); } }

    /* para onde ela olha */
    const studio = s < AT.fall;
    const turning = studio ? (tall ? 0 : -.25) + Math.sin(t * .45) * (now === 'hero' ? .15 : .75) + (gait > 3 ? .5 : 0)
      : s < AT.play ? fallK * Math.PI / 2 * .92
      : speed > .5 || attack > 0 ? Math.PI / 2 * .92 : speed < -.5 ? -Math.PI / 2 * .92 : x > LEVEL - 1 ? 0 : face;
    face = damp(face, turning, studio ? 5 : 11, dt || 1);
    hero.rotation.y = face + (studio ? look.x * .12 : 0);

    /* cambalhota */
    if (flipT > 0 && flipT < 1) flipT = Math.min(1, flipT + dt * 1.35);
    else if (flipT >= 1 && y === 0) flipT = 0;
    body.rotation.x = s >= AT.fall && s < AT.play ? smooth(fallK) * Math.PI * 2 : flipT > 0 && flipT < 1 ? smooth(flipT) * Math.PI * 2 : 0;
    if (studio) body.position.y = 1.25 + (flipT > 0 && flipT < 1 ? Math.sin(flipT * Math.PI) * 1.3 : 0); else body.position.y = 1.25;

    /* animação */
    undo();
    locomotion(air ? 0 : gait, cheer, dt);
    mixer.update(dt);
    tuck = damp(tuck, air ? 1 : 0, 12, dt || 1);
    if (tuck > .01) poseJump(tuck * (flipT > 0 && flipT < 1 ? 1.25 : .8));
    if (attack > 0) {
      const k = Math.sin(Math.PI * clamp(1 - attack / .46));
      strike === 'kick' ? poseKick(k) : posePunch(strike === 'punchL' ? 'L' : 'R', k);
    }
    if (studio) { turn('Head', AY, look.x * .6); turn('Head', AX, look.y * .3); turn('Spine2', AY, look.x * .12); }

    /* barris e moedas */
    if (s >= AT.play && dt) {
      me.position.set(x, y + .55, 0); me.velocity.set(clamp(vx, -3.5, 3.5), clamp(vy, -2, 2), 0);
      phys.step(1 / 60, Math.min(dt, .05), 4);
      for (const b of barrels) {
        if (!b.moved && b.body.position.distanceTo(b.home) > .08) b.moved = true;
        b.mesh.position.copy(b.body.position); b.mesh.quaternion.copy(b.body.quaternion);
      }
    }
    for (const f of FOES) if (s < AT.play || (x < f.x - 6 && barrels.some(b => b.foe === f && b.moved))) barrels.forEach(b => b.foe === f && b.reset());
    for (const d of puffs) if (d.life > 0) {
      d.life -= dt * 1.7; d.m.position.x += d.vx * dt; d.m.position.y += dt * .5;
      d.m.scale.setScalar(.3 + (1 - d.life) * 1.1); d.m.material.opacity = Math.max(0, d.life) * .55; d.m.visible = d.life > 0;
    }
    let count = 0;
    for (const c of coins) {
      if (s < AT.play) c.got = false;
      else if (!c.got && Math.hypot(c.x - x, c.y - (y + 1.1)) < 1.25) c.got = true;
      c.m.visible = !c.got; c.m.rotation.y = t * 3 + c.x; c.m.position.y = c.y + Math.sin(t * 3 + c.x) * .1; if (c.got) count++;
    }
    if (count !== got) { got = count; $('#coinN').textContent = `${got}/${coins.length}`; }

    /* cenário e céu */
    /* a floresta só existe depois que a queda começa: sobe do chão junto com o céu */
    const rise = smooth(span(s, AT.fall + .008, AT.fall + .065));
    world.visible = rise > 0; world.position.y = (rise - 1) * 18;
    stage.visible = s < AT.fall + .06;
    const gone = span(s, AT.fall, AT.fall + .05);
    disc.material.opacity = 1 - gone; disc.scale.setScalar(1 - gone * .6); grid.material.opacity = .45 * (1 - gone);
    const night = span(s, AT.fall, AT.fall + .045);
    stick.style.setProperty('--night-k', night.toFixed(3));
    stick.classList.toggle('dark', night > .5);
    forestry.sky.visible = night > 0; forestry.sky.material.uniforms.alpha.value = night;
    if (world.visible) forestry.update(t, x);
    rim.color.setRGB(.61 + night * .39, .55 + night * .3, 1 - night * .45); rim.intensity = 1.8 + night * 1.6; rim.position.set(-6 + night * 2, 4 + night * 2, -5);
    /* no estúdio a luz é neutra; na floresta vira sol filtrado, com a luz do próprio céu */
    scene.environmentIntensity = night * .75;
    hemi.intensity = 2.1 - night * 1.35; hemi.groundColor.setRGB(.25 - night * .08, .25, .48 - night * .38);
    key.color.setRGB(1, 1 - night * .1, 1 - night * .28); key.intensity = 2 + night * 1.5;
    key.position.set(hero.position.x + 4, hero.position.y + 9, 6); key.target.position.copy(hero.position);
    if (lid) lid.rotation.x = damp(lid.rotation.x, s > AT.play && x > LEVEL - 1.2 ? -1.35 : 0, 5, dt || 1);

    /* câmera */
    const fov = tall ? 42 : 34;
    if (camera.fov !== fov) { camera.fov = fov; camera.updateProjectionMatrix(); }
    if (s < AT.fall) {
      const near = smooth(span(s, 0, AT.bones));
      if (tall) { cam.set(0, STAGE_Y + 2.2, 11.5); tgt.set(0, STAGE_Y + 2.3 - near * .5, 0); }
      else { const side = Math.min(2.4, camera.aspect * 1.45); cam.set(-side + look.x * .25, STAGE_Y + 2 - look.y * .15, 9.2 - near * .4); tgt.set(-side, STAGE_Y + 1.25, 0); }
    } else {
      const k2 = smooth(span(s, AT.fall, AT.play)), lead = tall ? 1 : 2.2;
      const side = tall ? 0 : -Math.min(2.4, camera.aspect * 1.45) * (1 - k2);
      cam.set(x + side + lead * k2, hero.position.y * .7 + 3 + k2 * .4, THREE.MathUtils.lerp(9, tall ? 17 : 12.5, k2));
      tgt.set(x + side + lead * k2, hero.position.y * .8 + (tall ? 1.4 : 1.6), 0);
    }
    if (!dt) { eyeNow.copy(cam); tgtNow.copy(tgt); }
    else { const k = 1 - Math.exp(-(s < AT.fall ? 6 : 9) * dt); eyeNow.lerp(cam, k); tgtNow.lerp(tgt, k); }
    camera.position.copy(eyeNow); camera.lookAt(tgtNow); forestry.sky.position.copy(eyeNow);
    renderer.render(scene, camera);
  }

  window.loop(canvas, frame);
  forest().catch(e => console.warn('cenário indisponível', e));
  story.classList.add('ready');
}

start().catch(e => { console.warn('3D indisponível', e); document.documentElement.classList.add('nogl'); });
