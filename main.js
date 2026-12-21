import * as THREE from 'three';
import { OrbitControls } from './vendor/OrbitControls.js';

THREE.ColorManagement.enabled = false;

/* ------------------------------------------------------------------ */
/*  Words — each name becomes one glowing petal                        */
/* ------------------------------------------------------------------ */

const WORDS = [
  { label: 'chellakutty',     hue: 0xff5f9e },
  { label: 'cutu pie',        hue: 0xff9dc4 },
  { label: 'lemon chamootie', hue: 0xffb08a },
  { label: 'busu',            hue: 0xb98cff },
  { label: 'bubu',            hue: 0xffcf8a },
  { label: 'monkey',          hue: 0xff6fae },
  { label: 'sunshine',        hue: 0xffd08a },
  { label: 'coco',            hue: 0xc59cff },
];

const SMALL = window.matchMedia('(max-width: 760px)').matches;
const REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
const QUALITY = SMALL ? 0.58 : 1;

const clamp = (v, a, b) => Math.min(b, Math.max(a, v));
const rand = (a = 1, b) => (b === undefined ? Math.random() * a : a + Math.random() * (b - a));

/* ------------------------------------------------------------------ */
/*  Renderer / scene                                                   */
/* ------------------------------------------------------------------ */

const canvas = document.getElementById('stage');
let renderer;
try {
  renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
} catch (err) {
  const l = document.getElementById('loader');
  if (l) l.innerHTML = '<span>This bloom needs WebGL. Try another browser, or turn on hardware acceleration.</span>';
  throw err;
}
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setClearColor(0x07050c, 1);

canvas.addEventListener('webglcontextlost', (e) => e.preventDefault());
canvas.addEventListener('webglcontextrestored', () => location.reload());

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(42, window.innerWidth / window.innerHeight, 0.1, 200);

const controls = new OrbitControls(camera, canvas);
controls.enableDamping = true;
controls.dampingFactor = 0.06;
controls.enablePan = false;
controls.rotateSpeed = 0.62;
controls.zoomSpeed = 0.8;
controls.minDistance = 1.4;
controls.maxDistance = 18;
controls.minPolarAngle = 0.32;
controls.maxPolarAngle = 2.12;
controls.autoRotate = !REDUCED;
controls.autoRotateSpeed = 0.55;

/* ------------------------------------------------------------------ */
/*  Shared shader uniforms                                             */
/* ------------------------------------------------------------------ */

const BASE_SIZE = SMALL ? 0.11 : 0.074;

const U = {
  uTime: { value: 0 },
  uProgress: { value: 0 },
  uPixel: { value: renderer.getPixelRatio() },
};

const VERT = /* glsl */ `
  attribute vec3 aStart;
  attribute vec3 aColor;
  attribute float aRand;
  attribute float aDelay;

  uniform float uTime;
  uniform float uProgress;
  uniform float uPixel;
  uniform float uSize;
  uniform float uHighlight;
  uniform float uDrift;
  uniform float uGrow;
  uniform float uDim;

  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    float p = clamp((uProgress - aDelay * 0.5) / 0.62, 0.0, 1.0);
    p = p * p * (3.0 - 2.0 * p);

    vec3 pos = mix(aStart, position, p);
    pos *= mix(1.0, uGrow, p);

    float w = uTime;
    pos += vec3(
      sin(w * 0.9 + aRand * 31.0),
      cos(w * 1.1 + aRand * 17.0),
      sin(w * 0.7 + aRand * 23.0)
    ) * uDrift * (0.35 + aRand);

    vec4 mv = modelViewMatrix * vec4(pos, 1.0);
    gl_Position = projectionMatrix * mv;

    float tw = 0.5 + 0.5 * sin(w * (1.3 + aRand * 2.8) + aRand * 44.0);
    float size = uSize * (0.55 + aRand * 0.85) * (0.72 + tw * 0.55);
    gl_PointSize = size * uPixel * (1.0 + uHighlight * 0.3) * (300.0 / max(0.001, -mv.z));

    vColor = mix(aColor, vec3(1.0, 0.95, 0.98), uHighlight * 0.3);
    vAlpha = p * (0.3 + 0.5 * tw) * (0.8 + uHighlight * 0.35) * uDim;
  }
`;

