/* idiomas, física, shaders, telas. O 3D está em scene.js. */
const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;

/* ---------- idiomas (português está no HTML) ---------- */
const EN = {nav1:'Render',nav2:'Physics',nav3:'Shaders',nav4:'Platforms',early:'Early access',dev:'In development',
lead:'Bethel is the game engine by Rabts. 2D and 3D worlds, built by people and AI agents on the same project.',
how:'Drag to orbit · click the ground to drop objects',agentReady:'agent ready. Ask for something.',cNight:'Make it night',cRain:'Make it rain',cDrop:'Drop 25 objects',cNeon:'Swap the crystal',sun:'Time of day',reset:'Clear',demo:'Illustrative in-browser demo',
madeT:'Made for those who <em>create</em>.',madeS:'What we are building for the first version.',f1t:'Real 2D and 3D',f1:'Scenes, animation, lighting and physics in one editor, from pixel art to three-dimensional worlds.',f2t:'Agents in the project',f2:'AI assistants create scenes, write scripts, run the game and read the errors.',f3t:'Light editor',f3:'Opens fast, shows results right away and lets you test on the spot.',f4t:'One project, many screens',f4:'Publish to desktop, mobile and browser from the same place.',
pipeT:'From mesh to game.',s0:'Mesh',s1:'Volumes',s2:'Materials',s3:'Light and shadow',s4:'Effects',s5:'▶ Play',
physT:'Physics that <em>answers</em>.',physS:'Grab, drag and throw. Tap empty space to create more.',gDown:'Gravity',gZero:'Zero-g',boom:'Explode',
shT:'Live shaders.',shS:'Move the pointer over the image, switch the effect and tune the intensity.',fx0:'Energy',fx1:'Water',fx2:'Hologram',fx3:'Lava',power:'Intensity',
plT:'One game, every <em>screen</em>.',plS:'Planned platforms. Pick one.',endT:'Press start.',endS:'Write to Rabts and join the list to try Bethel before launch.',endB:'▶ Request early access',by:'a product by',hop:'Also meet Hop',
cmdNight:'> setting the sun… done',cmdRain:'> adding rain… done',cmdDry:'> clearing the sky… done',cmdDay:'> bringing the day back… done',cmdDrop:'> spawning 25 rigid bodies… done',cmdNeon:'> new crystal material… done',
nav3:'Download',early:'Download',dl:'Download Bethel',gPlay:'▶ Play now',pts:'points',lives:'shields',best:'best',exit:'Exit',help:'Mouse, finger or arrows to steer · click or space for boost',over:'Game over',again:'Play again',close:'Close',madeS:'A complete editor, from the first prototype to the published game.',plS:'Tap the screen or press space to jump. Tap twice to double jump.',coins:'Coins',rec:'best',endS:'Download the editor, open a project and start creating.',endB:'Download Bethel',lic:'Licenses and credits',t1:'GDScript',t2:'2D and 3D physics',t3:'Animation',t4:'Particles',t5:'Shaders',t6:'Multiplayer',t7:'Virtual reality (OpenXR)',t8:'Imports glTF, FBX and Blender',
nav1:'Creation',hint:'Scroll to bring the character to life ↓',c1t:'Skeleton',c1:'Every bone in place. It is what will move the character.',c2t:'Wireframe',c2:'The mesh wraps the skeleton and follows every joint.',c3t:'Volume',c3:'Import glTF, FBX or Blender models straight into the project.',c4t:'Texture',c4:'Materials and colour, with instant results.',c5t:'Animation',c5:'It comes alive. Move the mouse and see where it looks.',c6t:'Into the game.',coins:'Coins',keys:'Scroll to watch, or play: ← → move · space jump · K flip · J fight',bAtk:'Fight',bFlip:'Flip',bJump:'Jump',plS2:'Make the game once and take it to computer, phone, browser, virtual reality and console.',conT:'Consoles',conS:'Publishing on consoles requires developer registration with the maker and a porting company. It is not part of the download.',tm:'Trademarks and logos belong to their owners. Character: Microsoft Rocketbox (MIT). Scenery: Poly Haven (CC0).'};
const ES = {nav1:'Render',nav2:'Física',nav3:'Shaders',nav4:'Plataformas',early:'Acceso anticipado',dev:'En desarrollo',
lead:'Bethel es el motor de juegos de Rabts. Mundos en 2D y 3D, construidos por personas y agentes de IA en el mismo proyecto.',
how:'Arrastra para girar · haz clic en el suelo para soltar objetos',agentReady:'agente listo. Pide algo.',cNight:'Haz que anochezca',cRain:'Haz que llueva',cDrop:'Suelta 25 objetos',cNeon:'Cambia el cristal',sun:'Hora del día',reset:'Limpiar',demo:'Demostración ilustrativa en el navegador',
madeT:'Hecha para quien <em>crea</em>.',madeS:'Lo que estamos construyendo para la primera versión.',f1t:'2D y 3D de verdad',f1:'Escenas, animación, luz y física en el mismo editor, del pixel art al mundo tridimensional.',f2t:'Agentes en el proyecto',f2:'Asistentes de IA crean escenas, escriben scripts, ejecutan el juego y leen los errores.',f3t:'Editor ligero',f3:'Abre rápido, muestra el resultado al instante y te deja probar allí mismo.',f4t:'Un proyecto, muchas pantallas',f4:'Publica para computadora, móvil y navegador desde el mismo lugar.',
pipeT:'De la malla al juego.',s0:'Malla',s1:'Volúmenes',s2:'Materiales',s3:'Luz y sombra',s4:'Efectos',s5:'▶ Play',
physT:'Física que <em>responde</em>.',physS:'Agarra, arrastra y lanza. Toca el vacío para crear más.',gDown:'Gravedad',gZero:'Sin peso',boom:'Explotar',
shT:'Shaders en vivo.',shS:'Mueve el puntero sobre la imagen, cambia el efecto y ajusta la intensidad.',fx0:'Energía',fx1:'Agua',fx2:'Holograma',fx3:'Lava',power:'Intensidad',
plT:'Un juego, todas las <em>pantallas</em>.',plS:'Plataformas previstas. Elige una.',endT:'Press start.',endS:'Escribe a Rabts y únete a la lista para probar Bethel antes del lanzamiento.',endB:'▶ Pedir acceso anticipado',by:'un producto de',hop:'Conoce también Hop',
cmdNight:'> ajustando el sol… listo',cmdRain:'> añadiendo lluvia… listo',cmdDry:'> despejando el cielo… listo',cmdDay:'> devolviendo el día… listo',cmdDrop:'> creando 25 cuerpos rígidos… listo',cmdNeon:'> nuevo material del cristal… listo',
nav3:'Descargar',early:'Descargar',dl:'Descargar Bethel',gPlay:'▶ Jugar ahora',pts:'puntos',lives:'escudos',best:'récord',exit:'Salir',help:'Ratón, dedo o flechas para pilotar · clic o espacio para turbo',over:'Fin del juego',again:'Jugar de nuevo',close:'Cerrar',madeS:'Un editor completo, del primer prototipo al juego publicado.',plS:'Toca la pantalla o pulsa espacio para saltar. Dos toques, doble salto.',coins:'Monedas',rec:'récord',endS:'Descarga el editor, abre un proyecto y empieza a crear.',endB:'Descargar Bethel',lic:'Licencias y créditos',t1:'GDScript',t2:'Física 2D y 3D',t3:'Animación',t4:'Partículas',t5:'Shaders',t6:'Multijugador',t7:'Realidad virtual (OpenXR)',t8:'Importa glTF, FBX y Blender',
nav1:'Creación',hint:'Desplázate para dar vida al personaje ↓',c1t:'Esqueleto',c1:'Cada hueso en su sitio. Es lo que moverá al personaje.',c2t:'Wireframe',c2:'La malla envuelve el esqueleto y sigue cada articulación.',c3t:'Volumen',c3:'Importa modelos glTF, FBX o Blender directo al proyecto.',c4t:'Textura',c4:'Materiales y color, con el resultado al instante.',c5t:'Animación',c5:'Cobra vida. Mueve el ratón y mira hacia dónde mira.',c6t:'Dentro del juego.',coins:'Monedas',keys:'Desplázate para mirar, o juega: ← → andar · espacio saltar · K voltereta · J luchar',bAtk:'Luchar',bFlip:'Girar',bJump:'Saltar',plS2:'Crea el juego una vez y llévalo a ordenador, móvil, navegador, realidad virtual y consola.',conT:'Consolas',conS:'Publicar en consola exige registro de desarrollador con el fabricante y una empresa de portabilidad. No viene en la descarga.',tm:'Las marcas y logos pertenecen a sus dueños. Personaje: Microsoft Rocketbox (MIT). Escenario: Poly Haven (CC0).'};
const PT = {cmdNight:'> ajustando o sol… pronto',cmdRain:'> adicionando chuva… pronto',cmdDry:'> abrindo o céu… pronto',cmdDay:'> trazendo o dia de volta… pronto',cmdDrop:'> criando 25 corpos rígidos… pronto',cmdNeon:'> novo material no cristal… pronto'};
$$('[data-i18n]').forEach(e => PT[e.dataset.i18n] = e.innerHTML);
const DICT = {pt: PT, en: EN, es: ES};
let stored; try { stored = localStorage.getItem('lang'); } catch (e) {}
let lang = [new URLSearchParams(location.search).get('lang'), stored, (navigator.language || 'en').slice(0, 2)].find(l => DICT[l]) || 'en';
window.t = k => DICT[lang][k];
function setLang(l) {
  lang = l;
  document.documentElement.lang = l === 'pt' ? 'pt-BR' : l;
  $$('[data-i18n]').forEach(e => e.innerHTML = DICT[l][e.dataset.i18n]);
  const subject = encodeURIComponent({pt:'Bethel - acesso antecipado', en:'Bethel - early access', es:'Bethel - acceso anticipado'}[l]);
  $$('[data-mail]').forEach(a => a.href = 'mailto:hello@rabts.com?subject=' + subject);
  window.ScrollTrigger && ScrollTrigger.refresh();
}
$('#lang').value = lang;
$('#lang').onchange = e => { try { localStorage.setItem('lang', e.target.value); } catch (x) {} setLang(e.target.value); };
setLang(lang);

