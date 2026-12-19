// Probeszene: kleine Insel mit Wasser, Licht, Gras, einer Figur und einem Sportwagen.
// Wegwerf-Code zum Ausprobieren von Look und Leistung. Nicht Teil des Spiels.
import * as THREE from 'three';
import { Sky } from 'three/addons/objects/Sky.js';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';
import { mergeVertices } from 'three/addons/utils/BufferGeometryUtils.js';

const params = new URLSearchParams(location.search);
const LOW = params.has('low');

// ---------- Zufall und Rauschen (fester Startwert, damit die Insel immer gleich aussieht) ----------
function mulberry(a) {
  return () => {
    a |= 0; a = a + 0x6D2B79F5 | 0;
    let t = Math.imul(a ^ a >>> 15, 1 | a);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
}
const rnd = mulberry(7);
function hash(x, y) {
  const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453;
  return s - Math.floor(s);
}
function noise(x, y) {
  const ix = Math.floor(x), iy = Math.floor(y), fx = x - ix, fy = y - iy;
  const ux = fx * fx * (3 - 2 * fx), uy = fy * fy * (3 - 2 * fy);
  const a = hash(ix, iy), b = hash(ix + 1, iy), c = hash(ix, iy + 1), d = hash(ix + 1, iy + 1);
  return a + (b - a) * ux + (c - a) * uy + (a - b - c + d) * ux * uy;
}
function fbm(x, y) {
  let v = 0, amp = .5;
  for (let i = 0; i < 4; i++) { v += amp * noise(x, y); x *= 2.03; y *= 2.03; amp *= .5; }
  return v;
}
const smooth = (a, b, x) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };

// ---------- Inselform ----------
const R = 36;
function height(x, z) {
  const warp = (fbm(x * .018 + 3.1, z * .018 - 1.7) - .5) * 26;
  const s = R - (Math.hypot(x, z) + warp);
  let h;
  if (s > 0) {
    const hills = 1.2 + fbm(x * .045 + 9, z * .045) * 4.5;
    h = .35 + s * .05 + smooth(4, 22, s) * hills;
  } else {
    h = .35 + s * .2;
  }
  return Math.max(h, -6);
}
function slope(x, z) {
  const e = .5;
  return Math.hypot(height(x + e, z) - height(x - e, z), height(x, z + e) - height(x, z - e)) / (2 * e);
}

// ---------- Renderer ----------
const renderer = new THREE.WebGLRenderer({ antialias: false, powerPreference: 'high-performance' });
let dpr = Math.min(window.devicePixelRatio || 1, LOW ? 1 : 1.5);
renderer.setPixelRatio(dpr);
renderer.setSize(innerWidth, innerHeight);
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = .56;
renderer.info.autoReset = false;
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFShadowMap;
document.body.prepend(renderer.domElement);

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(55, innerWidth / innerHeight, .1, 2500);

// ---------- Himmel und Sonne ----------
const sunDir = new THREE.Vector3().setFromSphericalCoords(1, THREE.MathUtils.degToRad(90 - 24), THREE.MathUtils.degToRad(215));
const sky = new Sky();
sky.scale.setScalar(2000);
Object.assign(sky.material.uniforms.turbidity, { value: 3.2 });
sky.material.uniforms.rayleigh.value = 1.4;
sky.material.uniforms.mieCoefficient.value = .004;
sky.material.uniforms.mieDirectionalG.value = .82;
sky.material.uniforms.sunPosition.value.copy(sunDir).multiplyScalar(450000);

// Himmel einmal in eine Würfeltextur rendern: Spiegelung im Wasser und Glanz am Auto
const cubeRT = new THREE.WebGLCubeRenderTarget(256, { type: THREE.HalfFloatType });
const cubeScene = new THREE.Scene();
cubeScene.add(sky);
new THREE.CubeCamera(1, 3000, cubeRT).update(renderer, cubeScene);
scene.add(sky);
const pmrem = new THREE.PMREMGenerator(renderer);
scene.environment = pmrem.fromCubemap(cubeRT.texture).texture;
scene.environmentIntensity = .45;

const fogColor = new THREE.Color('#bfd9ea');
scene.fog = new THREE.Fog(fogColor, 90, 420);

const sun = new THREE.DirectionalLight('#fff1dc', 2.4);
sun.castShadow = true;
sun.shadow.mapSize.set(LOW ? 1024 : 2048, LOW ? 1024 : 2048);
Object.assign(sun.shadow.camera, { left: -26, right: 26, top: 26, bottom: -26, near: 1, far: 140 });
sun.shadow.bias = -.0004;
sun.shadow.normalBias = .04;
sun.shadow.radius = 4;
scene.add(sun, sun.target);
scene.add(new THREE.HemisphereLight('#cfe8ff', '#6d7f4a', .35));