const FRAG = /* glsl */ `
  varying vec3 vColor;
  varying float vAlpha;

  void main() {
    vec2 c = gl_PointCoord - 0.5;
    float d = dot(c, c);
    if (d > 0.25) discard;
    float a = smoothstep(0.25, 0.015, d);
    // additive blending multiplies rgb by alpha, so rgb stays pure
    gl_FragColor = vec4(vColor, a * vAlpha);
  }
`;

function makeMaterial({ sizeMul = 1, drift = 0.012 } = {}) {
  return new THREE.ShaderMaterial({
    uniforms: {
      uTime: U.uTime,
      uProgress: U.uProgress,
      uPixel: U.uPixel,
      uSize: { value: BASE_SIZE * sizeMul },
      uHighlight: { value: 0 },
      uDrift: { value: drift },
      uGrow: { value: 1 },
      uDim: { value: 1 },
    },
    vertexShader: VERT,
    fragmentShader: FRAG,
    transparent: true,
    depthWrite: false,
    depthTest: true,
    blending: THREE.AdditiveBlending,
  });
}

/* ------------------------------------------------------------------ */
/*  Text -> point cloud                                                */
/* ------------------------------------------------------------------ */

const FONT = (size) =>
  `italic 600 ${size}px "Cormorant Garamond", Georgia, "Times New Roman", serif`;
const FONT_SIZE = 180;

function sampleText(text, maxPoints) {
  const cv = document.createElement('canvas');
  let ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.font = FONT(FONT_SIZE);
  const pad = FONT_SIZE * 0.3;
  const w = Math.ceil(ctx.measureText(text).width + pad * 2);
  const h = Math.ceil(FONT_SIZE * 1.9);
  cv.width = w;
  cv.height = h;
  ctx = cv.getContext('2d', { willReadFrequently: true });
  ctx.font = FONT(FONT_SIZE);
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillStyle = '#fff';
  ctx.fillText(text, w / 2, h / 2);

  const data = ctx.getImageData(0, 0, w, h).data;
  const xs = [];
  const ys = [];
  const step = 2;
  for (let y = 0; y < h; y += step) {
    for (let x = 0; x < w; x += step) {
      if (data[(y * w + x) * 4 + 3] > 110) {
        xs.push((x - w / 2) / FONT_SIZE);
        ys.push((y - h / 2) / FONT_SIZE);
      }
    }
  }

  const count = xs.length;
  const n = Math.min(count, maxPoints);
  const out = new Float32Array(n * 2);
  const stride = count / n;
  for (let i = 0; i < n; i++) {
    const j = Math.min(count - 1, Math.floor(i * stride + Math.random() * stride));
    out[i * 2] = xs[j];
    out[i * 2 + 1] = ys[j];
  }
  // k maps normalised x into [-0.5, 0.5]
  return { pts: out, n, k: FONT_SIZE / w };
}

/* ------------------------------------------------------------------ */
/*  Petal surface                                                      */
/* ------------------------------------------------------------------ */

function petalPoint(t, v, cfg, out = new THREE.Vector3()) {
  const e = t * t * (3 - 2 * t);
  const ang = cfg.baseAngle - cfg.curl * (t - 0.5) + cfg.twist * v;
  const r = cfg.r0 + (cfg.r1 - cfg.r0) * e + v * cfg.cup;
  const y = cfg.y0 + cfg.rise * Math.sin(t * Math.PI * cfg.arc) + v + cfg.sway * t;
  return out.set(Math.cos(ang) * r, y, Math.sin(ang) * r);
}

