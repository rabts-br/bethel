/* Floresta em 3D: troncos, copas, moitas, névoa, raios de sol e pólen. Tudo com profundidade real. */
import * as THREE from 'three';

export const HAZE = new THREE.Color(0xa9bf8c);

export function buildForest({world, LEVEL, low, shadows}) {
  let seed = 11; const rnd = (a = 0, b = 1) => a + (b - a) * ((seed = seed * 16807 % 2147483647) / 2147483647);
  const tl = new THREE.TextureLoader(), time = {value: 0};
  const tex = (f, color, rx = 1, ry = 1) => {
    const t = tl.load('env/' + f); if (color) t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(rx, ry); t.anisotropy = 4; return t;
  };
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(), col = new THREE.Color();
  const place = (mesh, i, x, y, z, sx, sy, sz, rx = 0, ry = 0, rz = 0) =>
    mesh.setMatrixAt(i, m4.compose(v.set(x, y, z), q.setFromEuler(e.set(rx, ry, rz)), s.set(sx, sy, sz)));
  const X0 = -18, X1 = LEVEL + 20;

  /* tronco: cilindro irregular, mais largo na raiz */
  const trunkGeo = new THREE.CylinderGeometry(.6, 1, 1, low ? 8 : 12, 10, true).translate(0, .5, 0);
  const pos = trunkGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), a = Math.atan2(z, x);
    const k = 1 + Math.max(0, .12 - y) * 5 * (.6 + .4 * Math.sin(a * 5)) + Math.sin(a * 3 + y * 17) * .05;
    pos.setXYZ(i, x * k + Math.sin(y * 4.2) * .12, y, z * k);
  }
  trunkGeo.computeVertexNormals();
  const barkMat = new THREE.MeshStandardMaterial({map: tex('bark.jpg', true, 2, 5), normalMap: tex('bark_n.jpg', false, 2, 5), roughness: 1});

  /* fileiras de árvores, das próximas às distantes; a névoa separa os planos */
  const trees = [];
  for (const [z, gap, r] of [[-6.5, 7.5, .34], [-10.5, 5.2, .3], [-15, 4.2, .34], [-21, 3.6, .38], [-29, 3.2, .45]])
    for (let x = X0 + rnd(0, gap); x < X1; x += gap * rnd(.65, 1.35)) trees.push({x, z: z + rnd(-1.6, 1.6), r: r * rnd(.65, 1.45), h: rnd(10, 16), lean: rnd(-.07, .07), turn: rnd(0, 6.28)});
  const trunks = new THREE.InstancedMesh(trunkGeo, barkMat, trees.length);
  const branches = new THREE.InstancedMesh(trunkGeo, barkMat, trees.length * 2);
  trees.forEach((t, i) => {
    place(trunks, i, t.x, -.15, t.z, t.r, t.h, t.r, 0, t.turn, t.lean);
    for (let k = 0; k < 2; k++) place(branches, i * 2 + k, t.x - Math.sin(t.lean) * t.h * .4, t.h * rnd(.34, .62), t.z, t.r * .3, rnd(2, 3.6), t.r * .3, rnd(-.4, .4), rnd(0, 6.28), (k ? 1 : -1) * rnd(.7, 1.15));
  });
  trunks.receiveShadow = branches.receiveShadow = true; trunks.castShadow = shadows;
  world.add(trunks, branches);

  /* folhagem: cartões com cachos de folhas de verdade, balançando ao vento */
  const leafGeo = new THREE.PlaneGeometry(1, 1);
  const n = leafGeo.attributes.normal; for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, .75, .66);
  const leafMat = new THREE.MeshLambertMaterial({map: tex('leaves.webp', true), alphaTest: .42, side: THREE.DoubleSide, emissive: 0x1c2a0a});
  leafMat.onBeforeCompile = sh => {
    sh.uniforms.time = time;
    sh.vertexShader = 'uniform float time;\n' + sh.vertexShader.replace('#include <begin_vertex>',
      '#include <begin_vertex>\nfloat w = instanceMatrix[3].x * .7 + instanceMatrix[3].y;\ntransformed.x += sin(time * 1.4 + w) * .045 * (position.y + .6);\ntransformed.y += sin(time * 1.9 + w * 1.7) * .025;');
    /* a face de trás recebe a mesma luz da frente */
    sh.fragmentShader = sh.fragmentShader.replace('#include <normal_fragment_begin>', '#include <normal_fragment_begin>\nnormal = normalize(vNormal);');
  };
  const spots = [];
  const many = low ? .5 : 1;
  const tone = () => col.setHSL(rnd(.19, .3), rnd(.35, .7), rnd(.42, .78)).clone();
  for (const t of trees) for (let i = 0; i < 11 * many; i++)          // copas
    spots.push([t.x + rnd(-3, 3), rnd(Math.max(5.6, t.h * .5), t.h + 1), t.z + rnd(-1.5, 1.5), rnd(1.7, 3.6)]);
  for (let i = 0; i < 520 * many; i++)                               // sub-bosque
    spots.push([rnd(X0, X1), rnd(.15, 1.3), rnd(-27, -6.5), rnd(.8, 2.3)]);
  for (let i = 0; i < 170 * many; i++)                               // arbustos à meia altura
    spots.push([rnd(X0, X1), rnd(1.4, 4.5), rnd(-32, -13), rnd(1.6, 3.4)]);
  for (let i = 0; i < 260 * many; i++)                               // fundo fechado
    spots.push([rnd(X0 - 6, X1 + 6), rnd(.5, 11), rnd(-38, -31), rnd(3.5, 6.5)]);
  const leaves = new THREE.InstancedMesh(leafGeo, leafMat, spots.length);
  spots.forEach(([x, y, z, k], i) => { place(leaves, i, x, y, z, k, k, k, rnd(-.5, .5), rnd(-.7, .7), rnd(-3.1, 3.1)); leaves.setColorAt(i, tone()); });
  leaves.frustumCulled = false;
  world.add(leaves);

  /* céu em degradê por trás de tudo, da cor da névoa */
  const sky = new THREE.Mesh(new THREE.SphereGeometry(90, 32, 16), new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false, transparent: true,
    uniforms: {alpha: {value: 0}, haze: {value: HAZE}},
    vertexShader: 'varying vec3 p; void main(){ p = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); }',
    fragmentShader: `uniform float alpha; uniform vec3 haze; varying vec3 p;
      void main(){ float h = normalize(p).y;
        vec3 c = mix(haze, vec3(.93, .97, .86), smoothstep(0., .22, h));
        c = mix(c, vec3(.45, .66, .78), smoothstep(.25, .8, h));
        c = mix(c, vec3(.10, .17, .08), smoothstep(0., -.12, h));
        gl_FragColor = vec4(c, alpha);
        #include <colorspace_fragment>
      }`
  }));
  sky.renderOrder = -1;

  /* raios de sol atravessando as copas */
  const beam = document.createElement('canvas'); beam.width = 64; beam.height = 256;
  const bx = beam.getContext('2d');
  let g = bx.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#000'); g.addColorStop(.5, '#fff'); g.addColorStop(1, '#000'); bx.fillStyle = g; bx.fillRect(0, 0, 64, 256);
  bx.globalCompositeOperation = 'multiply';
  g = bx.createLinearGradient(0, 0, 0, 256); g.addColorStop(0, '#000'); g.addColorStop(.35, '#fff'); g.addColorStop(1, '#000'); bx.fillStyle = g; bx.fillRect(0, 0, 64, 256);
  const beamTex = new THREE.CanvasTexture(beam);
  const beams = [];
  for (let x = X0 + 8; x < X1; x += rnd(5, 9)) {
    const m = new THREE.Mesh(new THREE.PlaneGeometry(rnd(1, 2.6), 17), new THREE.MeshBasicMaterial({map: beamTex, color: 0xffefb8, transparent: true, opacity: .1, depthWrite: false, blending: THREE.AdditiveBlending}));
    m.position.set(x, 6, rnd(-12, -5)); m.rotation.z = -.5; world.add(m); beams.push(m);
  }

  /* pólen flutuando na luz */
  const dot = document.createElement('canvas'); dot.width = dot.height = 32;
  const dx = dot.getContext('2d'); g = dx.createRadialGradient(16, 16, 0, 16, 16, 16); g.addColorStop(0, '#fff'); g.addColorStop(1, 'rgba(255,255,255,0)'); dx.fillStyle = g; dx.fillRect(0, 0, 32, 32);
  const count = low ? 90 : 240, pts = new Float32Array(count * 3), base = [];
  for (let i = 0; i < count; i++) base.push([rnd(-9, 11), rnd(.2, 6.5), rnd(-6, 3.5), rnd(0, 6.28)]);
  const pollenGeo = new THREE.BufferGeometry(); pollenGeo.setAttribute('position', new THREE.BufferAttribute(pts, 3));
  const pollen = new THREE.Points(pollenGeo, new THREE.PointsMaterial({map: new THREE.CanvasTexture(dot), color: 0xfff3b0, size: .085, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending}));
  pollen.frustumCulled = false; world.add(pollen);

  return {
    sky,
    update(t, x) {
      time.value = t;
      beams.forEach((b, i) => b.material.opacity = .07 + .05 * Math.sin(t * .6 + i * 2.1));
      base.forEach(([bx0, by, bz, ph], i) => {
        const drift = ((bx0 + t * .25 - x + 10) % 20 + 20) % 20 - 10;
        pts[i * 3] = x + drift; pts[i * 3 + 1] = by + Math.sin(t * .7 + ph) * .35; pts[i * 3 + 2] = bz + Math.cos(t * .5 + ph) * .3;
      });
      pollenGeo.attributes.position.needsUpdate = true;
    }
  };
}