// ---------- Gelände ----------
const SIZE = 240, SEG = LOW ? 160 : 240;
const tGeo = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG);
tGeo.rotateX(-Math.PI / 2);
const tPos = tGeo.attributes.position, tCol = new Float32Array(tPos.count * 3);
const cSand = new THREE.Color('#f4d49a'), cWet = new THREE.Color('#c9a56e'), cDeep = new THREE.Color('#9c8f6c');
const cGrass = new THREE.Color('#4a8a2c'), cGrass2 = new THREE.Color('#6da23a'), cRock = new THREE.Color('#8b8478'), c = new THREE.Color();
for (let i = 0; i < tPos.count; i++) {
  const x = tPos.getX(i), z = tPos.getZ(i), h = height(x, z);
  tPos.setY(i, h);
  if (h < .15) c.copy(cWet).lerp(cDeep, smooth(.1, -3, h));
  else if (h < 1.0) c.copy(cSand).lerp(cWet, smooth(.6, .2, h));
  else {
    c.copy(cGrass).lerp(cGrass2, fbm(x * .08, z * .08));
    c.lerp(cSand, smooth(1.35, 1.0, h));
    c.lerp(cRock, smooth(.55, .9, slope(x, z)));
  }
  tCol.set([c.r, c.g, c.b], i * 3);
}
tGeo.setAttribute('color', new THREE.BufferAttribute(tCol, 3));
tGeo.computeVertexNormals();
const shared = { uTime: { value: 0 } };
const tMat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: .95 });
// Lichtflecken (Kaustik) auf dem Sand unter Wasser
tMat.onBeforeCompile = (sh) => {
  sh.uniforms.uTime = shared.uTime;
  sh.vertexShader = sh.vertexShader
    .replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
    .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
  sh.fragmentShader = sh.fragmentShader
    .replace('#include <common>', `#include <common>
varying vec3 vWP; uniform float uTime;
float caustic(vec2 p, float t){
  vec2 q = p * .55; float c = 0.;
  for(int i = 0; i < 3; i++){
    q += vec2(sin(q.y * 1.3 + t * .9), cos(q.x * 1.1 - t * .7)) * .55;
    c += 1. / (1. + 10. * abs(sin(q.x) * sin(q.y)));
    q *= 1.7;
  }
  return pow(c / 3., 2.5) * 4.;
}`)
    .replace('#include <opaque_fragment>', `
if (vWP.y < .1) {
  float d = clamp(.1 - vWP.y, 0., 6.);
  float k = smoothstep(0., .4, d) * exp(-d * .35);
  outgoingLight += vec3(.75, .95, 1.) * caustic(vWP.xz, uTime) * .22 * k;
  outgoingLight *= mix(vec3(1.), vec3(.45, .75, .8), smoothstep(0., 3.5, d));
}
#include <opaque_fragment>`);
};
const terrain = new THREE.Mesh(tGeo, tMat);
terrain.receiveShadow = true;
scene.add(terrain);

// Höhenkarte für das Wasser (wie tief ist es hier?)
const HM = 256, hData = new Uint8Array(HM * HM);
for (let j = 0; j < HM; j++) for (let i = 0; i < HM; i++) {
  const x = (i / (HM - 1) - .5) * SIZE, z = (j / (HM - 1) - .5) * SIZE;
  hData[j * HM + i] = Math.round((Math.min(6, Math.max(-6, height(x, z))) + 6) / 12 * 255);
}
const hTex = new THREE.DataTexture(hData, HM, HM, THREE.RedFormat, THREE.UnsignedByteType);
hTex.magFilter = hTex.minFilter = THREE.LinearFilter;
hTex.needsUpdate = true;