function randomShellPoint(radius, out) {
  const u = Math.random() * 2 - 1;
  const a = Math.random() * Math.PI * 2;
  const s = Math.sqrt(1 - u * u);
  return out.set(s * Math.cos(a) * radius, u * radius * 0.7, s * Math.sin(a) * radius);
}

function makeGeometry(positions, colors, opts = {}) {
  const n = positions.length / 3;
  const start = new Float32Array(n * 3);
  const rnd = new Float32Array(n);
  const delay = new Float32Array(n);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    randomShellPoint(rand(5.5, 9.5), tmp);
    start[i * 3] = tmp.x;
    start[i * 3 + 1] = tmp.y;
    start[i * 3 + 2] = tmp.z;
    rnd[i] = Math.random();
    delay[i] = Math.random();
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  g.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  g.setAttribute('aStart', new THREE.BufferAttribute(start, 3));
  g.setAttribute('aRand', new THREE.BufferAttribute(rnd, 1));
  g.setAttribute('aDelay', new THREE.BufferAttribute(delay, 1));
  if (opts.fixedDelay !== undefined) {
    for (let i = 0; i < n; i++) delay[i] = opts.fixedDelay;
  }
  g.computeBoundingSphere();
  return g;
}

const _c = new THREE.Color();

function pushColor(colors, i, hue, lift = 0) {
  _c.setHex(hue);
  const w = Math.random() * 0.32 + lift;
  colors[i * 3] = _c.r + (1 - _c.r) * w;
  colors[i * 3 + 1] = _c.g + (1 - _c.g) * w;
  colors[i * 3 + 2] = _c.b + (1 - _c.b) * w;
}

/* ------------------------------------------------------------------ */
/*  Build the bloom                                                    */
/* ------------------------------------------------------------------ */

const flower = new THREE.Group();
scene.add(flower);

const petals = []; // interactive word petals
const quietMats = []; // materials that fade back while a word is in focus

function buildWordPetal(word, index, total) {
  const sample = sampleText(word.label, Math.round(3000 * QUALITY));
  const baseAngle = (index / total) * Math.PI * 2 + 0.2;
  const cfg = {
    baseAngle,
    r0: rand(0.34, 0.42),
    r1: rand(2.0, 2.35),
    y0: rand(-0.5, -0.42),
    rise: rand(1.9, 2.3),
    arc: 0.72,
    curl: rand(1.0, 1.25),
    twist: 0.22,
    cup: 0.42,
    sway: 0,
  };

  const n = sample.n;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const px = sample.pts[i * 2];
    const py = sample.pts[i * 2 + 1];
    const t = clamp(0.5 + px * sample.k, 0, 1);
    const v = -py * 0.62;
    petalPoint(t, v, cfg, p);
    pos[i * 3] = p.x;
    pos[i * 3 + 1] = p.y;
    pos[i * 3 + 2] = p.z;
    pushColor(col, i, word.hue);
  }

  const mat = makeMaterial();
  const geo = makeGeometry(pos, col);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  flower.add(points);

  const center = petalPoint(0.55, 0, cfg);
  const outward = new THREE.Vector3(center.x, 0, center.z).normalize();

  // ribbon normal at the centre, so focus can look straight at the word
  const cA = petalPoint(0.49, 0, cfg);
  const cB = petalPoint(0.61, 0, cfg);
  const cC = petalPoint(0.55, 0.14, cfg);
  const tan = cB.clone().sub(cA).normalize();
  const across = cC.clone().sub(center).normalize();
  const normal = new THREE.Vector3().crossVectors(tan, across).normalize();
  if (normal.dot(outward) + normal.y * 0.35 < 0) normal.negate();

  // framing: centroid and length of the whole word
  const pA = petalPoint(0, 0, cfg);
  const pB = petalPoint(1, 0, cfg);
  const span = pA.distanceTo(pB);
  const mid = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    mid.x += pos[i * 3];
    mid.y += pos[i * 3 + 1];
    mid.z += pos[i * 3 + 2];
  }
  mid.multiplyScalar(1 / n);

  // screen "up" that makes the word sit level when viewed face-on
  const upVec = new THREE.Vector3().crossVectors(normal, tan).normalize();
  if (upVec.y < 0) upVec.negate();

  points.userData.petalIndex = index;

  petals.push({
    index,
    label: word.label,
    hue: word.hue,
    points,
    material: mat,
    center,
    outward,
    normal,
    upVec,
    span,
    mid,
    highlight: 0,
    target: 0,
    presence: 0,
    cfg,
  });
}