/* roda um laço só enquanto o elemento está visível e a aba ativa */
window.loop = (el, frame) => {
  let on = false, id = 0, last = 0;
  const tick = now => { const dt = Math.min((now - last) / 1000 || .016, .05); last = now; frame(dt, now / 1000); id = requestAnimationFrame(tick); };
  const sync = () => {
    const run = on && !document.hidden;
    if (run && !id) { last = performance.now(); id = requestAnimationFrame(tick); }
    if (!run && id) { cancelAnimationFrame(id); id = 0; }
  };
  new IntersectionObserver(e => { on = e[0].isIntersecting; sync(); }).observe(el);
  document.addEventListener('visibilitychange', sync);
};
const fit = (cv, max = 1.5) => {
  const d = Math.min(devicePixelRatio || 1, max), W = cv.clientWidth, H = cv.clientHeight;
  cv.width = W * d; cv.height = H * d;
  return {W, H, d};
};

/* ---------- física ---------- */
(() => {
  const cv = $('#phys'), cx = cv.getContext('2d'), colors = ['#0b0b0f','#8b7bff','#ff6b81','#ffd23f','#39c98a'];
  let W, H, bodies = [], g = 1400, held = null, p = {x:0, y:0, px:0, py:0};
  const size = () => { const s = fit(cv, 2); W = s.W; H = s.H; cx.setTransform(s.d, 0, 0, s.d, 0, 0); };
  const spawn = (x, y) => {
    if (bodies.length >= 60) bodies.shift();
    bodies.push({x, y, vx: (Math.random() - .5) * 300, vy: 0, r: 16 + Math.random() * (W < 600 ? 14 : 28), a: 0, c: colors[Math.random() * 5 | 0], sq: Math.random() < .5});
  };
  size();
  for (let i = 0, n = W < 600 ? 14 : 30; i < n; i++) spawn(40 + Math.random() * (W - 80), Math.random() * H * .6);
  addEventListener('resize', size);
  const at = e => { const r = cv.getBoundingClientRect(); p.x = e.clientX - r.left; p.y = e.clientY - r.top; };
  cv.onpointerdown = e => {
    at(e); p.px = p.x; p.py = p.y;
    held = [...bodies].reverse().find(b => Math.hypot(b.x - p.x, b.y - p.y) < b.r + 6) || null;
    if (!held) spawn(p.x, p.y);
    cv.setPointerCapture(e.pointerId);
  };
  cv.onpointermove = at;
  cv.onpointerup = cv.onpointercancel = () => held = null;
  const gBtn = (id, v) => $(id).onclick = () => { g = v; $('#gDown').setAttribute('aria-pressed', v > 0); $('#gZero').setAttribute('aria-pressed', v === 0); };
  gBtn('#gDown', 1400); gBtn('#gZero', 0);
  $('#boom').onclick = () => bodies.forEach(b => { const dx = b.x - W / 2, dy = b.y - H * .9, d = Math.hypot(dx, dy) || 1; b.vx += dx / d * 900; b.vy += dy / d * 900 - 300; });
  loop(cv, dt => {
    for (const b of bodies) {
      if (b === held) { b.vx = (p.x - b.x) / dt * .5; b.vy = (p.y - b.y) / dt * .5; b.x = p.x; b.y = p.y; continue; }
      b.vy += g * dt; b.x += b.vx * dt; b.y += b.vy * dt; b.a += b.vx * dt / b.r;
      if (b.x < b.r) { b.x = b.r; b.vx *= -.7; }
      if (b.x > W - b.r) { b.x = W - b.r; b.vx *= -.7; }
      if (b.y < b.r) { b.y = b.r; b.vy *= -.7; }
      if (b.y > H - b.r) { b.y = H - b.r; b.vy *= -.55; b.vx *= .985; }
    }
    for (let k = 0; k < 2; k++)
      for (let i = 0; i < bodies.length; i++) for (let j = i + 1; j < bodies.length; j++) {
        const a = bodies[i], b = bodies[j], dx = b.x - a.x, dy = b.y - a.y, min = a.r + b.r, q = dx * dx + dy * dy;
        if (q >= min * min || !q) continue;
        const d = Math.sqrt(q), nx = dx / d, ny = dy / d, over = (min - d) / 2;
        a.x -= nx * over; a.y -= ny * over; b.x += nx * over; b.y += ny * over;
        const rv = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
        if (rv < 0) { const j2 = rv * .8; a.vx += nx * j2; a.vy += ny * j2; b.vx -= nx * j2; b.vy -= ny * j2; }
      }
    cx.clearRect(0, 0, W, H);
    for (const b of bodies) {
      cx.save(); cx.translate(b.x, b.y); cx.rotate(b.a); cx.fillStyle = b.c; cx.beginPath();
      if (b.sq && cx.roundRect) cx.roundRect(-b.r * .86, -b.r * .86, b.r * 1.72, b.r * 1.72, b.r * .3); else cx.arc(0, 0, b.r, 0, 7);
      cx.fill(); cx.fillStyle = 'rgba(255,255,255,.75)'; cx.fillRect(b.r * .2, -b.r * .12, b.r * .4, b.r * .24); cx.restore();
    }
  });
})();

