/* VERI DENT — 3D scenes (Three.js)
   1. Hero: a pearly molar that forms itself from droplets
   2. Smile: interactive 3D arches; each treatment plays out on the teeth
   3. Implant: scroll-driven assembly inside an x-ray jaw block
   Teeth are sculpted procedurally with metaballs (MarchingCubes), no model files. */
import * as THREE from 'three';
import { MarchingCubes } from 'three/addons/objects/MarchingCubes.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const fine = matchMedia('(pointer: fine)').matches;
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const easeOut = t => 1 - Math.pow(1 - t, 3);
const easeInOut = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const easeBack = t => { const c = 1.6; return 1 + (c + 1) * Math.pow(t - 1, 3) + c * Math.pow(t - 1, 2); };
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };

/* ------------------------------------------------------------------ */
/* WebGL availability                                                  */
/* ------------------------------------------------------------------ */
function makeRenderer(canvas, alpha = true) {
  try {
    const r = new THREE.WebGLRenderer({ canvas, antialias: true, alpha, powerPreference: 'high-performance' });
    r.setPixelRatio(Math.min(devicePixelRatio, 1.75));
    r.toneMapping = THREE.ACESFilmicToneMapping;
    r.toneMappingExposure = 1.05;
    r.outputColorSpace = THREE.SRGBColorSpace;
    return r;
  } catch (e) {
    document.documentElement.classList.add('no-webgl');
    return null;
  }
}
function envFor(renderer) {
  const pm = new THREE.PMREMGenerator(renderer);
  const tex = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  pm.dispose();
  return tex;
}
function fit(renderer, camera, canvas) {
  const w = canvas.clientWidth, h = canvas.clientHeight;
  if (!w || !h) return;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}

/* ------------------------------------------------------------------ */
/* Tooth sculpting with metaballs                                      */
/* ------------------------------------------------------------------ */
const ISO = 80, SUB = 12, S = 0.29;
const chain = (out, a, b, r0, r1, n) => { for (let i = 0; i < n; i++) { const t = i / (n - 1); out.push([lerp(a[0], b[0], t), lerp(a[1], b[1], t), lerp(a[2], b[2], t), lerp(r0, r1, t)]); } };

const RECIPES = {
  molar(roots = true) {
    const b = [];
    for (const x of [-.25, .25]) for (const z of [-.23, .23]) { b.push([x, .2, z, .29]); b.push([x * 1.08, .46, z * 1.08, .18]); }
    b.push([0, .18, 0, .35], [0, -.08, 0, .31]);
    // occlusal fissures (negative balls carve the groove)
    b.push([0, .63, 0, .1, -1], [.18, .62, 0, .07, -1], [-.18, .62, 0, .07, -1], [0, .62, .18, .07, -1], [0, .62, -.18, .07, -1]);
    if (roots) {
      chain(b, [-.22, -.2, -.1], [-.3, -1.0, -.15], .19, .08, 7);
      chain(b, [.22, -.2, -.1], [.3, -1.0, -.15], .19, .08, 7);
      chain(b, [0, -.2, .17], [0, -.95, .27], .18, .08, 6);
    }
    return b;
  },
  premolar(roots = true) {
    const b = [];
    b.push([.15, .2, 0, .26], [-.15, .2, 0, .26], [0, .2, 0, .28]);
    b.push([0, .47, .15, .17], [0, .45, -.15, .16]);
    b.push([0, -.08, 0, .25], [0, .6, 0, .07, -1]);
    if (roots) { chain(b, [0, -.2, .07], [0, -1.05, .1], .2, .07, 7); chain(b, [0, -.2, -.08], [0, -.9, -.12], .17, .07, 5); }
    return b;
  },
  canine(roots = true) {
    const b = [];
    for (let iy = 0; iy < 5; iy++) {
      const y = -.05 + iy * .15, w = .17 - iy * .035;
      for (const ix of [-1, 0, 1]) b.push([ix * w, y, -.02 * iy, .17 - iy * .015]);
    }
    b.push([0, .72, -.06, .08]);
    if (roots) chain(b, [0, -.2, 0], [0, -1.2, -.05], .19, .07, 8);
    return b;
  },
  incisor(roots = true) {
    const b = [];
    for (let iy = 0; iy < 5; iy++) {
      const y = -.05 + iy * .15, w = .13 + iy * .025;
      for (const ix of [-1, -.5, 0, .5, 1]) b.push([ix * w, y, -.035 * iy, .135 - iy * .012]);
    }
    if (roots) chain(b, [0, -.2, 0], [0, -1.0, .02], .17, .07, 7);
    return b;
  },
};