function buildFillerPetal(baseAngle, cfg, hue, count, sizeMul = 1) {
  const n = Math.round(count * QUALITY);
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const p = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    const t = Math.pow(Math.random(), 0.9);
    const width = 0.34 * Math.sin(Math.PI * clamp(t * 1.02, 0, 1)) + 0.03;
    const v = (Math.random() * 2 - 1) * width + Math.sin(t * 9 + baseAngle) * 0.02;
    petalPoint(t, v, cfg, p);
    pos[i * 3] = p.x;
    pos[i * 3 + 1] = p.y;
    pos[i * 3 + 2] = p.z;
    pushColor(col, i, hue, 0.05);
  }
  const mat = makeMaterial({ sizeMul });
  quietMats.push(mat);
  const geo = makeGeometry(pos, col);
  const points = new THREE.Points(geo, mat);
  points.frustumCulled = false;
  flower.add(points);
  return { points, mat };
}

function buildWorld() {
// --- outer word petals
WORDS.forEach((w, i) => buildWordPetal(w, i, WORDS.length));

// --- outer filler petals tucked between the words
const fillerOuter = [
  { hue: 0x8f3f78, r1: 2.7, rise: 1.05 },
  { hue: 0x7b3a6a, r1: 2.5, rise: 0.85 },
  { hue: 0xa8497f, r1: 2.8, rise: 1.2 },
];
for (let i = 0; i < 8; i++) {
  const cfg = {
    baseAngle: ((i + 0.5) / 8) * Math.PI * 2 + 0.2,
    r0: rand(0.3, 0.4),
    r1: rand(2.15, 2.55),
    y0: rand(-0.54, -0.42),
    rise: rand(1.8, 2.35),
    arc: 0.74,
    curl: rand(0.95, 1.3),
    twist: 0.3,
    cup: 0.4,
    sway: 0,
  };
  buildFillerPetal(cfg.baseAngle, cfg, fillerOuter[i % 3].hue, 1150, 0.82);
}

// --- inner crown: shorter, more upright petals
for (let i = 0; i < 10; i++) {
  const cfg = {
    baseAngle: (i / 10) * Math.PI * 2 + 0.5,
    r0: rand(0.14, 0.22),
    r1: rand(0.95, 1.25),
    y0: rand(-0.24, -0.14),
    rise: rand(0.85, 1.15),
    arc: 0.62,
    curl: rand(0.7, 1.0),
    twist: 0.35,
    cup: 0.2,
    sway: 0,
  };
  const hue = i % 2 === 0 ? 0xffb0d0 : 0xffd9a6;
  buildFillerPetal(cfg.baseAngle, cfg, hue, 780, 0.9);
}

// --- glowing heart
{
  const n = Math.round(1700 * QUALITY);
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    randomShellPoint(0.1 + Math.pow(Math.random(), 2.2) * 0.3, tmp);
    pos[i * 3] = tmp.x;
    pos[i * 3 + 1] = tmp.y * 0.8 - 0.1;
    pos[i * 3 + 2] = tmp.z;
    pushColor(col, i, i % 3 === 0 ? 0xffe6b0 : 0xffc2dc, 0.25);
  }
  const mat = makeMaterial({ drift: 0.02 });
  quietMats.push(mat);
  const points = new THREE.Points(makeGeometry(pos, col), mat);
  points.frustumCulled = false;
  flower.add(points);
}

