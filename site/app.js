/* idiomas, versões e entradas. O 3D está em story.js e physics.js. */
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
Object.assign(EN, {"nav3": "Features", "nav5": "Documentation", "more": "Keep scrolling ↓", "s1t": "Scenes and <em>nodes</em>.", "s1": "Everything is built from small pieces. Group nodes into a scene, save it and reuse it: a character, a menu, a whole level.", "s1a": "Scenes inside scenes, with no limit", "s1b": "Signals connect pieces without tying the code together", "s1c": "Resources for items, enemies and game data", "s2t": "Code, <em>directly</em>.", "s2": "GDScript is short, readable and built into the editor. When you need maximum performance, write extensions in C++.", "s2a": "Debugger, profiler and errors in the same window", "s2b": "Optional typing and autocomplete", "s2c": "Changes applied while the game is running", "g1t": "Dedicated 2D", "g1": "Real pixel coordinates, tile maps, 2D skeletons, lights and shadows, particles.", "g2t": "Full 3D", "g2": "Physically based materials, global illumination, volumetric fog, mesh terrain and skeletal animation.", "g3t": "Virtual and augmented reality", "g3": "OpenXR included, with hand and controller tracking.", "g4t": "Audio", "g4": "Buses, real-time effects and positional sound.", "g5t": "Interface", "g5": "Controls that adapt to any screen, themes and built-in translation.", "g6t": "Multiplayer", "g6": "High-level networking with remote calls and scene synchronisation.", "s3t": "Made for <em>agents</em>.", "s3": "Projects, scenes and scripts are text files, and the engine runs without a window. An AI assistant can write, test and export the game from the command line.", "s3a": "Headless mode for automated tests", "s3b": "Command-line export, ready for build pipelines", "p1": "Editor and games", "p2": "Editor and games", "p3": "Editor and games", "p4": "Games in the browser", "p5": "Phone and tablet", "p6": "Export from a Mac", "p7": "Linux version", "p8": "Virtual reality", "dT": "Learn by <em>doing</em>.", "dS": "From the first project to the published game.", "d1t": "Getting started", "d1": "Install, create a project and run your first scene.", "d2t": "Scenes and nodes", "d2": "The core idea of Bethel, in a few minutes.", "d3t": "Scripts", "d3": "Movement, player input and signals.", "d4t": "Export", "d4": "Build your game for desktop, mobile and web.", "relT": "Latest versions", "qT": "Frequently asked questions", "q1": "Is Bethel free?", "a1": "Yes. Downloading and using it costs nothing, and there is no fee per game sold.", "q2": "Can I sell my game?", "a2": "Yes. The game is yours, commercial use included.", "q3": "Do I need to know how to code?", "a3": "It helps, but you can start without it. GDScript is simple and the documentation starts from zero.", "q4": "Does it run on a modest computer?", "a4": "The editor is light. There is a compatibility renderer for older machines.", "q5": "How do I get updates?", "a5": "Every new version, stable or preview, shows up on the download page."});
Object.assign(ES, {"nav3": "Funciones", "nav5": "Documentación", "more": "Sigue bajando ↓", "s1t": "Escenas y <em>nodos</em>.", "s1": "Todo se arma con piezas pequeñas. Une nodos en una escena, guárdala y reutilízala: un personaje, un menú, un nivel entero.", "s1a": "Escenas dentro de escenas, sin límite", "s1b": "Las señales conectan las piezas sin atar el código", "s1c": "Recursos para objetos, enemigos y datos del juego", "s2t": "Código <em>directo</em>.", "s2": "GDScript es corto, legible y está integrado en el editor. Para el máximo rendimiento, escribe extensiones en C++.", "s2a": "Depurador, perfilador y errores en la misma ventana", "s2b": "Tipado opcional y autocompletado", "s2c": "Cambios aplicados con el juego en marcha", "g1t": "2D dedicado", "g1": "Coordenadas en píxeles reales, mapas de bloques, huesos 2D, luces y sombras, partículas.", "g2t": "3D completo", "g2": "Materiales físicos, iluminación global, niebla volumétrica, terrenos de malla y animación por esqueleto.", "g3t": "Realidad virtual y aumentada", "g3": "OpenXR incluido, con seguimiento de manos y mandos.", "g4t": "Audio", "g4": "Canales, efectos en tiempo real y sonido posicional.", "g5t": "Interfaz", "g5": "Controles que se adaptan a cualquier pantalla, temas y traducción integrada.", "g6t": "Multijugador", "g6": "Red de alto nivel con llamadas remotas y sincronización de escenas.", "s3t": "Hecha para <em>agentes</em>.", "s3": "Proyectos, escenas y scripts son archivos de texto, y el motor funciona sin ventana. Un asistente de IA puede escribir, probar y exportar el juego desde la línea de comandos.", "s3a": "Modo sin interfaz para pruebas automáticas", "s3b": "Exportación por comando, lista para integración continua", "p1": "Editor y juegos", "p2": "Editor y juegos", "p3": "Editor y juegos", "p4": "Juegos en el navegador", "p5": "Móvil y tableta", "p6": "Exporta desde un Mac", "p7": "Versión Linux", "p8": "Realidad virtual", "dT": "Aprende <em>haciendo</em>.", "dS": "Del primer proyecto al juego publicado.", "d1t": "Primeros pasos", "d1": "Instala, crea un proyecto y ejecuta tu primera escena.", "d2t": "Escenas y nodos", "d2": "La idea central de Bethel, en pocos minutos.", "d3t": "Scripts", "d3": "Movimiento, entrada del jugador y señales.", "d4t": "Exportar", "d4": "Genera el juego para ordenador, móvil y web.", "relT": "Últimas versiones", "qT": "Preguntas frecuentes", "q1": "¿Bethel es gratis?", "a1": "Sí. Descargarla y usarla no cuesta nada, y no se cobra por juego vendido.", "q2": "¿Puedo vender mi juego?", "a2": "Sí. El juego es tuyo, incluso para uso comercial.", "q3": "¿Necesito saber programar?", "a3": "Ayuda, pero puedes empezar sin saber. GDScript es sencillo y la documentación parte de cero.", "q4": "¿Funciona en un ordenador modesto?", "a4": "El editor es ligero. Hay un modo de renderizado compatible para equipos antiguos.", "q5": "¿Cómo recibo las actualizaciones?", "a5": "Cada versión nueva, estable o de pruebas, aparece en la página de descarga."});
Object.assign(EN, {"nav6": "Agents", "agT": "Connect your <em>agent</em>.", "agS": "Use the AI assistant you already have. You describe the game and it builds it: creates the scenes, writes the code, runs it, fixes the errors and exports.", "ag1t": "Open the project in the agent", "ag1": "Create a Bethel project and open its folder in your assistant.", "ag2t": "Paste the instruction", "ag2": "It teaches the agent to test and export from the command line.", "ag3t": "Ask for the game", "ag3": "Say what you want to play and follow the result in the editor.", "agP": "This is a Bethel engine project. Scenes (.tscn) and scripts (.gd, GDScript) are text files, and you can create and edit all of them. To test, run: bethel --headless --path . --quit-after 120 and fix any errors. To export: bethel --headless --path . --export-release \"Web\" out/index.html. Now create the following game:", "agC": "Copy instruction", "agOk": "Copied!", "agF": "Works with agents that read and edit files and run commands on your computer. Trademarks belong to their owners."});
Object.assign(ES, {"nav6": "Agentes", "agT": "Conecta tu <em>agente</em>.", "agS": "Usa el asistente de IA que ya tienes. Tú describes el juego y él lo construye: crea las escenas, escribe el código, lo ejecuta, corrige los errores y lo exporta.", "ag1t": "Abre el proyecto en el agente", "ag1": "Crea un proyecto en Bethel y abre su carpeta en tu asistente.", "ag2t": "Pega la instrucción", "ag2": "Le enseña al agente a probar y exportar desde la línea de comandos.", "ag3t": "Pide el juego", "ag3": "Di qué quieres jugar y sigue el resultado en el editor.", "agP": "Este es un proyecto del motor Bethel. Las escenas (.tscn) y los scripts (.gd, GDScript) son archivos de texto, y puedes crear y editar todos. Para probar, ejecuta: bethel --headless --path . --quit-after 120 y corrige los errores que aparezcan. Para exportar: bethel --headless --path . --export-release \"Web\" salida/index.html. Ahora crea el siguiente juego:", "agC": "Copiar instrucción", "agOk": "¡Copiada!", "agF": "Funciona con agentes que leen y editan archivos y ejecutan comandos en tu ordenador. Las marcas pertenecen a sus dueños."});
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