// ---------- Wasser ----------
const waves = [[.9, .16, 28, 1.0], [-.3, .11, 16, 1.0], [.4, .07, 9, -.7], [-.8, .05, 5.5, .4]];
const wGeo = new THREE.PlaneGeometry(1400, 1400, LOW ? 160 : 260, LOW ? 160 : 260);
wGeo.rotateX(-Math.PI / 2);
// Feineres Netz in der Mitte: Punkte zur Mitte hin zusammenziehen
{
  const p = wGeo.attributes.position;
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), r = Math.hypot(x, z) / 700;
    const k = r > 0 ? Math.pow(r, 2.2) / r : 0;
    p.setXYZ(i, x * k, 0, z * k);
  }
}
const waveGLSL = waves.map(([dx, a, l, dz], i) => `W(p, vec2(${dx.toFixed(2)}, ${dz.toFixed(2)}), ${a.toFixed(3)}, ${l.toFixed(1)}, pos, tb, bt);`).join('\n    ');
const wMat = new THREE.ShaderMaterial({
  transparent: true,
  uniforms: {
    uTime: shared.uTime,
    uEnv: { value: cubeRT.texture },
    uHeight: { value: hTex },
    uSun: { value: sunDir },
    uSunCol: { value: new THREE.Color('#fff4dd') },
    uDeep: { value: new THREE.Color('#0f5e7a') },
    uShallow: { value: new THREE.Color('#3fd2c7') },
    uFog: { value: fogColor },
    uFogNear: { value: 90 }, uFogFar: { value: 420 },
  },
  vertexShader: `
uniform float uTime;
varying vec3 vW; varying vec3 vN;
void W(vec2 p, vec2 dir, float amp, float len, inout vec3 pos, inout vec3 tb, inout vec3 bt){
  vec2 d = normalize(dir); float k = 6.2831 / len; float c = sqrt(9.8 / k);
  float f = k * (dot(d, p) - c * uTime * .6); float q = .5;
  pos.x += q * amp * d.x * cos(f); pos.z += q * amp * d.y * cos(f); pos.y += amp * sin(f);
  tb += vec3(-q * d.x * d.x * amp * k * sin(f), d.x * amp * k * cos(f), -q * d.x * d.y * amp * k * sin(f));
  bt += vec3(-q * d.x * d.y * amp * k * sin(f), d.y * amp * k * cos(f), -q * d.y * d.y * amp * k * sin(f));
}
void main(){
  vec3 w = (modelMatrix * vec4(position, 1.)).xyz;
  vec2 p = w.xz; vec3 pos = w; vec3 tb = vec3(1., 0., 0.); vec3 bt = vec3(0., 0., 1.);
  float fade = 1. - smoothstep(120., 400., length(p - cameraPosition.xz));
  vec3 base = pos;
  ${waveGLSL}
  pos = mix(base, pos, fade);
  vN = normalize(mix(vec3(0., 1., 0.), normalize(cross(bt, tb)), fade));
  vW = pos;
  gl_Position = projectionMatrix * viewMatrix * vec4(pos, 1.);
}`,
  fragmentShader: `
uniform float uTime; uniform samplerCube uEnv; uniform sampler2D uHeight;
uniform vec3 uSun, uSunCol, uDeep, uShallow, uFog; uniform float uFogNear, uFogFar;
varying vec3 vW; varying vec3 vN;
float h2(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }
float n2(vec2 p){ vec2 i = floor(p), f = fract(p); vec2 u = f * f * (3. - 2. * f);
  return mix(mix(h2(i), h2(i + vec2(1, 0)), u.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), u.x), u.y); }
void main(){
  float t = uTime;
  vec2 g = vW.xz;
  // feine Kräuselung
  float e = .15;
  float a1 = n2(g * 1.3 + vec2(t * .35, t * .2)) + .5 * n2(g * 3.1 - vec2(t * .5, -t * .3));
  float ax = n2((g + vec2(e, 0.)) * 1.3 + vec2(t * .35, t * .2)) + .5 * n2((g + vec2(e, 0.)) * 3.1 - vec2(t * .5, -t * .3));
  float az = n2((g + vec2(0., e)) * 1.3 + vec2(t * .35, t * .2)) + .5 * n2((g + vec2(0., e)) * 3.1 - vec2(t * .5, -t * .3));
  vec3 N = normalize(vN + vec3(a1 - ax, 0., a1 - az) * .9);
  vec3 V = normalize(cameraPosition - vW);
  float dist = length(cameraPosition - vW);
  N = normalize(mix(N, vec3(0., 1., 0.), smoothstep(60., 300., dist) * .8));

  float ground = texture2D(uHeight, g / ${SIZE}.0 + .5).r * 12. - 6.;
  float depth = max(vW.y - ground, 0.);
  float NV = max(dot(N, V), 0.);
  float fres = .02 + .98 * pow(1. - NV, 5.);
  vec3 Rf = reflect(-V, N); Rf.y = abs(Rf.y);
  vec3 refl = textureCube(uEnv, Rf).rgb;
  vec3 body = mix(uShallow, uDeep, 1. - exp(-depth * .38));
  body *= .55 + .45 * max(dot(N, uSun), 0.);
  body += uShallow * .25 * pow(max(dot(-V, uSun) * .5 + .5, 0.), 4.) * (1. - exp(-depth));
  vec3 col = mix(body, refl, clamp(fres, 0., .85));
  float spec = pow(max(dot(Rf, uSun), 0.), 900.) * 14. + pow(max(dot(Rf, uSun), 0.), 90.) * .5;
  col += uSunCol * spec;

  // Schaum am Ufer: Bänder, die Richtung Strand laufen
  float fn = n2(g * 2.2 + t * .25) * .6 + n2(g * 6. - t * .4) * .4;
  float band = smoothstep(.55, .95, sin(depth * 7. + t * 1.6 + fn * 2.));
  float shore = 1. - smoothstep(.05, 1.3, depth);
  float edge = 1. - smoothstep(0., .22, depth);
  float foam = clamp(edge * smoothstep(.25, .6, fn + .3) + band * shore * smoothstep(.45, .75, fn), 0., 1.);
  col = mix(col, vec3(.92, .96, 1.), foam * .75);

  float alpha = clamp(smoothstep(0., .9, depth) * .85 + fres * .3, 0., 1.);
  alpha = max(alpha, foam * .95);
  float fog = smoothstep(uFogNear, uFogFar, dist);
  col = mix(col, uFog, fog);
  gl_FragColor = vec4(col, mix(alpha, 1., fog));
}`,
});
const water = new THREE.Mesh(wGeo, wMat);
water.renderOrder = 2;
scene.add(water);

// ---------- Pflanzen und Steine ----------
const colliders = [];
function displace(geo, amt, seed) {
  geo.deleteAttribute('normal'); geo.deleteAttribute('uv');
  geo = mergeVertices(geo);
  const p = geo.attributes.position, v = new THREE.Vector3();
  for (let i = 0; i < p.count; i++) {
    v.fromBufferAttribute(p, i);
    const n = noise(v.x * 1.7 + seed, v.y * 1.7 + v.z * 1.3) - .5;
    v.multiplyScalar(1 + n * amt);
    p.setXYZ(i, v.x, v.y, v.z);
  }
  geo.computeVertexNormals();
  return geo;
}
const barkMat = new THREE.MeshStandardMaterial({ color: '#7a5636', roughness: .9 });
const leafMats = ['#3d7f2c', '#4c9235', '#336f28'].map(col => new THREE.MeshStandardMaterial({ color: col, roughness: .8 }));
const palmLeafMat = new THREE.MeshStandardMaterial({ color: '#5aa83c', roughness: .7, side: THREE.DoubleSide });
const rockMat = new THREE.MeshStandardMaterial({ color: '#9b958a', roughness: .9 });
const sway = [];