// --- stem + two leaves
{
  const pos = [];
  const col = [];
  const tmp = new THREE.Color();
  const stemHue = 0x7fe6c0;
  const stemPts = Math.round(3200 * QUALITY);
  const p = new THREE.Vector3();
  for (let i = 0; i < stemPts; i++) {
    const t = Math.random();
    const y = -0.25 - t * 2.35;
    const bend = Math.sin(t * Math.PI * 1.1) * 0.16;
    const r = 0.035 + 0.02 * Math.sin(t * 5);
    const a = Math.random() * Math.PI * 2;
    const rr = Math.sqrt(Math.random()) * r;
    p.set(Math.cos(a) * rr + bend, y, Math.sin(a) * rr + bend * 0.4);
    pos.push(p.x, p.y, p.z);
    tmp.setHex(stemHue);
    const w = Math.random() * 0.45;
    col.push(tmp.r + (1 - tmp.r) * w, tmp.g + (1 - tmp.g) * w, tmp.b + (1 - tmp.b) * w);
  }
  const addLeaf = (side, y0, tilt, len, hue) => {
    const pts = Math.round(900 * QUALITY);
    for (let i = 0; i < pts; i++) {
      const t = Math.pow(Math.random(), 0.85);
      const w = 0.24 * Math.sin(Math.PI * clamp(t * 1.03, 0, 1)) * Math.sqrt(Math.random());
      const dir = side > 0 ? 1 : -1;
      const x = dir * (0.08 + t * len);
      const y = y0 + t * len * tilt + w * 0.5;
      const z = (Math.random() - 0.5) * 0.16 * Math.sin(Math.PI * t) - 0.05;
      p.set(x + Math.sin(t * 5) * 0.02, y, z);
      pos.push(p.x, p.y, p.z);
      tmp.setHex(hue);
      const ww = Math.random() * 0.4;
      col.push(tmp.r + (1 - tmp.r) * ww, tmp.g + (1 - tmp.g) * ww, tmp.b + (1 - tmp.b) * ww);
    }
  };
  addLeaf(-1, -1.15, 0.38, 0.85, 0x6fd6b4);
  addLeaf(1, -1.55, 0.5, 0.7, 0x5fc9c0);

  const fpos = new Float32Array(pos);
  const fcol = new Float32Array(col);
  const mat = makeMaterial({ sizeMul: 0.95 });
  quietMats.push(mat);
  const stemGeo = makeGeometry(fpos, fcol, { fixedDelay: 0.35 });
  const stem = new THREE.Points(stemGeo, mat);
  stem.frustumCulled = false;
  flower.add(stem);
}

/* ------------------------------------------------------------------ */
/*  Atmosphere: stars, dust, aura                                      */
/* ------------------------------------------------------------------ */

{
  const n = SMALL ? 700 : 1300;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  const tmp = new THREE.Vector3();
  for (let i = 0; i < n; i++) {
    randomShellPoint(rand(22, 46), tmp);
    pos[i * 3] = tmp.x;
    pos[i * 3 + 1] = tmp.y * 1.2;
    pos[i * 3 + 2] = tmp.z;
    const w = rand(0.25, 0.95);
    const tint = Math.random();
    col[i * 3] = tint > 0.7 ? 1 : 0.82 + w * 0.15;
    col[i * 3 + 1] = 0.82 + w * 0.15;
    col[i * 3 + 2] = tint > 0.7 ? 0.92 : 1;
  }
  const mat = makeMaterial({ sizeMul: 1.05, drift: 0 });
  const geo = makeGeometry(pos, col, { fixedDelay: 0.1 });
  const stars = new THREE.Points(geo, mat);
  stars.frustumCulled = false;
  scene.add(stars);
}