function fieldFrom(mc, balls) {
  mc.reset();
  for (const [x, y, z, r, sg = 1] of balls) mc.addBall(.5 + x * S, .5 + y * S, .5 + z * S, (r * S) ** 2 * (ISO + SUB) * sg, SUB);
  mc.update();
}
function toothGeometry(balls, res = 60) {
  const mc = new MarchingCubes(res, new THREE.MeshBasicMaterial(), false, false, 180000);
  mc.isolation = ISO;
  fieldFrom(mc, balls);
  const n = mc.count;
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(mc.positionArray.slice(0, n * 3), 3));
  g.setAttribute('normal', new THREE.BufferAttribute(mc.normalArray.slice(0, n * 3), 3));
  g.scale(1 / (2 * S), 1 / (2 * S), 1 / (2 * S));
  g.computeBoundingBox();
  mc.geometry.dispose();
  return g;
}

const enamel = (extra = {}) => new THREE.MeshPhysicalMaterial({
  color: 0xf6f2ea, roughness: .17, metalness: 0,
  clearcoat: 1, clearcoatRoughness: .07,
  sheen: .5, sheenColor: new THREE.Color(0xcfeaf8), sheenRoughness: .45,
  iridescence: .22, iridescenceIOR: 1.3,
  envMapIntensity: 1.15, ...extra,
});
const titanium = () => new THREE.MeshStandardMaterial({ color: 0xc7ced8, metalness: 1, roughness: .26, envMapIntensity: 1.3 });
const gumMat = () => new THREE.MeshPhysicalMaterial({ color: 0xec98a1, roughness: .42, clearcoat: .55, clearcoatRoughness: .25, sheen: .6, sheenColor: new THREE.Color(0xffd0d6), envMapIntensity: .8 });

function lights(scene, rim = 0x1e9bd7) {
  scene.add(new THREE.HemisphereLight(0xffffff, 0x2b1f6b, .55));
  const key = new THREE.DirectionalLight(0xffffff, 2.1); key.position.set(4, 6, 6); scene.add(key);
  const r = new THREE.DirectionalLight(rim, 2.6); r.position.set(-6, 2, -5); scene.add(r);
  const fill = new THREE.DirectionalLight(0x8d80ff, .7); fill.position.set(-5, -3, 4); scene.add(fill);
}

/* Implant parts (shared) */
function implantParts() {
  const ti = titanium();
  const pts = [new THREE.Vector2(0, -1.08)];
  const H = 1.05, N = 13;
  for (let i = 0; i <= N; i++) {
    const y = -H + i * (H / N);
    const tp = clamp((y + H) / .32);
    pts.push(new THREE.Vector2(.14 * lerp(.5, 1, tp), y));
    if (i < N) pts.push(new THREE.Vector2(.205 * lerp(.55, 1, tp), y + H / N * .5));
  }
  pts.push(new THREE.Vector2(.17, 0), new THREE.Vector2(.1, .02), new THREE.Vector2(0, .02));
  const screw = new THREE.Mesh(new THREE.LatheGeometry(pts, 56), ti);

  const ap = [[0, 0], [.16, 0], [.17, .05], [.2, .09], [.2, .15], [.15, .19], [.115, .46], [.09, .5], [0, .5]].map(([x, y]) => new THREE.Vector2(x, y));
  const abut = new THREE.Mesh(new THREE.LatheGeometry(ap, 6 * 8), new THREE.MeshStandardMaterial({ color: 0xd9c9a3, metalness: 1, roughness: .3, envMapIntensity: 1.2 }));
  return { screw, abut };
}

/* ------------------------------------------------------------------ */
/* Shared loop                                                         */
/* ------------------------------------------------------------------ */
const scenes = [];
let last = performance.now();
function loop(now) {
  const dt = Math.min(.1, (now - last) / 1000); last = now;
  for (const s of scenes) if (s.visible) s.frame(now / 1000, dt);
  requestAnimationFrame(loop);
}
function watch(el, s) {
  new IntersectionObserver(([e]) => { s.visible = e.isIntersecting; if (e.isIntersecting && s.onShow) s.onShow(); }, { rootMargin: '120px' }).observe(el);
}