/* ---------- copiar a instrução para o agente ---------- */
$('#agCopy').onclick = async e => {
  const button = e.currentTarget, text = $('#agPrompt').textContent;
  try { await navigator.clipboard.writeText(text); }
  catch (x) { getSelection().selectAllChildren($('#agPrompt')); return; }   // sem permissão: deixa o texto selecionado
  button.textContent = {pt: 'Copiada!', en: EN.agOk, es: ES.agOk}[$('#lang').value];
  setTimeout(() => button.textContent = window.t('agC'), 1800);
};

/* ---------- últimas versões publicadas ---------- */
(() => {
  const box = $('#rel'), list = $('#relL');
  fetch('/download/manifest.json', {cache: 'no-cache'}).then(r => r.ok ? r.json() : {}).then(m => {
    const items = [m.stable, m.preview].filter(Boolean);
    if (!items.length) return;
    list.replaceChildren(...items.map(v => {
      const li = document.createElement('li'), link = document.createElement('a');
      link.href = 'download/';
      link.append(Object.assign(document.createElement('b'), {textContent: 'Bethel ' + v.version}), Object.assign(document.createElement('span'), {textContent: v.date}));
      li.append(link); return li;
    }));
    box.hidden = false;
  }).catch(() => {});
})();

/* ---------- entradas com GSAP ---------- */
if (window.gsap && !calm) {
  gsap.registerPlugin(ScrollTrigger);
  gsap.from('.intro>*', {y: 30, autoAlpha: 0, duration: .9, stagger: .08, ease: 'expo.out'});
  const rise = (targets, trigger) => gsap.from(targets, {scrollTrigger: {trigger, start: 'top 85%'}, y: 50, autoAlpha: 0, duration: .8, stagger: .08, ease: 'power3.out'});
  $$('.light h2,.end h2').forEach(h => rise(h, h));
  $$('.cards').forEach(c => rise(c.children, c)); $$('.feat').forEach(f => rise(f.children, f)); rise('.trio article', '.trio'); rise('.tiles li', '.tiles'); rise('.logos li', '.logos'); rise('.steps li', '.steps'); rise('.faq details', '.faq');
}