{
  const n = SMALL ? 160 : 280;
  const pos = new Float32Array(n * 3);
  const col = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) {
    const a = rand(Math.PI * 2);
    const r = rand(1.2, 5.2);
    pos[i * 3] = Math.cos(a) * r;
    pos[i * 3 + 1] = rand(-2.6, 3.2);
    pos[i * 3 + 2] = Math.sin(a) * r;
    const warm = Math.random();
    col[i * 3] = 1;
    col[i * 3 + 1] = warm > 0.5 ? 0.78 : 0.85;
    col[i * 3 + 2] = warm > 0.5 ? 0.55 : 0.72;
  }
  const mat = makeMaterial({ sizeMul: 0.95, drift: 0.06 });
  const dust = new THREE.Points(makeGeometry(pos, col, { fixedDelay: 0.55 }), mat);
  dust.frustumCulled = false;
  scene.add(dust);
}

// soft aura behind the bloom
{
  const cv = document.createElement('canvas');
  cv.width = cv.height = 256;
  const ctx = cv.getContext('2d');
  const g = ctx.createRadialGradient(128, 128, 0, 128, 128, 128);
  g.addColorStop(0, 'rgba(255,120,180,0.55)');
  g.addColorStop(0.35, 'rgba(190,90,190,0.22)');
  g.addColorStop(1, 'rgba(60,20,80,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 256, 256);
  const tex = new THREE.CanvasTexture(cv);
  const sp = new THREE.Sprite(
    new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.55 })
  );
  sp.scale.set(10, 10, 1);
  sp.position.set(0, 0.2, -1.5);
  scene.add(sp);
}
}

/* ------------------------------------------------------------------ */
/*  Camera, focus, UI                                                  */
/* ------------------------------------------------------------------ */

const HOME = {
  target: new THREE.Vector3(0, -0.15, 0),
  pos: new THREE.Vector3(0, 0.55, 0),
};

function computeHome() {
  const aspect = window.innerWidth / window.innerHeight;
  const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const fitW = 4.9;
  const fitH = 7.3;
  const dist = clamp(Math.max(fitW / (2 * halfTan * aspect), fitH), 6.6, 15);
  HOME.pos.set(0, 1.05, dist);
  HOME.target.set(0, 0.05, 0);
}
computeHome();
camera.position.copy(HOME.pos);
controls.target.copy(HOME.target);
controls.update();

let focused = -1;
let flying = false;
const goalPos = new THREE.Vector3();
const goalTarget = new THREE.Vector3();
const goalUp = new THREE.Vector3(0, 1, 0);
let idleTimer = 0;

const chipsEl = document.getElementById('words');
const captionEl = document.getElementById('caption');
const captionWordEl = document.getElementById('captionWord');
const hintEl = document.getElementById('hint');

const chips = WORDS.map((w, i) => {
  const b = document.createElement('button');
  b.className = 'chip';
  b.type = 'button';
  b.textContent = w.label;
  b.setAttribute('aria-pressed', 'false');
  b.addEventListener('click', () => {
    if (focused === i) unfocus();
    else focusPetal(i);
  });
  chipsEl.appendChild(b);
  return b;
});

function setFocusedUI() {
  chips.forEach((c, i) => c.setAttribute('aria-pressed', i === focused ? 'true' : 'false'));
  if (focused >= 0) {
    captionWordEl.textContent = WORDS[focused].label;
    captionEl.classList.add('is-on');
  } else {
    captionEl.classList.remove('is-on');
  }
  if (hintEl) hintEl.style.opacity = focused >= 0 ? '0' : '1';
}

function focusPetal(i) {
  focused = i;
  const p = petals[i];
  goalTarget.copy(p.mid);
  const aspect = window.innerWidth / window.innerHeight;
  const halfTan = Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5));
  const dist = clamp(p.span * 0.76 / (halfTan * Math.max(0.45, Math.min(aspect, 2.4))), 2.9, 10);
  goalPos.copy(p.mid).addScaledVector(p.normal, dist);
  goalUp.copy(p.upVec);
  flying = true;
  controls.autoRotate = false;
  setFocusedUI();
}