function roundTree(x, z, s) {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(new THREE.CylinderGeometry(.16 * s, .3 * s, 2.4 * s, 8), barkMat);
  trunk.position.y = 1.2 * s;
  g.add(trunk);
  const crown = new THREE.Group();
  crown.position.y = 2.4 * s;
  const n = 4 + Math.floor(rnd() * 3);
  for (let i = 0; i < n; i++) {
    const r = (.9 + rnd() * .7) * s;
    const m = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(r, 3), .35, rnd() * 50), leafMats[i % 3]);
    const a = rnd() * Math.PI * 2;
    m.position.set(Math.cos(a) * .7 * s, .6 * s + rnd() * 1.1 * s, Math.sin(a) * .7 * s);
    crown.add(m);
  }
  g.add(crown);
  g.position.set(x, height(x, z) - .1, z);
  g.rotation.y = rnd() * 6;
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  sway.push({ o: crown, ph: rnd() * 6, amt: .025 });
  colliders.push({ x, z, r: .5 * s });
}

function palm(x, z, s) {
  const g = new THREE.Group();
  const lean = new THREE.Vector3(rnd() - .5, 0, rnd() - .5).normalize();
  const pts = [];
  for (let i = 0; i <= 8; i++) {
    const t = i / 8;
    pts.push(new THREE.Vector3(lean.x * t * t * 1.6 * s, t * 5 * s, lean.z * t * t * 1.6 * s));
  }
  const curve = new THREE.CatmullRomCurve3(pts);
  const trunkGeo = new THREE.TubeGeometry(curve, 16, .17 * s, 8);
  g.add(new THREE.Mesh(trunkGeo, barkMat));
  const top = new THREE.Group();
  top.position.copy(pts[8]);
  for (let i = 0; i < 9; i++) {
    const leaf = new THREE.PlaneGeometry(.9 * s, 3.4 * s, 2, 10);
    const p = leaf.attributes.position;
    for (let k = 0; k < p.count; k++) {
      const yy = p.getY(k) + 1.7 * s, xx = p.getX(k);
      const t = yy / (3.4 * s);
      p.setXYZ(k, xx * (1 - t * .8), yy, -t * t * 1.8 * s + Math.abs(xx) * .4);
    }
    leaf.computeVertexNormals();
    leaf.rotateX(-Math.PI / 2 + .55);
    const m = new THREE.Mesh(leaf, palmLeafMat);
    m.rotation.y = i / 9 * Math.PI * 2 + rnd() * .3;
    top.add(m);
  }
  g.add(top);
  g.position.set(x, height(x, z) - .1, z);
  g.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
  scene.add(g);
  sway.push({ o: top, ph: rnd() * 6, amt: .05 });
  colliders.push({ x, z, r: .35 });
}

function rock(x, z, s) {
  const m = new THREE.Mesh(displace(new THREE.IcosahedronGeometry(s, 2), .5, rnd() * 40), rockMat);
  m.scale.y = .6;
  m.position.set(x, height(x, z) + s * .1, z);
  m.rotation.set(rnd(), rnd() * 6, rnd());
  m.castShadow = m.receiveShadow = true;
  scene.add(m);
  colliders.push({ x, z, r: s * .9 });
}

// Steg: vom Strand ins Meer, in Richtung Sonne
const dockDir = new THREE.Vector2(Math.cos(.35), Math.sin(.35));
let dockStart = 0;
for (let r = 10; r < 80; r += .25) if (height(dockDir.x * r, dockDir.y * r) < .75) { dockStart = r - 2; break; }
const dock = new THREE.Group();
{
  const wood = new THREE.MeshStandardMaterial({ color: '#a77a4f', roughness: .85 });
  const len = 16, y = .9;
  for (let i = 0; i < len / .5; i++) {
    const plank = new THREE.Mesh(new THREE.BoxGeometry(.46, .08, 2.4), wood);
    plank.position.set(i * .5, y + (rnd() - .5) * .02, 0);
    plank.rotation.x = (rnd() - .5) * .02;
    dock.add(plank);
  }
  for (let i = 0; i <= len; i += 2.5) for (const sz of [-1.1, 1.1]) {
    const post = new THREE.Mesh(new THREE.CylinderGeometry(.11, .13, 4, 8), wood);
    post.position.set(i, y - 1.9, sz);
    dock.add(post);
  }
  dock.traverse(o => { if (o.isMesh) { o.castShadow = o.receiveShadow = true; } });
  dock.position.set(dockDir.x * dockStart, 0, dockDir.y * dockStart);
  dock.rotation.y = -Math.atan2(dockDir.y, dockDir.x);
  scene.add(dock);
}
function onDock(x, z) {
  const lx = x - dock.position.x, lz = z - dock.position.z;
  const along = lx * dockDir.x + lz * dockDir.y, side = -lx * dockDir.y + lz * dockDir.x;
  return along > -1 && along < 16 && Math.abs(side) < 1.15;
}

