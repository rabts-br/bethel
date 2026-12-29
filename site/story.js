/* A história do personagem: nasce conforme a página rola, cai na fase e pode ser controlado. */
import * as THREE from 'three';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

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
  const scene = new THREE.Scene();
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
  let current = null;
  const anim = (name, once = false, fade = .18, rate = 1) => {
    const a = acts[name]; if (!a || current === a) return;
    a.reset(); a.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); a.clampWhenFinished = once; a.timeScale = rate; a.play();
    if (current) current.crossFadeTo(a, fade, false);
    current = a;
  };
  anim('idle');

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

  /* a fase: trilha na floresta, com céu fotografado em 360° e objetos do Poly Haven (CC0) */
  const world = new THREE.Group(); scene.add(world);
  const JUMPS = [{x: 8, h: 2.1}, {x: 17, h: 2.7, flip: true}];
  const FOES = [{x: 23, anim: 'punchR'}, {x: 27.5, anim: 'punchL'}, {x: 32, anim: 'kick'}];
  FOES.forEach(f => { f.g = new THREE.Group(); f.g.position.set(f.x, 0, 0); world.add(f.g); f.down = 0; });
  const coinGeo = new THREE.CylinderGeometry(.26, .26, .07, 24).rotateX(Math.PI / 2);
  const coinMat = new THREE.MeshStandardMaterial({color: 0xffcc33, emissive: 0xa87400, metalness: .7, roughness: .25});
  const coins = [[4, .9], [5, .9], [6, .9], [7.2, 2.6], [8, 2.9], [8.8, 2.6], [12, .9], [13, .9], [16, 3.2], [17, 3.6], [18, 3.2], [36, .9], [37, .9], [38, .9]].map(([x, y]) => {
    const m = new THREE.Mesh(coinGeo, coinMat); m.position.set(x, y, 0); world.add(m); return {m, x, y};
  });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 48, 32), new THREE.MeshBasicMaterial({side: THREE.BackSide, transparent: true, opacity: 0, depthWrite: false}));
  sky.rotation.y = 2.2; sky.renderOrder = -1; sky.visible = false; scene.add(sky);
  let lid = null;

  async function forest() {
    const tl = new THREE.TextureLoader(), gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
    const tex = async (f, color) => { const t = await tl.loadAsync('env/' + f); if (color) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
    tex(phone || weak ? 'sky-s.jpg' : 'sky.jpg', true).then(t => {
      sky.material.map = t; sky.material.needsUpdate = true;
      const around = t.clone(); around.mapping = THREE.EquirectangularReflectionMapping; scene.environment = around;
    });

    /* chão de terra e folhas, sumindo ao fundo dentro da floresta */
    const W = LEVEL + 60, D = 28;
    const [diff, nor] = await Promise.all([tex('ground_diff.jpg', true), tex('ground_nor.jpg')]);
    [diff, nor].forEach(t => { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(W / 4, D / 4); });
    const fade = document.createElement('canvas'); fade.width = 4; fade.height = 128;
    const fx = fade.getContext('2d'), g = fx.createLinearGradient(0, 0, 0, 128);
    g.addColorStop(0, '#000'); g.addColorStop(.18, '#fff'); fx.fillStyle = g; fx.fillRect(0, 0, 4, 128);
    const ground = new THREE.Mesh(new THREE.PlaneGeometry(W, D).rotateX(-Math.PI / 2),
      new THREE.MeshStandardMaterial({map: diff, normalMap: nor, alphaMap: new THREE.CanvasTexture(fade), transparent: true, roughness: .95, color: 0xd9d2c4}));
    ground.position.set(LEVEL / 2, 0, 5); ground.receiveShadow = true; world.add(ground);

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

    load('fern_02').then(s0 => { const v = leafy(s0); scatter(v, 46, [.5, 1.25], [-7.5, -1.7]); scatter(v, 8, [.35, .6], [2.6, 4.2]); });
    load('grass_medium_01').then(s0 => { const v = leafy(s0); scatter(v, 70, [.2, .55], [-6, -1.1]); scatter(v, 34, [.15, .35], [1.3, 4.5]); });
    load('rock_moss_set_01').then(s0 => { const v = variants(s0); fit(v[1], 1.05, 8, 0, 1.2); scatter(v, 16, [.5, 1.7], [-7, -2.8]); scatter(v, 7, [.18, .4], [2.4, 4]); });
    load('dead_tree_trunk_02').then(s0 => {
      fit(s0, 1.1, 30, -4.2, .4); fit(s0, .9, 12, -3.6, 2.2);
    });
    load('tree_stump_01').then(s0 => { fit(s0, 1.45, 17, 0, .6); fit(s0, 1.1, 2, -4, 2); });
    load('barrel').then(s0 => FOES.forEach((f, i) => { const c = fit(s0, 1.15, 0, 0, i * 1.7, f.g); c.position.x = 0; }));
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
  let p = 0, shown = 0, manual = false, x = 0, y = 0, vy = 0, face = 0, attack = 0, flipT = 0, combo = 0, got = 0, phase = '';
  const look = {x: 0, y: 0}, keys = new Set();
  const inPlay = () => p >= AT.play;

  const progress = () => { const r = story.getBoundingClientRect(); return clamp(-r.top / (r.height - stick.clientHeight || 1)); };
  if (window.gsap && window.ScrollTrigger) {
    const proxy = {p: progress()}; shown = proxy.p;
    gsap.to(proxy, {p: 1, ease: 'none', scrollTrigger: {trigger: story, start: 'top top', end: 'bottom bottom', scrub: .5}, onUpdate: () => p = proxy.p});
    p = proxy.p;
  } else addEventListener('scroll', () => p = progress(), {passive: true});

  addEventListener('pointermove', e => { look.x = clamp(e.clientX / innerWidth * 2 - 1, -1, 1); look.y = clamp(e.clientY / innerHeight * 2 - 1, -1, 1); }, {passive: true});
  let startScroll = 0;
  const take = () => { if (!manual) { manual = true; startScroll = scrollY; stick.classList.add('manual'); } };
  addEventListener('scroll', () => { if (manual && Math.abs(scrollY - startScroll) > 60) { manual = false; keys.clear(); stick.classList.remove('manual'); } }, {passive: true});
  const press = a => {
    if (!inPlay()) return;
    take();
    if ((a === 'jump' || a === 'flip') && y === 0) { vy = a === 'flip' ? 11.5 : 10; if (a === 'flip') flipT = .001; }
    else if (a === 'attack' && attack <= 0) { attack = .5; strike = FOES[combo++ % 3].anim; hit(1.9); }
  };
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

  function hit(range) {
    for (const f of FOES) if (!f.down && Math.abs(f.x - x - Math.sin(face) * .8) < range && y < 1.5) f.down = .001;
  }

  function resize() {
    const W = stick.clientWidth, H = stick.clientHeight; if (!W || !H) return;
    renderer.setPixelRatio(ratio); renderer.setSize(W, H, false);
    camera.aspect = W / H; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stick); resize();

  const eye = new THREE.Vector3(), cam = new THREE.Vector3(), tgt = new THREE.Vector3();
  let frames = 0, spent = 0, first = true;

  function frame(dt, t) {
    if (dt) { spent += dt; if (++frames === 90) { if (spent / 90 > .028) { ratio = Math.max(.8, ratio * .75); resize(); } frames = 0; spent = 0; } }
    shown = damp(shown, p, 10, dt || .016);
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
    let speed = 0;
    if (s < AT.fall) { x = 0; y = 0; vy = 0; hero.position.set(0, STAGE_Y, 0); }
    else if (s < AT.play) { x = 0; y = 0; hero.position.set(0, STAGE_Y * (1 - fallK * fallK), 0); }
    else {
      const before = x;
      if (manual) {
        const dir = (keys.has('right') ? 1 : 0) - (keys.has('left') ? 1 : 0);
        x = clamp(x + dir * 7 * dt, -3, LEVEL + 3); speed = dir * 7;
        if (y > 0 || vy > 0) { vy -= 26 * dt; y += vy * dt; if (y <= 0) { y = 0; vy = 0; flipT = 0; } }
        /* obstáculos barram quem não pulou */
        for (const [ox, oh] of [[8, 1], [17, 1.5]]) if (y < oh && Math.abs(x - ox) < .9) x = before < ox ? ox - .9 : ox + .9;
      } else {
        x += clamp((goal - x) * (1 - Math.exp(-6 * dt)), -14 * dt, 14 * dt);
        speed = dt ? (x - before) / dt : 0;
        y = 0; vy = 0; flipT = 0;
        for (const j of JUMPS) { const d = (x - j.x) / 2.4; if (Math.abs(d) < 1) { y = j.h * (1 - d * d); if (j.flip) flipT = (d + 1) / 2; } }
        for (const f of FOES) {
          if (!f.down && speed > .3 && x > f.x - 1.7 && x < f.x) { f.down = .001; attack = .5; strike = f.anim; }
          if (x < f.x - 2.5) f.down = 0;
        }
      }
      hero.position.set(x, y, 0);
    }
    attack = Math.max(0, attack - dt);

    /* para onde ele olha */
    const studio = s < AT.fall;
    const want = s < AT.play ? (tall ? 0 : -.25) : speed > .3 ? Math.PI / 2 * .92 : speed < -.3 ? -Math.PI / 2 * .92 : x > LEVEL - 1 ? 0 : face;
    face = damp(face, want, 12, dt || 1);
    hero.rotation.y = face + (s < AT.anim ? look.x * .12 : 0);

    /* cambalhota */
    if (manual && flipT > 0) flipT = Math.min(1, flipT + dt * 1.15);
    body.rotation.x = flipT > 0 && flipT < 1 ? smooth(flipT) * Math.PI * 2 : 0;

    /* animação */
    const air = s >= AT.fall && (s < AT.play || y > .05);
    if (s >= AT.play) {
      if (Math.abs(speed) > 3.5) anim('run', false, .15, clamp(Math.abs(speed) / 7, .8, 1.5));
      else if (Math.abs(speed) > .35) anim('walk');
      else anim(x > LEVEL - .8 ? 'cheer' : 'idle');
    } else anim(air ? 'idle' : s >= AT.anim ? 'cheer' : 'idle', false, .3);
    undo();
    mixer.update(dt);
    tuck = damp(tuck, air ? 1 : 0, 14, dt || 1);
    if (tuck > .01) poseJump(tuck * (flipT > 0 && flipT < 1 ? 1.25 : .8));
    if (attack > 0) {
      const k = Math.sin(Math.PI * clamp(1 - attack / .5));
      strike === 'kick' ? poseKick(k) : posePunch(strike === 'punchL' ? 'L' : 'R', k);
    }
    if (studio) { turn('Head', AY, look.x * .6); turn('Head', AX, look.y * .3); turn('Spine2', AY, look.x * .12); }

    /* inimigos e moedas */
    for (const f of FOES) {
      if (f.down) f.down = Math.min(1, f.down + dt * 1.4);
      const d = f.down;
      f.g.position.set(f.x + d * 3, d * 4 - d * d * 2, -d * 2); f.g.rotation.z = -d * 7; f.g.visible = d < 1;
    }
    let count = 0;
    for (const c of coins) {
      if (s < AT.play) c.got = false;
      else if (!c.got && Math.hypot(c.x - x, c.y - (y + 1.1)) < 1.25) c.got = true;
      c.m.visible = !c.got; c.m.rotation.y = t * 3 + c.x; if (c.got) count++;
    }
    if (count !== got) { got = count; $('#coinN').textContent = `${got}/${coins.length}`; }

    /* cenário e céu */
    world.visible = s > AT.fall - .02;
    stage.visible = s < AT.fall + .06;
    const gone = span(s, AT.fall, AT.fall + .05);
    disc.material.opacity = 1 - gone; disc.scale.setScalar(1 - gone * .6); grid.material.opacity = .45 * (1 - gone);
    const night = span(s, AT.fall, AT.fall + .06);
    stick.style.setProperty('--night-k', night.toFixed(3));
    stick.classList.toggle('dark', night > .5);
    sky.visible = night > 0 && !!sky.material.map; sky.material.opacity = night;
    /* no estúdio a luz é neutra; na floresta vira sol filtrado, com a luz do próprio céu */
    scene.environmentIntensity = night * .9;
    hemi.intensity = 2.1 - night * 1.5;
    key.color.setRGB(1, 1 - night * .08, 1 - night * .22); key.intensity = 2 + night * .9;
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
    camera.position.copy(cam); camera.lookAt(tgt); sky.position.copy(cam);
    renderer.render(scene, camera);
  }

  window.loop(canvas, frame);
  forest().catch(e => console.warn('cenário indisponível', e));
  story.classList.add('ready');
}

start().catch(e => { console.warn('3D indisponível', e); document.documentElement.classList.add('nogl'); });