function unfocus() {
  focused = -1;
  computeHome();
  goalPos.copy(HOME.pos);
  goalTarget.copy(HOME.target);
  goalUp.set(0, 1, 0);
  flying = true;
  controls.autoRotate = !REDUCED;
  setFocusedUI();
}

function releaseAutoRotate() {
  if (focused < 0 && !REDUCED) controls.autoRotate = true;
}

/* pointer hover + tap */

const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();
let hovered = -1;
let pointerDown = null;

function pickPetal(clientX, clientY) {
  if (!petals.length) return -1;
  const rect = canvas.getBoundingClientRect();
  pointer.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointer.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointer, camera);
  // pick against the real letter points; threshold follows on-screen distance
  const dist = camera.position.distanceTo(controls.target);
  const worldPerPx = (2 * dist * Math.tan(THREE.MathUtils.degToRad(camera.fov * 0.5))) / rect.height;
  raycaster.params.Points.threshold = 14 * worldPerPx;
  const hits = raycaster.intersectObjects(petals.map((p) => p.points), false);
  return hits.length ? hits[0].object.userData.petalIndex : -1;
}

let hoverX = 0;
let hoverY = 0;
let hoverDirty = false;
let userMoved = false;

canvas.addEventListener('wheel', () => { userMoved = true; }, { passive: true });
canvas.addEventListener('touchstart', () => { userMoved = true; }, { passive: true });

canvas.addEventListener('pointermove', (e) => {
  if (e.pointerType === 'touch') return;
  hoverX = e.clientX;
  hoverY = e.clientY;
  hoverDirty = true;
});

canvas.addEventListener('pointerleave', () => {
  hovered = -1;
  hoverDirty = false;
  canvas.style.cursor = 'grab';
});

canvas.addEventListener('pointerdown', (e) => {
  pointerDown = { x: e.clientX, y: e.clientY, t: performance.now() };
  controls.autoRotate = false;
  flying = false;
  userMoved = true;
});

canvas.addEventListener('pointerup', (e) => {
  if (!pointerDown) return;
  const dx = e.clientX - pointerDown.x;
  const dy = e.clientY - pointerDown.y;
  const moved = Math.hypot(dx, dy);
  const quick = performance.now() - pointerDown.t < 450;
  pointerDown = null;

  if (moved < 8 && quick) {
    const hit = pickPetal(e.clientX, e.clientY);
    if (hit >= 0) {
      if (focused === hit) unfocus();
      else focusPetal(hit);
    } else if (focused >= 0) {
      unfocus();
    }
  } else {
    idleTimer = 0;
  }
});

canvas.addEventListener('pointercancel', () => { pointerDown = null; });
canvas.addEventListener('wheel', () => {
  flying = false;
  idleTimer = 0;
}, { passive: true });

window.addEventListener('keydown', (e) => {
  if (e.key === 'Escape') unfocus();
  if (e.key === 'ArrowRight' || e.key === 'ArrowLeft') {
    const dir = e.key === 'ArrowRight' ? 1 : -1;
    const next = focused < 0 ? (dir > 0 ? 0 : WORDS.length - 1) : (focused + dir + WORDS.length) % WORDS.length;
    focusPetal(next);
  }
});

window.addEventListener('resize', () => {
  const w = window.innerWidth;
  const h = window.innerHeight;
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setSize(w, h);
  U.uPixel.value = renderer.getPixelRatio();
  if (focused >= 0) {
    focusPetal(focused); // reframe the word for the new shape
  } else if (!userMoved) {
    computeHome();
    goalPos.copy(HOME.pos);
    goalTarget.copy(HOME.target);
    goalUp.set(0, 1, 0);
    flying = true;
  }
});

/* ------------------------------------------------------------------ */
/*  Loop                                                               */
/* ------------------------------------------------------------------ */

const clock = new THREE.Clock();
let elapsed = 0;