// Bäume, Palmen, Steine verteilen
for (let i = 0; i < 400 && colliders.length < (LOW ? 40 : 70); i++) {
  const a = rnd() * Math.PI * 2, r = rnd() * 40;
  const x = Math.cos(a) * r, z = Math.sin(a) * r, h = height(x, z);
  if (onDock(x, z) || Math.hypot(x - dockDir.x * (dockStart - 5), z - dockDir.y * (dockStart - 5)) < 7) continue;
  if (colliders.some(o => Math.hypot(o.x - x, o.z - z) < 3.2)) continue;
  if (h > 1.6 && slope(x, z) < .5) roundTree(x, z, .8 + rnd() * .5);
  else if (h > .7 && h < 1.6) palm(x, z, .85 + rnd() * .3);
  else if (h > .2 && rnd() < .3) rock(x, z, .4 + rnd() * .6);
}

// ---------- Gras ----------
{
  const blade = new THREE.BufferGeometry();
  const bw = .035, bh = .34;
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-bw, 0, 0, bw, 0, 0, -bw * .7, bh * .4, 0, bw * .7, bh * .4, 0, -bw * .35, bh * .75, 0, bw * .35, bh * .75, 0, 0, bh, 0], 3));
  blade.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, .4, 1, .4, 0, .75, 1, .75, .5, 1], 2));
  blade.setIndex([0, 1, 2, 1, 3, 2, 2, 3, 4, 3, 5, 4, 4, 5, 6]);
  const N = LOW ? 50000 : 120000;
  const gMat = new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    uniforms: { uTime: shared.uTime, uSun: { value: sunDir }, uBase: { value: new THREE.Color('#2f5e1c') }, uTip: { value: new THREE.Color('#8fbf45') }, uFog: { value: fogColor } },
    vertexShader: `
uniform float uTime; varying float vH; varying vec3 vW;
void main(){
  vH = uv.y;
  vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.);
  float wind = sin(uTime * 1.6 + w.x * .22 + w.z * .15) * .6 + sin(uTime * 3.3 + w.x * .9) * .2;
  w.x += wind * .2 * vH * vH; w.z += wind * .1 * vH * vH;
  vW = w.xyz;
  gl_Position = projectionMatrix * viewMatrix * w;
}`,
    fragmentShader: `
uniform vec3 uBase, uTip, uSun, uFog; varying float vH; varying vec3 vW;
void main(){
  float v = .85 + .3 * sin(vW.x * .3 + sin(vW.z * .25) * 2.);
  vec3 col = mix(uBase, uTip, vH) * v;
  col *= .5 + .5 * max(uSun.y, 0.);
  float fog = smoothstep(90., 420., length(cameraPosition - vW));
  gl_FragColor = vec4(mix(col, uFog, fog), 1.);
}`,
  });
  const grass = new THREE.InstancedMesh(blade, gMat, N);
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), sc = new THREE.Vector3(), p = new THREE.Vector3();
  let n = 0;
  for (let tries = 0; tries < N * 6 && n < N; tries++) {
    const x = (rnd() - .5) * 2 * (R + 10), z = (rnd() - .5) * 2 * (R + 10), h = height(x, z);
    if (h < 1.25 || slope(x, z) > .6 || fbm(x * .15, z * .15) < .28) continue;
    e.set((rnd() - .5) * .3, rnd() * Math.PI, (rnd() - .5) * .3);
    q.setFromEuler(e);
    const s = .7 + rnd() * .7;
    const edge = smooth(1.25, 1.9, h);
    sc.set(s, s * (.7 + rnd() * .6) * (.25 + .75 * edge), s);
    p.set(x, h - .03, z);
    m.compose(p, q, sc);
    grass.setMatrixAt(n++, m);
  }
  grass.count = n;
  grass.frustumCulled = false;
  scene.add(grass);
}

// ---------- Wolken ----------
{
  const cloudMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 1, emissive: '#9fb7cc', emissiveIntensity: .2, fog: false });
  for (let i = 0; i < 9; i++) {
    const g = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const b = new THREE.Mesh(new THREE.IcosahedronGeometry(8 + rnd() * 8, 2), cloudMat);
      b.position.set((k - 3) * 9 + rnd() * 5, rnd() * 5, rnd() * 8);
      b.scale.y = .6;
      g.add(b);
    }
    const a = rnd() * Math.PI * 2, r = 380 + rnd() * 250;
    g.position.set(Math.cos(a) * r, 90 + rnd() * 60, Math.sin(a) * r);
    g.lookAt(0, g.position.y, 0);
    scene.add(g);
  }
}