/* ------------------------------------------------------------------ */
/* 1 · HERO                                                            */
/* ------------------------------------------------------------------ */
function hero() {
  const canvas = document.getElementById('hero-gl');
  if (!canvas) return;
  const renderer = makeRenderer(canvas); if (!renderer) return;
  const scene = new THREE.Scene();
  scene.environment = envFor(renderer);
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 50);
  camera.position.set(0, 0, 8.4);
  lights(scene);

  const group = new THREE.Group(); scene.add(group);
  const spin = new THREE.Group(); group.add(spin);

  const mat = enamel();
  const mc = new MarchingCubes(reduce ? 60 : 50, mat, false, false, 160000);
  mc.isolation = ISO;
  mc.scale.setScalar(1 / (2 * S) * 1.22);
  mc.frustumCulled = false;
  spin.add(mc);

  const target = RECIPES.molar();
  const balls = target.map(b => {
    const dir = new THREE.Vector3().randomDirection().multiplyScalar(1.4 + Math.random() * 1.6);
    return { to: b, from: [b[0] + dir.x, b[1] + dir.y, b[2] + dir.z * .5], delay: Math.random() * .55 };
  });
  let formT = reduce ? 10 : -0.35, formed = false;
  const current = target.map(b => b.slice());
  const build = p => {
    balls.forEach((bl, i) => {
      const k = easeOut(clamp((p - bl.delay) / 1.25));
      current[i][0] = lerp(bl.from[0], bl.to[0], k);
      current[i][1] = lerp(bl.from[1], bl.to[1], k);
      current[i][2] = lerp(bl.from[2], bl.to[2], k);
      current[i][3] = bl.to[3] * lerp(.35, 1, k);
    });
    fieldFrom(mc, current);
  };
  build(reduce ? 10 : 0);

  // orbit rings in the logo colours
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.95, .012, 8, 220), new THREE.MeshBasicMaterial({ color: 0x1e9bd7, transparent: true, opacity: .9 }));
  ring.rotation.set(1.2, .25, 0); group.add(ring);
  const ring2 = new THREE.Mesh(new THREE.TorusGeometry(2.25, .006, 8, 220), new THREE.MeshBasicMaterial({ color: 0x8d80ff, transparent: true, opacity: .6 }));
  ring2.rotation.set(1.45, -.35, .2); group.add(ring2);
  const moon = new THREE.Mesh(new THREE.SphereGeometry(.07, 24, 24), new THREE.MeshBasicMaterial({ color: 0x9fe0ff }));
  ring.add(moon);

  // sparkles
  const N = 70, pos = new Float32Array(N * 3), seeds = [];
  for (let i = 0; i < N; i++) { const v = new THREE.Vector3().randomDirection().multiplyScalar(1.6 + Math.random() * 1.8); pos.set([v.x, v.y, v.z], i * 3); seeds.push(Math.random() * 10); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const sparkle = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xbfe6f8, size: .045, transparent: true, opacity: .8, depthWrite: false, blending: THREE.AdditiveBlending }));
  group.add(sparkle);

  // interaction
  let rotY = -.5, velY = 0, dragging = false, px = 0, mxT = 0, myT = 0, mx = 0, my = 0;
  canvas.addEventListener('pointerdown', e => { dragging = true; px = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => {
    if (dragging) { const dx = e.clientX - px; px = e.clientX; velY = dx * .008; rotY += velY; }
  });
  const end = () => { dragging = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);
  if (fine) addEventListener('pointermove', e => { mxT = e.clientX / innerWidth - .5; myT = e.clientY / innerHeight - .5; }, { passive: true });

  const layout = () => {
    fit(renderer, camera, canvas);
    const narrow = innerWidth <= 900;
    group.position.set(narrow ? 0 : .35, narrow ? .1 : -.05, 0);
    group.scale.setScalar(narrow ? .82 : 1);
  };
  new ResizeObserver(layout).observe(canvas); layout();

  const s = {
    visible: true,
    frame(t, dt) {
      if (!formed && document.body.classList.contains('is-ready')) {
        formT += dt;
        build(formT);
        if (formT > 1.9) { formed = true; build(10); }
      }
      if (!dragging) { velY *= .94; rotY += velY + (reduce ? 0 : dt * .22); }
      mx += (mxT - mx) * .05; my += (myT - my) * .05;
      const sc = clamp(scrollY / innerHeight);
      spin.rotation.set(.32 + my * .35 + sc * .9, rotY + mx * .6, -.12);
      group.position.y = (innerWidth <= 900 ? .1 : -.05) + Math.sin(t * .9) * .06 + sc * 1.2;
      ring.rotation.z = t * .25; ring2.rotation.z = -t * .15;
      moon.position.set(Math.cos(t * 1.4) * 1.95, Math.sin(t * 1.4) * 1.95, 0);
      sparkle.rotation.y = t * .05;
      sparkle.material.opacity = .55 + Math.sin(t * 2) * .2;
      renderer.render(scene, camera);
    },
  };
  scenes.push(s); watch(canvas, s);
}