function step(dt) {
  elapsed += dt;

  if (hoverDirty) {
    hoverDirty = false;
    hovered = pickPetal(hoverX, hoverY);
    canvas.style.cursor = hovered >= 0 ? 'pointer' : 'grab';
  }

  U.uTime.value = elapsed;
  U.uProgress.value = REDUCED ? 1 : clamp(elapsed / 2.6, 0, 1);

  // grow the bloom slightly with a slow breath
  const breath = 1 + Math.sin(elapsed * 0.85) * 0.012;
  const open = 0.94 + 0.06 * (1 - Math.cos(elapsed * 0.6)) * 0.5;
  flower.scale.setScalar(breath);
  flower.rotation.y = Math.sin(elapsed * 0.12) * 0.05;

  // per-petal highlight + dimming of everything else
  const dimK = 1 - Math.exp(-dt * 5);
  for (const p of petals) {
    const want = focused < 0 ? (hovered === p.index ? 0.55 : 0.0) : (focused === p.index ? 1.0 : 0.0);
    p.highlight += (want - p.highlight) * (1 - Math.exp(-dt * 6));
    p.material.uniforms.uHighlight.value = p.highlight;
    p.material.uniforms.uGrow.value = open;
    const wantDim = focused < 0 ? 1 : (focused === p.index ? 1 : 0.28);
    p.material.uniforms.uDim.value += (wantDim - p.material.uniforms.uDim.value) * dimK;
  }
  const quietWant = focused < 0 ? 1 : 0.32;
  for (const m of quietMats) {
    m.uniforms.uDim.value += (quietWant - m.uniforms.uDim.value) * dimK;
  }

  // camera glide
  if (flying) {
    const k = 1 - Math.exp(-dt * 5.5);
    camera.position.lerp(goalPos, k);
    controls.target.lerp(goalTarget, k);
    camera.up.lerp(goalUp, k).normalize();
    if (camera.position.distanceTo(goalPos) < 0.015 && controls.target.distanceTo(goalTarget) < 0.015) {
      flying = false;
    }
  }

  // resume the slow spin after the user lets go
  if (focused < 0 && !flying && !controls.autoRotate && !REDUCED && pointerDown === null) {
    idleTimer += dt;
    if (idleTimer > 2.5) {
      controls.autoRotate = true;
      idleTimer = 0;
    }
  } else {
    idleTimer = 0;
  }

  controls.update();
}

function frame() {
  const dt = Math.min(clock.getDelta(), 0.05);
  if (dt > 0) step(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}

/* ------------------------------------------------------------------ */
/*  Start once fonts are ready                                         */
/* ------------------------------------------------------------------ */

async function start() {
  try {
    await Promise.race([
      Promise.all([
        document.fonts.load('italic 600 180px "Cormorant Garamond"'),
        document.fonts.ready,
      ]),
      new Promise((r) => setTimeout(r, 1400)),
    ]);
  } catch (_) { /* fall back to Georgia */ }

  setFocusedUI();
  buildWorld();
  renderer.compile(scene, camera);
  clock.start();
  requestAnimationFrame(frame);

  requestAnimationFrame(() => {
    document.getElementById('loader').classList.add('is-done');
  });
}

// small hook used while tuning the scene
window.__bloom = {
  renderer,
  scene,
  camera,
  controls,
  petals,
  focusPetal,
  unfocus,
  pickPetal,
  advance(seconds = 3) {
    const n = Math.round(seconds * 60);
    for (let i = 0; i < n; i++) step(1 / 60);
  },
  snapshot(w = 960, type = 'image/jpeg', q = 0.82) {
    renderer.render(scene, camera);
    const src = renderer.domElement;
    const h = Math.round((src.height / src.width) * w);
    const cv = document.createElement('canvas');
    cv.width = w;
    cv.height = h;
    cv.getContext('2d').drawImage(src, 0, 0, w, h);
    return cv.toDataURL(type, q);
  },
};

start();