// ---------- Figur und Auto ----------
const startA = Math.atan2(dockDir.y, dockDir.x) + .5;
const player = { pos: new THREE.Vector3(Math.cos(startA - .35) * (dockStart - 1), 0, Math.sin(startA - .35) * (dockStart - 1)), yaw: 0, speed: 0, mesh: null, bones: null, walk: 0 };
const car = { pos: new THREE.Vector3(), yaw: 0, speed: 0, mesh: null, wheels: [] };
{
  // Flache Stelle am Strand neben dem Steg suchen, Auto parallel zum Ufer
  const a0 = Math.atan2(dockDir.y, dockDir.x);
  let best = null;
  for (let a = a0 - .5; a < a0 - .12; a += .02) for (let r = 15; r < 60; r += .5) {
    const x = Math.cos(a) * r, z = Math.sin(a) * r, h = height(x, z);
    if (h > .9 && h < 1.3) { const sl = slope(x, z); if (!best || sl < best.sl) best = { x, z, a, sl }; break; }
  }
  car.pos.set(best.x, 0, best.z);
  car.yaw = best.a - Math.PI / 2 + Math.PI;
}
let driving = false;

const loader = new GLTFLoader();
function fitModel(root, size, axis) {
  const box = new THREE.Box3().setFromObject(root), dim = box.getSize(new THREE.Vector3());
  const s = size / dim[axis];
  root.scale.multiplyScalar(s);
  const box2 = new THREE.Box3().setFromObject(root), ctr = box2.getCenter(new THREE.Vector3());
  root.position.x -= ctr.x; root.position.z -= ctr.z; root.position.y -= box2.min.y;
  root.traverse(o => { if (o.isMesh) { o.castShadow = true; o.receiveShadow = true; } });
}
function placeholderKid() {
  const g = new THREE.Group();
  const body = new THREE.Mesh(new THREE.CapsuleGeometry(.22, .5, 6, 12), new THREE.MeshStandardMaterial({ color: '#f5c518', roughness: .6 }));
  body.position.y = .55;
  const head = new THREE.Mesh(new THREE.SphereGeometry(.2, 20, 14), new THREE.MeshStandardMaterial({ color: '#f1c7a0', roughness: .7 }));
  head.position.y = 1.0;
  g.add(body, head);
  g.traverse(o => { if (o.isMesh) o.castShadow = true; });
  return g;
}
const kidHolder = new THREE.Group(), carHolder = new THREE.Group();
scene.add(kidHolder, carHolder);
const MODEL_KID = params.get('kid') || './models/kind-laufen.glb';
const MODEL_IDLE = params.get('idle') || './models/kind-stehen.glb';
const MODEL_CAR = params.get('car') || './models/auto.glb';
const CAR_TURN = parseFloat(params.get('carturn') || '0');
const KID_TURN = parseFloat(params.get('kidturn') || '0');

const loads = [
  Promise.all([loader.loadAsync(MODEL_KID), loader.loadAsync(MODEL_IDLE).catch(() => null)]).then(([gltf, idle]) => {
    const root = gltf.scene;
    fitModel(root, 1.15, 'y');
    root.rotation.y = KID_TURN;
    kidHolder.add(root);
    player.mesh = root;
    if (gltf.animations.length) {
      player.mixer = new THREE.AnimationMixer(root);
      player.walkAct = player.mixer.clipAction(gltf.animations[0]);
      player.walkAct.play();
      if (idle && idle.animations.length) {
        player.idleAct = player.mixer.clipAction(idle.animations[0]);
        player.idleAct.play();
      }
    }
  }).catch(err => { console.warn('Figur fehlt, Platzhalter', err); kidHolder.add(placeholderKid()); }),
  loader.loadAsync(MODEL_CAR).then(gltf => {
    const root = gltf.scene;
    const inner = new THREE.Group();
    inner.add(root);
    root.rotation.y = CAR_TURN;
    fitModel(inner, 4.3, 'x');
    root.traverse(o => { if (o.isMesh && o.material) { o.material.envMapIntensity = 1.2; } });
    carHolder.add(inner);
    car.mesh = inner;
  }).catch(err => {
    console.warn('Auto fehlt, Platzhalter', err);
    const m = new THREE.Mesh(new THREE.BoxGeometry(4.2, 1.1, 1.9), new THREE.MeshPhysicalMaterial({ color: '#d0101c', roughness: .25, clearcoat: 1 }));
    m.position.y = .7; m.castShadow = true;
    carHolder.add(m);
  }),
];