/* ------------------------------------------------------------------ */
/* 2 · SMILE (interactive treatments)                                  */
/* ------------------------------------------------------------------ */
function smile() {
  const canvas = document.getElementById('smile-gl');
  if (!canvas) return;
  const renderer = makeRenderer(canvas); if (!renderer) return;
  const scene = new THREE.Scene();
  scene.environment = envFor(renderer);
  const camera = new THREE.PerspectiveCamera(32, 1, .1, 60);
  lights(scene);
  const rig = new THREE.Group(); scene.add(rig);
  const upperG = new THREE.Group(); rig.add(upperG);   // hinged upper jaw

  // geometries
  const G = {
    incisor: toothGeometry(RECIPES.incisor()),
    canine: toothGeometry(RECIPES.canine()),
    premolar: toothGeometry(RECIPES.premolar()),
    molar: toothGeometry(RECIPES.molar()),
    molarCrown: toothGeometry(RECIPES.molar(false)),
    incisorCrown: toothGeometry(RECIPES.incisor(false)),
  };
  const ORDER = [['incisor', 1], ['incisor', .86], ['canine', 1], ['premolar', .95], ['premolar', .95], ['molar', 1], ['molar', .95]];
  const SC = .62;            // tooth scale in scene
  const GAP = .42;           // bite opening

  // arch curve (xz), scaled so its half-length matches the summed tooth widths
  const widths = ORDER.map(([k, s]) => (G[k].boundingBox.max.x - G[k].boundingBox.min.x) * s * SC * .92);
  const half = widths.reduce((a, b) => a + b, 0);
  const basePts = [[-2.2, -1.9], [-2.05, -.4], [-1.65, .85], [-.9, 1.7], [0, 1.95], [.9, 1.7], [1.65, .85], [2.05, -.4], [2.2, -1.9]];
  const mkCurve = k => new THREE.CatmullRomCurve3(basePts.map(([x, z]) => new THREE.Vector3(x * k, 0, z * k)), false, 'centripetal');
  const probe = mkCurve(1);
  const k = half / (probe.getLength() / 2);
  const curve = mkCurve(k);
  const Lc = curve.getLength();

  const teeth = [];
  const toothColor = new THREE.Color(0xf6f2ea);
  function place(upper) {
    const arr = [];
    for (const side of [-1, 1]) {
      let acc = 0;
      ORDER.forEach(([kind, s], i) => {
        const w = widths[i];
        const u = .5 + side * (acc + w / 2) / Lc;
        acc += w;
        const p = curve.getPointAt(clamp(u));
        const tg = curve.getTangentAt(clamp(u));
        const n = new THREE.Vector3(-tg.z, 0, tg.x).normalize();
        const mat = enamel();
        const mesh = new THREE.Mesh(G[kind], mat);
        const scl = s * SC;
        mesh.scale.setScalar(scl);
        const ry = Math.atan2(n.x, n.z);
        const shrink = upper ? 1 : .955;
        const zoff = upper ? 0 : -.12;
        if (upper) { mesh.rotation.set(0, ry, Math.PI); mesh.position.set(p.x, GAP / 2 + .66 * scl, p.z); }
        else { mesh.rotation.set(0, ry, 0); mesh.position.set(p.x * shrink, -GAP / 2 - .66 * scl, p.z * shrink + zoff); }
        (upper ? upperG : rig).add(mesh);
        const tooth = { mesh, mat, kind, i, side, upper, n, scl, base: mesh.position.clone(), baseRot: mesh.rotation.clone(), depth: G[kind].boundingBox.max.z * scl };
        arr.push(tooth); teeth.push(tooth);
      });
    }
    return arr;
  }
  const upperT = place(true);
  const lowerT = place(false);

  // gums
  function gum(upper) {
    const shrink = upper ? 1 : .955;
    const pts = curve.getSpacedPoints(60).map(p => new THREE.Vector3(p.x * shrink, 0, p.z * shrink + (upper ? 0 : -.12)));
    const c = new THREE.CatmullRomCurve3(pts);
    const geo = new THREE.TubeGeometry(c, 200, .3, 24, false);
    const m = new THREE.Mesh(geo, gumMat());
    m.scale.y = 1.4;
    const neck = GAP / 2 + (.66 + .08) * SC;
    m.position.y = upper ? neck + .3 : -neck - .3;
    (upper ? upperG : rig).add(m);
    return m;
  }
  const gums = [gum(true), gum(false)];
  const gumBase = new THREE.Color(0xec98a1);

  // extras
  const extras = new THREE.Group(); rig.add(extras);
  const sweep = new THREE.Mesh(new THREE.PlaneGeometry(.16, 2.6), new THREE.MeshBasicMaterial({ color: 0x9fe0ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
  sweep.position.set(0, 0, 2.6); extras.add(sweep);
  const cavity = new THREE.Mesh(new THREE.SphereGeometry(.15, 32, 16), new THREE.MeshStandardMaterial({ color: 0x3a2618, roughness: .8 }));
  cavity.scale.set(1, .35, 1); cavity.visible = false; extras.add(cavity);
  const cureLight = new THREE.PointLight(0x3cb8ff, 0, 3, 1.5); extras.add(cureLight);
  const cone = new THREE.Mesh(new THREE.ConeGeometry(.28, 1.1, 32, 1, true), new THREE.MeshBasicMaterial({ color: 0x3cb8ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }));
  extras.add(cone);
  const { screw, abut } = implantParts();
  const implant = new THREE.Group(); implant.add(screw, abut);
  const iCrown = new THREE.Mesh(G.molarCrown, enamel()); implant.add(iCrown);
  implant.visible = false; extras.add(implant);
  const capMat = enamel({ color: 0xffffff, transparent: true, opacity: 0, iridescence: .4 });
  const cap = new THREE.Mesh(G.incisorCrown, capMat); cap.visible = false; extras.add(cap);
  const bracesU = new THREE.Group(), bracesL = new THREE.Group();
  upperG.add(bracesU); extras.add(bracesL);
  const braces = { set visible(v) { bracesU.visible = bracesL.visible = v; } };
  braces.visible = false;
  const metal = new THREE.MeshStandardMaterial({ color: 0xd5dbe3, metalness: 1, roughness: .2 });
  const brackets = [];
  let wires = [];
  (function buildBraces() {
    for (const arch of [upperT, lowerT]) {
      const front = arch.filter(t => t.kind !== 'molar').sort((a, b) => a.base.x - b.base.x);
      const ptsW = [];
      front.forEach(t => {
        const b = new THREE.Mesh(new THREE.BoxGeometry(.15, .13, .06), metal);
        const y = t.upper ? t.base.y - .34 * t.scl : t.base.y + .34 * t.scl;
        const p = new THREE.Vector3(t.base.x, y, t.base.z).addScaledVector(t.n, t.depth * .9 + .02);
        b.position.copy(p); b.rotation.y = Math.atan2(t.n.x, t.n.z);
        (t.upper ? bracesU : bracesL).add(b); brackets.push(b);
        ptsW.push(p.clone().addScaledVector(t.n, .035));
      });
      const wg = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(ptsW), 160, .013, 8, false);
      const w = new THREE.Mesh(wg, metal); (arch === upperT ? bracesU : bracesL).add(w); wires.push(w);
    }
  })();

  // pick specific teeth
  const pick = (arr, kind, side, nth = 0) => arr.filter(t => t.kind === kind && t.side === side)[nth];
  const T = {
    filling: pick(lowerT, 'molar', -1, 0),
    implant: pick(lowerT, 'molar', 1, 0),
    crown: pick(upperT, 'incisor', 1, 0),
    extraction: pick(lowerT, 'premolar', -1, 1),
  };

  /* --- timeline --- */
  let tweens = [], clock = 0, gumPulse = 0;
  const tw = (dur, update, { delay = 0, ease = easeInOut, done } = {}) => { tweens.push({ s: clock + delay, dur, update, ease, done }); };
  const wait = sec => new Promise(r => tw(sec, () => {}, { done: r }));

  const camGoal = { pos: new THREE.Vector3(0, 1.7, 7.2), look: new THREE.Vector3(0, -.1, .3) };
  const camNow = { pos: camGoal.pos.clone(), look: camGoal.look.clone() };
  const setCam = (x, y, z, lx, ly, lz) => { camGoal.pos.set(x, y, z); camGoal.look.set(lx, ly, lz); };
  const worldOf = t => t.mesh.position.clone();
  // look at a tooth from its outer side; up = camera height above it, out = distance outwards
  const focus = (t, up, out, side = 0) => {
    const w = t.mesh.getWorldPosition(new THREE.Vector3());
    const n = t.n.clone();
    const sideV = new THREE.Vector3(n.z, 0, -n.x).multiplyScalar(side);
    camGoal.pos.copy(w).addScaledVector(n, out).add(sideV).y += up;
    camGoal.look.copy(w);
  };
  let mouthOpen = 0;
  const mouth = (open, dur = .7) => {
    const from = mouthOpen, to = open ? 1 : 0;
    if (from === to) return;
    tw(dur, p => { mouthOpen = lerp(from, to, p); upperG.position.y = mouthOpen * 1.05; upperG.rotation.x = -mouthOpen * .28; });
  };

  function reset() {
    tweens = []; gumPulse = 0;
    teeth.forEach(t => {
      t.mesh.position.copy(t.base); t.mesh.rotation.copy(t.baseRot); t.mesh.scale.setScalar(t.scl); t.mesh.visible = true;
      t.mat.color.copy(toothColor); t.mat.emissive.set(0); t.mat.emissiveIntensity = 1; t.mat.opacity = 1; t.mat.transparent = false;
    });
    gums.forEach(g => { g.material.color.copy(gumBase); g.material.emissive.set(0); });
    sweep.material.opacity = 0; cavity.visible = false; cone.material.opacity = 0; cureLight.intensity = 0;
    implant.visible = false; cap.visible = false; capMat.opacity = 0; braces.visible = false;
    rigUser.target = 0;
  }

  const ACTS = {
    async whitening() {
      mouth(false);
      setCam(0, 1.5, 6.9, 0, -.1, .4);
      const stain = new THREE.Color(0xd8c08a);
      teeth.forEach(t => t.mat.color.copy(stain));
      await wait(.6);
      tw(1.6, p => { sweep.position.x = lerp(-3.2, 3.2, p); sweep.material.opacity = Math.sin(p * Math.PI) * .75; }, { ease: t => t });
      teeth.forEach(t => {
        const d = (t.base.x + 3.2) / 6.4 * 1.6;
        tw(.55, p => { t.mat.color.copy(stain).lerp(new THREE.Color(0xffffff), p); t.mat.emissive.setRGB(.18 * Math.sin(p * Math.PI), .32 * Math.sin(p * Math.PI), .42 * Math.sin(p * Math.PI)); }, { delay: d });
      });
    },
    async filling() {
      const t = T.filling, w = worldOf(t);
      mouth(true);
      focus(t, 2.6, 1.9, .5);
      const top = new THREE.Vector3(w.x, w.y + .6 * t.scl, w.z);
      cavity.position.copy(top); cavity.visible = true; cavity.material.color.set(0x3a2618); cavity.scale.set(0, 0, 0);
      await wait(.8);
      tw(.5, p => cavity.scale.set(p, .35 * p, p), { ease: easeBack });
      await wait(1.1);
      tw(.5, p => cavity.material.color.set(0x3a2618).lerp(new THREE.Color(0xa7d8ef), p));
      cone.position.set(top.x, top.y + .7, top.z); cureLight.position.set(top.x, top.y + .35, top.z);
      tw(1.6, p => { const s = Math.sin(p * Math.PI); cone.material.opacity = s * .35; cureLight.intensity = s * 6; }, { delay: .3 });
      await wait(1.9);
      tw(.7, p => { cavity.material.color.set(0xa7d8ef).lerp(toothColor, p); cavity.scale.y = lerp(.35, .12, p); });
    },
    async gums() {
      mouth(false);
      setCam(0, .4, 6.4, 0, 0, .6);
      const inflamed = new THREE.Color(0xc23b4b);
      tw(.8, p => gums.forEach(g => g.material.color.copy(gumBase).lerp(inflamed, p)));
      gumPulse = 1;
      await wait(2.0);
      gumPulse = 0;
      tw(1.4, p => gums.forEach(g => { g.material.color.copy(inflamed).lerp(gumBase, p); g.material.emissive.setRGB(.05 * Math.sin(p * Math.PI), .15 * Math.sin(p * Math.PI), .3 * Math.sin(p * Math.PI)); }));
    },
    async implant() {
      const t = T.implant, w = worldOf(t);
      mouth(true);
      focus(t, 1.6, 3.0, -.6);
      camGoal.look.y += .2;
      await wait(.6);
      t.mat.transparent = true;
      tw(.6, p => { t.mesh.scale.setScalar(t.scl * (1 - p * .9)); t.mat.opacity = 1 - p; }, { done: () => (t.mesh.visible = false) });
      await wait(.5);
      const neckY = t.base.y - .08 * t.scl;
      implant.visible = true; implant.position.set(w.x, 0, w.z); implant.rotation.y = t.baseRot.y;
      const s = t.scl * .78;
      screw.scale.setScalar(s); abut.scale.setScalar(s); iCrown.scale.setScalar(t.scl);
      const seatScrew = neckY - .12, seatAbut = seatScrew - .02 * s, seatCrown = neckY + .66 * t.scl + .02;
      screw.position.y = seatScrew + 2; abut.position.y = 9; iCrown.position.y = 9;
      tw(1.4, p => { screw.position.y = lerp(seatScrew + 2, seatScrew, p); screw.rotation.y = p * Math.PI * 6; }, { ease: easeOut });
      await wait(1.3);
      tw(.8, p => { abut.position.y = lerp(seatAbut + 1.6, seatAbut, p); }, { ease: easeOut });
      await wait(.8);
      tw(.9, p => { iCrown.position.y = lerp(seatCrown + 1.6, seatCrown, p); iCrown.rotation.y = (1 - p) * 1.2; }, { ease: easeBack });
    },
    async braces() {
      mouth(false);
      setCam(0, .45, 5.6, 0, -.02, .9);
      braces.visible = true;
      brackets.forEach(b => b.scale.setScalar(0));
      wires.forEach(w => w.geometry.setDrawRange(0, 0));
      await wait(.5);
      const order = brackets.map((b, i) => [b, i]).sort((a, b) => a[0].position.x - b[0].position.x);
      order.forEach(([b], j) => tw(.35, p => b.scale.setScalar(p), { delay: j * .045, ease: easeBack }));
      await wait(order.length * .045 + .3);
      wires.forEach(w => { const total = w.geometry.index.count; tw(1.1, p => w.geometry.setDrawRange(0, Math.floor(total * p / 3) * 3)); });
    },
    async crown() {
      const t = T.crown, w = worldOf(t);
      mouth(false);
      focus(t, -.2, 3.2, .3);
      await wait(.4);
      tw(.6, p => { t.mat.color.copy(toothColor).lerp(new THREE.Color(0xc9b48c), p); t.mesh.scale.setScalar(t.scl * lerp(1, .84, p)); });
      await wait(.8);
      cap.visible = true; cap.rotation.copy(t.baseRot); cap.scale.setScalar(t.scl * 1.04);
      const from = w.clone().add(new THREE.Vector3(0, -1.1, .9)), to = w.clone();
      tw(1.1, p => { cap.position.lerpVectors(from, to, p); capMat.opacity = clamp(p * 1.6); }, { ease: easeOut });
    },
    async extraction() {
      const t = T.extraction;
      mouth(true);
      focus(t, 1.8, 3.2, .4);
      camGoal.look.y += .5;
      await wait(.7);
      tw(1.0, p => { t.mesh.rotation.z = Math.sin(p * Math.PI * 6) * .06 * (1 - p); });
      await wait(1.0);
      t.mat.transparent = true;
      tw(1.6, p => {
        t.mesh.position.copy(t.base).addScaledVector(t.n, p * 1.5);
        t.mesh.position.y += Math.sin(p * Math.PI * .5) * .9;
        t.mesh.rotation.set(t.baseRot.x, t.baseRot.y, t.baseRot.z);
        t.mesh.rotateX(p * .6);
        t.mat.opacity = p < .7 ? 1 : 1 - (p - .7) / .3;
      }, { ease: easeInOut });
    },
  };

  let runId = 0;
  async function play(act) {
    const id = ++runId;
    reset();
    if (!ACTS[act]) return;
    try { await ACTS[act](); } catch (e) {}
    if (id !== runId) return;
  }

  /* --- interaction: drag to rotate --- */
  const rigUser = { y: 0, target: 0, vel: 0 };
  let dragging = false, lx = 0;
  canvas.addEventListener('pointerdown', e => { dragging = true; lx = e.clientX; canvas.setPointerCapture(e.pointerId); });
  canvas.addEventListener('pointermove', e => { if (!dragging) return; const dx = e.clientX - lx; lx = e.clientX; rigUser.target = clamp(rigUser.target + dx * .008, -1.3, 1.3); });
  const end = () => { dragging = false; };
  canvas.addEventListener('pointerup', end); canvas.addEventListener('pointercancel', end);

  new ResizeObserver(() => fit(renderer, camera, canvas)).observe(canvas);
  fit(renderer, camera, canvas);

  let started = false;
  addEventListener('treatment', e => { started = true; play(e.detail); });

  const s = {
    visible: false,
    onShow() {
      if (started) return;
      started = true;
      const cur = document.querySelector('.treat.is-active');
      play(cur ? cur.dataset.act : 'whitening');
    },
    frame(t, dt) {
      clock += dt;
      tweens = tweens.filter(x => {
        if (clock < x.s) return true;
        const p = clamp((clock - x.s) / x.dur);
        x.update(x.ease(p));
        if (p >= 1) { x.done && x.done(); return false; }
        return true;
      });
      if (gumPulse) gums.forEach(g => g.material.emissive.setRGB(.25 + Math.sin(t * 6) * .15, 0, .02));
      rigUser.y += (rigUser.target - rigUser.y) * (1 - Math.exp(-dt * 5));
      rig.rotation.y = rigUser.y + (reduce ? 0 : Math.sin(t * .35) * .08);
      const narrow = canvas.clientWidth < 560;
      const ka = 1 - Math.exp(-dt * 3.2);
      camNow.pos.lerp(camGoal.pos, ka); camNow.look.lerp(camGoal.look, ka);
      camera.position.copy(camNow.pos).multiplyScalar(narrow ? 1.22 : 1);
      camera.lookAt(camNow.look);
      renderer.render(scene, camera);
    },
  };
  scenes.push(s); watch(canvas, s);
}

/* ------------------------------------------------------------------ */
/* 3 · IMPLANT (scroll-driven)                                         */
/* ------------------------------------------------------------------ */
function implantStory() {
  const canvas = document.getElementById('implant-gl');
  const section = document.getElementById('implant');
  if (!canvas || !section) return;
  const renderer = makeRenderer(canvas); if (!renderer) return;
  const scene = new THREE.Scene();
  scene.environment = envFor(renderer);
  const camera = new THREE.PerspectiveCamera(30, 1, .1, 60);
  lights(scene, 0x1e9bd7);

  const root = new THREE.Group(); scene.add(root);

  // x-ray jaw block: bone + gum, translucent with cyan edges
  const boneGeo = new THREE.BoxGeometry(4.2, 1.45, 1.7);
  const bone = new THREE.Mesh(boneGeo, new THREE.MeshPhysicalMaterial({ color: 0xefe2c8, roughness: .7, transparent: true, opacity: .32, depthWrite: false }));
  bone.position.y = -1.05; root.add(bone);
  const gumGeo = new THREE.BoxGeometry(4.3, .34, 1.8);
  const gumB = new THREE.Mesh(gumGeo, new THREE.MeshPhysicalMaterial({ color: 0xec98a1, roughness: .45, clearcoat: .4, transparent: true, opacity: .5, depthWrite: false }));
  gumB.position.y = -.14; root.add(gumB);
  const edge = (g, m) => { const l = new THREE.LineSegments(new THREE.EdgesGeometry(g), new THREE.LineBasicMaterial({ color: 0x1e9bd7, transparent: true, opacity: .55 })); l.position.copy(m.position); root.add(l); };
  edge(boneGeo, bone); edge(gumGeo, gumB);

  // neighbour teeth, roots visible through the block
  const pm = toothGeometry(RECIPES.premolar(), 56), mm = toothGeometry(RECIPES.molar(), 56), mc = toothGeometry(RECIPES.molar(false), 56);
  const nL = new THREE.Mesh(pm, enamel()); nL.scale.setScalar(.95); nL.position.set(-1.35, .03 + .08 * .95, 0); root.add(nL);
  const nR = new THREE.Mesh(mm, enamel()); nR.scale.setScalar(.95); nR.position.set(1.42, .03 + .08 * .95, 0); nR.rotation.y = .2; root.add(nR);

  const { screw, abut } = implantParts();
  const crown = new THREE.Mesh(mc, enamel());
  crown.scale.setScalar(.95);
  root.add(screw, abut, crown);
  screw.scale.setScalar(1.15); abut.scale.setScalar(1.15);
  const seat = { screw: -.3, abut: -.32, crown: .1 + .35 * .95 + .06 };
  const fly = { screw: 1.25, abut: 2.05, crown: 2.85 };

  // shadow disc
  const shadow = new THREE.Mesh(new THREE.CircleGeometry(2.6, 48), new THREE.MeshBasicMaterial({ color: 0x16123a, transparent: true, opacity: .08 }));
  shadow.rotation.x = -Math.PI / 2; shadow.position.y = -1.8; root.add(shadow);

  new ResizeObserver(() => fit(renderer, camera, canvas)).observe(canvas);
  fit(renderer, camera, canvas);

  const chapters = [...document.querySelectorAll('.chapter')];
  const meter = document.querySelector('.implant__meter span');
  const labels = { screw: document.querySelector('.lbl--screw'), abut: document.querySelector('.lbl--abut'), crown: document.querySelector('.lbl--crown') };
  let p = 0, pSm = 0, lastCh = -1;
  const v = new THREE.Vector3();

  const s = {
    visible: false,
    frame(t) {
      const r = section.getBoundingClientRect();
      p = clamp(-r.top / (r.height - innerHeight));
      pSm += (p - pSm) * (reduce ? 1 : .12);
      const a = smooth(.04, .3, pSm), b = smooth(.36, .6, pSm), c = smooth(.68, .93, pSm);
      screw.position.y = lerp(fly.screw, seat.screw, a); screw.rotation.y = a * Math.PI * 8;
      abut.position.y = lerp(fly.abut, seat.abut + .02, b);
      crown.position.y = lerp(fly.crown, seat.crown, c); crown.rotation.y = (1 - c) * .9;

      const ang = lerp(-.55, .45, pSm) + (reduce ? 0 : Math.sin(t * .4) * .04);
      const narrow = canvas.clientWidth < 520;
      const dist = (narrow ? 1.25 : 1) * lerp(11.4, 9.6, pSm);
      const lookY = lerp(1.0, -.05, pSm);
      camera.position.set(Math.sin(ang) * dist, lerp(2.4, 1.5, pSm), Math.cos(ang) * dist);
      camera.lookAt(0, lookY, 0);

      const ch = pSm < .34 ? 0 : pSm < .66 ? 1 : 2;
      if (ch !== lastCh) { chapters.forEach((el, i) => el.classList.toggle('is-active', i === ch)); lastCh = ch; }
      if (meter) meter.style.transform = `scaleX(${pSm})`;

      // labels follow the parts
      const W = canvas.clientWidth, H = canvas.clientHeight;
      const place = (el, obj, dy, on) => {
        if (!el) return;
        v.set(obj.position.x + .45, obj.position.y + dy, obj.position.z).project(camera);
        el.style.transform = `translate(${(v.x * .5 + .5) * W}px, ${(-v.y * .5 + .5) * H}px) translate(0,-50%)`;
        el.classList.toggle('is-on', on);
      };
      place(labels.screw, screw, -.5, ch === 0 || pSm < .05);
      place(labels.abut, abut, .3, ch === 1 || pSm < .05);
      place(labels.crown, crown, .1, ch === 2 || pSm < .05);
      renderer.render(scene, camera);
    },
  };
  scenes.push(s); watch(canvas, s);
}

/* ------------------------------------------------------------------ */
try { hero(); } catch (e) { console.warn('hero 3D', e); }
try { smile(); } catch (e) { console.warn('smile 3D', e); document.documentElement.classList.add('no-webgl'); }
try { implantStory(); } catch (e) { console.warn('implant 3D', e); }
requestAnimationFrame(loop);