/* ---------- telas: corrida com pulo duplo e moedas ---------- */
(() => {
  const cv = $('#mini'), cx = cv.getContext('2d'), device = $('#device'), stage = cv.closest('.light');
  let W = 640, H = 360, u = 36, y = 0, vy = 0, jumps = 0, want = 0, score = 0, best = 0, human = 0;
  let coins = [], blocks = [], pops = [], next = 0, hit = 0, dist = 0, visible = false;
  try { best = +localStorage.getItem('runBest') || 0; } catch (e) {}
  $('#mBest').textContent = best;
  const size = () => {
    const d = Math.min(devicePixelRatio || 1, 2);
    W = cv.clientWidth || 640; H = cv.clientHeight || 360; cv.width = W * d; cv.height = H * d; cx.setTransform(d, 0, 0, d, 0, 0);
    u = Math.max(18, Math.min(W, H) / 10); coins = []; blocks = []; next = 0;
  };
  new ResizeObserver(size).observe(cv); size();
  const setScore = n => {
    score = n; $('#mScore').textContent = n;
    if (human && n > best) { best = n; $('#mBest').textContent = n; try { localStorage.setItem('runBest', n); } catch (e) {} }
  };
  /* o toque fica guardado por um instante, então apertar um pouco antes de cair no chão também vale */
  const press = () => { if (human <= 0) setScore(0); human = 8; want = .15; };
  cv.addEventListener('pointerdown', e => { e.preventDefault(); press(); });
  addEventListener('keydown', e => { if ((e.code === 'Space' || e.code === 'ArrowUp') && visible && !e.target.closest('button,select,input,a')) { e.preventDefault(); press(); } });
  new IntersectionObserver(e => visible = e[0].isIntersecting, {threshold: .5}).observe(cv);
  $$('#devs button').forEach(b => b.onclick = () => { device.className = 'device ' + b.dataset.d; $$('#devs button').forEach(o => o.setAttribute('aria-pressed', o === b)); });
  const spawn = () => {
    const x = W + u * 2, high = Math.random() < .5;
    if (Math.random() < .42) {
      blocks.push({x, h: u * (.8 + Math.random() * .7)});
      for (let i = -1; i <= 1; i++) coins.push({x: x + i * u * 1.1, y: u * (3.4 - Math.abs(i) * .5)});
    } else for (let i = 0; i < 4; i++) coins.push({x: x + i * u * 1.1, y: high ? u * 2.8 : u * .5});
    next = u * (8 + Math.random() * 4);
  };
  loop(cv, (dt, t) => {
    const gy = H * .86, px = W * .22, speed = u * 7.5;
    human = Math.max(0, human - dt); want = Math.max(0, want - dt); hit = Math.max(0, hit - dt);
    dist += speed * dt; next -= speed * dt; if (next <= 0) spawn();
    blocks.forEach(b => b.x -= speed * dt); coins.forEach(c => c.x -= speed * dt);
    /* demonstração: sem jogador, o herói pula sozinho */
    if (human <= 0) {
      const b = blocks.find(b => b.x > px && b.x - px < u * 2.2), c = coins.find(c => c.y > u * 2 && c.x > px && c.x - px < u * 1.4);
      if ((b || c) && y === 0) want = .1;
    }
    if (want > 0 && jumps < 2) { vy = u * (jumps ? 13 : 16); jumps++; want = 0; }
    vy -= u * 44 * dt; y += vy * dt;
    if (y <= 0) { y = 0; vy = 0; jumps = 0; }
    /* moedas: coleta pela distância entre os centros */
    coins = coins.filter(c => {
      if (Math.hypot(c.x - (px + u / 2), c.y - (y + u / 2)) < u * .95) { setScore(score + 1); pops.push({x: c.x, y: c.y, a: 1}); return false; }
      return c.x > -u;
    });
    blocks = blocks.filter(b => b.x > -u * 2);
    for (const b of blocks) if (!hit && px + u * .8 > b.x && px + u * .2 < b.x + u && y < b.h - u * .15) { hit = 1; if (human > 0) setScore(Math.max(0, score - 3)); }

    const sky = cx.createLinearGradient(0, 0, 0, H); sky.addColorStop(0, '#171450'); sky.addColorStop(1, '#ff7f8f');
    cx.fillStyle = sky; cx.fillRect(0, 0, W, H);
    cx.fillStyle = '#ffd23f'; cx.beginPath(); cx.arc(W * .74, H * .28, u * 1.2, 0, 7); cx.fill();
    [['#4b2f86', .62, .2, 12], ['#2c2064', .72, .45, 8], ['#171241', .82, .8, 5]].forEach(([color, at, k, w]) => {
      cx.fillStyle = color; cx.beginPath(); cx.moveTo(0, H);
      for (let x = 0; x <= W + 16; x += 16) { const a = (x + dist * k) / (u * w) * 6.283; cx.lineTo(x, H * at - (Math.sin(a) + Math.sin(a * 2.3) * .4) * u * .7); }
      cx.lineTo(W, H); cx.fill();
    });
    cx.fillStyle = '#0c0a26'; cx.fillRect(0, gy, W, H - gy);
    cx.fillStyle = '#39c98a'; cx.fillRect(0, gy, W, u * .18);
    cx.fillStyle = '#231d55'; for (let x = -(dist % (u * 2)); x < W; x += u * 2) cx.fillRect(x, gy + u * .5, u, u * .18);
    cx.fillStyle = '#ff3d7f'; blocks.forEach(b => cx.fillRect(b.x, gy - b.h, u, b.h));
    coins.forEach(c => {
      cx.fillStyle = '#ffd23f'; cx.beginPath(); cx.ellipse(c.x, gy - c.y, u * (.08 + .22 * Math.abs(Math.cos(t * 4 + c.x / 90))), u * .3, 0, 0, 7); cx.fill();
    });
    pops = pops.filter(p => (p.a -= dt * 2.5) > 0);
    cx.font = `700 ${u * .7}px monospace`; cx.fillStyle = '#fff';
    pops.forEach(p => { cx.globalAlpha = p.a; cx.fillText('+1', p.x - speed * (1 - p.a) * .4, gy - p.y - (1 - p.a) * u * 2); });
    cx.globalAlpha = hit && Math.sin(t * 30) > 0 ? .35 : 1;
    const top = gy - y - u;
    cx.fillStyle = '#8b7bff'; cx.beginPath(); cx.roundRect ? cx.roundRect(px, top, u, u, u * .25) : cx.rect(px, top, u, u); cx.fill();
    cx.fillStyle = '#fff'; cx.fillRect(px + u * .5, top + u * .25, u * .12, u * .25); cx.fillRect(px + u * .72, top + u * .25, u * .12, u * .25);
    cx.globalAlpha = 1;
  });
})();

/* ---------- entradas com GSAP ---------- */
if (window.gsap && !calm) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.from('.intro>*', {y: 30, autoAlpha: 0, duration: .9, stagger: .08, ease: 'expo.out'});
  const rise = (targets, trigger) => gsap.from(targets, {scrollTrigger: {trigger, start: 'top 85%'}, y: 50, autoAlpha: 0, duration: .8, stagger: .08, ease: 'power3.out'});
  $$('.light h2,.end h2').forEach(h => rise(h, h));
  rise('.cards article', '.cards'); rise('.box', '.box'); rise('.stage', '.stage');
}