// ---------- Eingabe ----------
const input = { x: 0, y: 0 };
const keys = {};
addEventListener('keydown', e => { keys[e.code] = true; if (e.code === 'Space') act.click(); });
addEventListener('keyup', e => { keys[e.code] = false; });
const stick = document.getElementById('stick'), knob = document.getElementById('knob'), act = document.getElementById('act');
let stickId = null;
stick.addEventListener('pointerdown', e => { stickId = e.pointerId; stick.setPointerCapture(e.pointerId); moveStick(e); });
stick.addEventListener('pointermove', e => { if (e.pointerId === stickId) moveStick(e); });
const endStick = e => { if (e.pointerId === stickId) { stickId = null; input.x = input.y = 0; knob.style.transform = ''; } };
stick.addEventListener('pointerup', endStick);
stick.addEventListener('pointercancel', endStick);
function moveStick(e) {
  const r = stick.getBoundingClientRect();
  let dx = (e.clientX - r.left - r.width / 2) / (r.width / 2), dy = (e.clientY - r.top - r.height / 2) / (r.height / 2);
  const l = Math.hypot(dx, dy);
  if (l > 1) { dx /= l; dy /= l; }
  input.x = dx; input.y = -dy;
  knob.style.transform = `translate(${dx * 45}px, ${dy * 45}px)`;
}
// Kamera drehen: auf dem Bild wischen
const cam = { yaw: startA + Math.PI * .5, pitch: .35, dist: 7.5 };
let drag = null;
renderer.domElement.addEventListener('pointerdown', e => { drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; startAudio(); });
addEventListener('pointermove', e => {
  if (!drag || e.pointerId !== drag.id) return;
  cam.yaw -= (e.clientX - drag.x) * .006;
  cam.pitch = Math.min(1.2, Math.max(.05, cam.pitch + (e.clientY - drag.y) * .004));
  drag.x = e.clientX; drag.y = e.clientY;
});
addEventListener('pointerup', e => { if (drag && e.pointerId === drag.id) drag = null; });
addEventListener('wheel', e => { cam.dist = Math.min(18, Math.max(3, cam.dist + e.deltaY * .01)); });
stick.addEventListener('pointerdown', startAudio);
act.addEventListener('click', () => {
  startAudio();
  driving = !driving;
  if (!driving) {
    player.pos.set(car.pos.x + Math.cos(car.yaw) * 1.8, 0, car.pos.z - Math.sin(car.yaw) * 1.8);
    car.speed = 0;
  }
  kidHolder.visible = !driving;
  cam.dist = driving ? 10 : 6.5;
});

// ---------- Meeresrauschen (gefiltertes Rauschen, kein Dateidownload) ----------
let audio = null;
function startAudio() {
  if (audio) return;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  audio = new Ctx();
  const len = audio.sampleRate * 4, buf = audio.createBuffer(1, len, audio.sampleRate), d = buf.getChannelData(0);
  let last = 0;
  for (let i = 0; i < len; i++) { last = (last + .02 * (Math.random() * 2 - 1)) / 1.02; d[i] = last * 3.5; }
  const src = audio.createBufferSource(); src.buffer = buf; src.loop = true;
  const lp = audio.createBiquadFilter(); lp.type = 'lowpass'; lp.frequency.value = 700;
  const gain = audio.createGain(); gain.gain.value = .25;
  const lfo = audio.createOscillator(); lfo.frequency.value = .12;
  const lfoGain = audio.createGain(); lfoGain.gain.value = .18;
  lfo.connect(lfoGain).connect(gain.gain);
  src.connect(lp).connect(gain).connect(audio.destination);
  src.start(); lfo.start();
}

// ---------- Nachbearbeitung ----------
const rt = new THREE.WebGLRenderTarget(innerWidth * dpr, innerHeight * dpr, { type: THREE.HalfFloatType, samples: LOW ? 0 : 4 });
const composer = new EffectComposer(renderer, rt);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(innerWidth / 2, innerHeight / 2), .12, .4, 1.6);
if (!LOW) composer.addPass(bloom);
composer.addPass(new OutputPass());
function resize() {
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
  renderer.setPixelRatio(dpr);
  renderer.setSize(innerWidth, innerHeight);
  composer.setPixelRatio(dpr);
  composer.setSize(innerWidth, innerHeight);
}
addEventListener('resize', resize);

// ---------- Bewegung ----------
function walkable(x, z) { return height(x, z) > .15 || onDock(x, z); }
function groundY(x, z) { return onDock(x, z) ? Math.max(.94, height(x, z)) : height(x, z); }
function pushOut(p, rad) {
  for (const o of colliders) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), m = o.r + rad;
    if (d < m && d > 1e-4) { p.x = o.x + dx / d * m; p.z = o.z + dz / d * m; }
  }
}
const tmp = new THREE.Vector3();
function animateKid(dt) {
  if (!player.mixer) return;
  const w = Math.min(1, player.speed / 1.2);
  player.walkAct.setEffectiveWeight(player.idleAct ? w : 1);
  player.walkAct.setEffectiveTimeScale(Math.max(.4, player.speed / 2.2));
  if (player.idleAct) player.idleAct.setEffectiveWeight(1 - w);
  player.mixer.update(dt);
}

