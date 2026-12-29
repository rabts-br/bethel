/* Física em tela cheia: barris, caixas, pedras e bolas caem de fora da tela e podem ser agarrados. */
import * as THREE from 'three';
import * as CANNON from 'cannon-es';
import {GLTFLoader} from 'three/addons/loaders/GLTFLoader.js';
import {MeshoptDecoder} from 'three/addons/libs/meshopt_decoder.module.js';

const section = document.querySelector('#fisica'), canvas = document.querySelector('#phys');
const phone = matchMedia('(pointer: coarse)').matches;
const low = phone || (navigator.deviceMemory || 8) <= 3 || (navigator.hardwareConcurrency || 8) <= 3;

async function start() {
  const renderer = new THREE.WebGLRenderer({canvas, antialias: !low, alpha: true});
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, low ? 1.3 : 1.75));
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = !low; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(30, 1, .1, 100);
  scene.add(new THREE.HemisphereLight(0xffffff, 0x9a96c0, 1.7));
  const sun = new THREE.DirectionalLight(0xfff2dc, 2.6); sun.position.set(-4, 12, 9); sun.castShadow = !low;
  sun.shadow.mapSize.set(1024, 1024); sun.shadow.bias = -.001; scene.add(sun);
  const shade = new THREE.ShadowMaterial({opacity: .16});
  const floorMesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 12).rotateX(-Math.PI / 2), shade); floorMesh.receiveShadow = true; scene.add(floorMesh);
  const wallMesh = new THREE.Mesh(new THREE.PlaneGeometry(60, 40), shade); wallMesh.position.set(0, 20, -2.4); wallMesh.receiveShadow = true; scene.add(wallMesh);

  const world = new CANNON.World({gravity: new CANNON.Vec3(0, -18, 0), allowSleep: true});
  world.defaultContactMaterial.friction = .4; world.defaultContactMaterial.restitution = .3;
  const plane = (ax, ay, az) => { const b = new CANNON.Body({mass: 0, shape: new CANNON.Plane()}); b.quaternion.setFromEuler(ax, ay, az); world.addBody(b); return b; };
  plane(-Math.PI / 2, 0, 0);
  const left = plane(0, Math.PI / 2, 0), right = plane(0, -Math.PI / 2, 0), back = plane(0, 0, 0), front = plane(0, Math.PI, 0);
  back.position.z = -1.9; front.position.z = 1.9;
  const roof = new CANNON.Body({mass: 0, shape: new CANNON.Plane()}); roof.quaternion.setFromEuler(Math.PI / 2, 0, 0);

  let VW = 10, VH = 10;
  function resize() {
    const W = canvas.clientWidth, H = canvas.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix();
    /* o chão fica na base da tela e as paredes nas laterais */
    VH = W < 700 ? 15 : 11; VW = VH * camera.aspect;
    const dist = VH / 2 / Math.tan(camera.fov * Math.PI / 360);
    /* o chão fica um pouco acima da base, para nada se esconder atrás dos botões */
    const mid = VH / 2 - Math.max(.9, VH * 96 / H);
    camera.position.set(0, mid, dist); camera.lookAt(0, mid, 0);
    left.position.x = -VW / 2; right.position.x = VW / 2; roof.position.y = VH + 1;
    Object.assign(sun.shadow.camera, {left: -VW / 2 - 2, right: VW / 2 + 2, top: VH, bottom: -VH, near: 1, far: 40}); sun.shadow.camera.updateProjectionMatrix();
    world.bodies.forEach(b => b.wakeUp());
  }
  new ResizeObserver(resize).observe(canvas); resize();

  /* modelos */
  const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
  const load = n => gl.loadAsync(`env/${n}.glb`).then(g => g.scene);
  const [barrelSrc, crateSrc, rocksSrc] = await Promise.all([load('barrel'), load('crate'), load('rock_moss_set_01')]);
  new THREE.TextureLoader().load('env/sky-s.jpg', t => { t.mapping = THREE.EquirectangularReflectionMapping; t.colorSpace = THREE.SRGBColorSpace; scene.environment = t; scene.environmentIntensity = .55; });
  const rocks = []; rocksSrc.updateMatrixWorld(true); rocksSrc.traverse(o => { if (o.isMesh) rocks.push(o); });
  /* centraliza o modelo e devolve o tamanho já na escala pedida */
  const centred = (src, size) => {
    const o = src.clone(true); o.position.set(0, 0, 0);
    const box = new THREE.Box3().setFromObject(o, true), c = box.getCenter(new THREE.Vector3()), d = box.getSize(new THREE.Vector3());
    const k = size / Math.max(d.x, d.y, d.z);
    o.position.sub(c);
    const inner = new THREE.Group(); inner.add(o); inner.scale.setScalar(k);
    const wrap = new THREE.Group(); wrap.add(inner);
    wrap.traverse(m => { if (m.isMesh) { m.castShadow = true; m.receiveShadow = true; } });
    return {wrap, d: d.multiplyScalar(k)};
  };
  const ball = color => {
    const r = .42 + Math.random() * .22;
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 32, 20), new THREE.MeshPhysicalMaterial({color, roughness: .28, clearcoat: .7}));
    m.castShadow = true; const wrap = new THREE.Group(); wrap.add(m);
    return {wrap, shape: new CANNON.Sphere(r), mass: 1.5, material: {restitution: .75}};
  };
  const KINDS = [
    () => { const {wrap, d} = centred(barrelSrc, 1.45); return {wrap, shape: new CANNON.Cylinder(d.x / 2, d.x / 2, d.y, 14), mass: 6}; },
    () => { const {wrap, d} = centred(crateSrc, 1.35); return {wrap, shape: new CANNON.Box(new CANNON.Vec3(d.x / 2, d.y / 2, d.z / 2)), mass: 4}; },
    () => { const {wrap, d} = centred(rocks[Math.random() * rocks.length | 0], 1.05 + Math.random() * .4); return {wrap, shape: new CANNON.Sphere((d.x + d.y + d.z) / 6.4), mass: 9}; },
    () => ball([0x8b7bff, 0xff6b81, 0xffd23f, 0x39c98a][Math.random() * 4 | 0])
  ];
  const bouncy = new CANNON.Material({restitution: .72, friction: .3});

  const things = [], MAX = low ? 22 : 40;
  const spawn = (x, y, kind = Math.random() * KINDS.length | 0) => {
    if (things.length >= MAX) { const old = things.shift(); world.removeBody(old.body); scene.remove(old.wrap); }
    const k = KINDS[kind]();
    const body = new CANNON.Body({mass: k.mass, shape: k.shape, linearDamping: .03, angularDamping: .12});
    if (k.material) body.material = bouncy;
    body.position.set(x, y, (Math.random() - .5) * 1.6);
    body.quaternion.setFromEuler(Math.random() * 6, Math.random() * 6, Math.random() * 6);
    body.angularVelocity.set((Math.random() - .5) * 4, (Math.random() - .5) * 4, (Math.random() - .5) * 4);
    body.velocity.set((Math.random() - .5) * 3, -2, 0);
    world.addBody(body); scene.add(k.wrap);
    things.push({body, wrap: k.wrap});
  };

  /* chuva de objetos quando a seção toma a tela */
  let queue = 0, wait = 0, rained = false;
  const rain = n => { queue = Math.min(MAX, queue + n); };

  /* ponteiro: agarrar, arremessar, criar */
  const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), point = new THREE.Vector3(), flat = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
  let held = null, down = null, hover = false;
  const aim = e => {
    const r = canvas.getBoundingClientRect();
    ndc.set((e.clientX - r.left) / r.width * 2 - 1, -(e.clientY - r.top) / r.height * 2 + 1); ray.setFromCamera(ndc, camera);
  };
  const pick = () => { const h = ray.intersectObjects(things.map(t => t.wrap), true)[0]; if (!h) return null; return things.find(t => { let o = h.object; while (o && o !== t.wrap) o = o.parent; return o; }); };
  canvas.addEventListener('pointerdown', e => {
    aim(e); down = {x: e.clientX, y: e.clientY};
    held = pick(); if (held) { flat.constant = -held.body.position.z; canvas.setPointerCapture(e.pointerId); canvas.style.cursor = 'grabbing'; }
  });
  canvas.addEventListener('pointermove', e => { aim(e); hover = e.pointerType === 'mouse'; });
  canvas.addEventListener('pointerleave', () => hover = false);
  canvas.addEventListener('pointerup', e => {
    if (!held && down && Math.hypot(e.clientX - down.x, e.clientY - down.y) < 8) { aim(e); flat.constant = 0; if (ray.ray.intersectPlane(flat, point)) spawn(point.x, Math.max(.8, point.y)); }
    held = null; down = null; canvas.style.cursor = '';
  });
  canvas.addEventListener('pointercancel', () => { held = null; down = null; });
  /* no toque, a página só deixa de rolar quando o dedo pega um objeto */
  canvas.addEventListener('touchstart', e => { aim(e.touches[0]); if (pick()) e.preventDefault(); }, {passive: false});

  /* o mouse empurra o que encosta, mesmo sem clicar */
  const pusher = new CANNON.Body({type: CANNON.Body.KINEMATIC, shape: new CANNON.Sphere(.35)}); pusher.position.set(0, -20, 0); world.addBody(pusher);

  const press = (id, on) => document.querySelector(id).setAttribute('aria-pressed', on);
  const gravity = on => {
    world.gravity.set(0, on ? -18 : 0, 0); press('#gDown', on); press('#gZero', !on);
    if (on) world.removeBody(roof); else world.addBody(roof);
    things.forEach(t => { t.body.wakeUp(); if (!on) t.body.velocity.set((Math.random() - .5) * 2, Math.random() * 2.5, 0); });
  };
  document.querySelector('#gDown').onclick = () => gravity(true);
  document.querySelector('#gZero').onclick = () => gravity(false);
  document.querySelector('#boom').onclick = () => things.forEach(t => {
    const p = t.body.position, dx = p.x, dy = p.y + 1.5, d = Math.hypot(dx, dy) || 1, f = 16 / (1 + d * .12);
    t.body.wakeUp(); t.body.velocity.set(dx / d * f, dy / d * f, (Math.random() - .5) * 4);
    t.body.angularVelocity.set(Math.random() * 8 - 4, Math.random() * 8 - 4, Math.random() * 8 - 4);
  });

  window.loop(canvas, dt => {
    const r = section.getBoundingClientRect();
    if (!rained && r.top < innerHeight * .45) { rained = true; rain(low ? 16 : 28); }
    if (r.top > innerHeight) { rained = false; }
    if (queue > 0 && (wait -= dt) <= 0) { queue--; wait = .11; spawn((Math.random() - .5) * (VW - 2), VH + 1 + Math.random() * 1.5); }
    if (hover && !held) {
      flat.constant = 0;
      if (ray.ray.intersectPlane(flat, point)) {
        const v = pusher.position;
        const far = Math.hypot(point.x - v.x, point.y - v.y) > 3;
        pusher.velocity.set(far ? 0 : (point.x - v.x) / dt * .5, far ? 0 : (point.y - v.y) / dt * .5, 0);
        pusher.position.set(point.x, point.y, 0);
      }
    } else { pusher.position.set(0, -20, 0); pusher.velocity.setZero(); }
    if (held && ray.ray.intersectPlane(flat, point)) {
      const b = held.body; b.wakeUp();
      b.velocity.set((point.x - b.position.x) * 14, (point.y - b.position.y) * 14, 0); b.angularVelocity.scale(.9, b.angularVelocity);
    }
    world.step(1 / 60, dt, 4);
    for (const t of things) { t.wrap.position.copy(t.body.position); t.wrap.quaternion.copy(t.body.quaternion); if (t.body.position.y < -4) t.body.position.set(0, VH, 0); }
    renderer.render(scene, camera);
  });
}

/* só carrega quando a seção está chegando */
new IntersectionObserver((e, o) => { if (e[0].isIntersecting) { o.disconnect(); start().catch(err => console.warn('física indisponível', err)); } }, {rootMargin: '120% 0px'}).observe(section);