function update(dt, t) {
  shared.uTime.value = t;
  let ix = input.x, iy = input.y;
  if (keys.KeyW || keys.ArrowUp) iy = 1;
  if (keys.KeyS || keys.ArrowDown) iy = -1;
  if (keys.KeyA || keys.ArrowLeft) ix = -1;
  if (keys.KeyD || keys.ArrowRight) ix = 1;

  if (!driving) {
    const fwd = new THREE.Vector3(-Math.sin(cam.yaw), 0, -Math.cos(cam.yaw));
    const right = new THREE.Vector3(-fwd.z, 0, fwd.x);
    const want = fwd.multiplyScalar(iy).add(right.multiplyScalar(ix));
    const mag = Math.min(1, want.length());
    const target = mag * 2.6;
    player.speed += (target - player.speed) * Math.min(1, dt * 8);
    if (mag > .05) {
      const yaw = Math.atan2(want.x, want.z);
      let d = yaw - player.yaw; d = Math.atan2(Math.sin(d), Math.cos(d));
      player.yaw += d * Math.min(1, dt * 10);
    }
    const step = new THREE.Vector3(Math.sin(player.yaw), 0, Math.cos(player.yaw)).multiplyScalar(player.speed * dt);
    const nx = player.pos.x + step.x, nz = player.pos.z + step.z;
    if (walkable(nx, nz)) { player.pos.x = nx; player.pos.z = nz; }
    pushOut(player.pos, .3);
    if (Math.hypot(player.pos.x - car.pos.x, player.pos.z - car.pos.z) < 2.4) {
      const dx = player.pos.x - car.pos.x, dz = player.pos.z - car.pos.z, d = Math.hypot(dx, dz);
      if (d < 1.6) { player.pos.x = car.pos.x + dx / d * 1.6; player.pos.z = car.pos.z + dz / d * 1.6; }
    }
    player.pos.y += (groundY(player.pos.x, player.pos.z) - player.pos.y) * Math.min(1, dt * 15);
    kidHolder.position.copy(player.pos);
    kidHolder.rotation.y = player.yaw;
    animateKid(dt);
    act.style.display = Math.hypot(player.pos.x - car.pos.x, player.pos.z - car.pos.z) < 3.4 ? 'block' : 'none';
    act.textContent = 'Einsteigen';
  } else {
    const target = iy * 14;
    car.speed += (target - car.speed) * Math.min(1, dt * (iy ? 2 : 2.5));
    car.yaw -= ix * dt * 1.6 * Math.min(1, Math.abs(car.speed) / 4) * Math.sign(car.speed || 1);
    const nx = car.pos.x + Math.cos(car.yaw) * car.speed * dt, nz = car.pos.z - Math.sin(car.yaw) * car.speed * dt;
    if (height(nx, nz) > .3 && !onDock(nx, nz)) { car.pos.x = nx; car.pos.z = nz; } else car.speed *= -.2;
    act.style.display = 'block';
    act.textContent = 'Aussteigen';
  }
  // Auto auf das Gelände legen
  {
    const h = height(car.pos.x, car.pos.z);
    car.pos.y = h;
    const fx = Math.cos(car.yaw), fz = -Math.sin(car.yaw);
    const pitch = Math.atan2(height(car.pos.x + fx * 1.8, car.pos.z + fz * 1.8) - height(car.pos.x - fx * 1.8, car.pos.z - fz * 1.8), 3.6);
    const roll = Math.atan2(height(car.pos.x - fz * .9, car.pos.z + fx * .9) - height(car.pos.x + fz * .9, car.pos.z - fx * .9), 1.8);
    carHolder.position.copy(car.pos);
    carHolder.rotation.set(0, 0, 0);
    carHolder.rotateY(car.yaw);
    carHolder.rotateZ(pitch);
    carHolder.rotateX(roll);
  }
  for (const s of sway) {
    s.o.rotation.z = Math.sin(t * 1.3 + s.ph) * s.amt;
    s.o.rotation.x = Math.sin(t * 1.1 + s.ph * 1.7) * s.amt * .6;
  }

  // Kamera folgt
  const focus = driving ? car.pos : player.pos;
  if (driving && !drag) {
    let d = (car.yaw + Math.PI / 2 - Math.PI) - cam.yaw;
    d = Math.atan2(Math.sin(d), Math.cos(d));
    cam.yaw += d * Math.min(1, dt * 2) * Math.min(1, Math.abs(car.speed) / 3);
  }
  const want = tmp.set(
    focus.x + Math.sin(cam.yaw) * Math.cos(cam.pitch) * cam.dist,
    focus.y + 1.1 + Math.sin(cam.pitch) * cam.dist,
    focus.z + Math.cos(cam.yaw) * Math.cos(cam.pitch) * cam.dist);
  want.y = Math.max(want.y, height(want.x, want.z) + .6, .6);
  camera.position.lerp(want, Math.min(1, dt * 6));
  camera.lookAt(focus.x, focus.y + 1, focus.z);
  sun.position.copy(focus).addScaledVector(sunDir, 70);
  sun.target.position.copy(focus);
}

// ---------- Schleife mit Leistungsanzeige ----------
const info = document.getElementById('info');
let last = performance.now(), frames = 0, acc = 0, fps = 60, lowStreak = 0;
const clock0 = performance.now();
function frame(now) {
  const dt = Math.min(.05, (now - last) / 1000);
  last = now;
  update(dt, (now - clock0) / 1000);
  renderer.info.reset();
  composer.render();
  frames++; acc += dt;
  if (acc > 1) {
    fps = frames / acc; frames = 0; acc = 0;
    // Wenn es ruckelt: Auflösung senken
    if (fps < 40 && dpr > 1) { lowStreak++; if (lowStreak > 2) { dpr = Math.max(1, dpr - .25); resize(); lowStreak = 0; } } else lowStreak = 0;
    info.textContent = `${fps.toFixed(0)} Bilder/s · Auflösung ${dpr.toFixed(2)} · ${renderer.info.render.calls} Zeichenaufrufe · ${(renderer.info.render.triangles / 1000).toFixed(0)}k Dreiecke`;
  }
  requestAnimationFrame(frame);
}
Promise.all(loads).then(() => {
  const l = document.getElementById('load');
  l.style.opacity = 0;
  setTimeout(() => l.remove(), 900);
  window.__ready = true;
});
requestAnimationFrame(frame);
window.__scene = { scene, camera, player, car, cam, carHolder, height, THREE };
