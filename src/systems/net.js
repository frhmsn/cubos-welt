// Netz am Fischerboot: auswerfen, liegen lassen, einholen. Zwei bis drei Fische kommen in den Eimer.
// Wird nur von main.js geladen (kein Zyklus). Das Angeln sperrt sich über game.netOut.
import { game } from '../core/state.js';
import { $ } from '../core/util.js';
import { on, emit } from '../core/events.js';
import { tileAt } from '../core/grid.js';
import { ITEMS } from '../content/catalog.js';
import { scene } from '../render/renderer.js';
import { FISH, fishes, pickFish } from '../content/fish.js';
import { fishOk, removeFish, splash } from './fish.js';
import { fishing } from './fishing.js';
import { isWater, gAt } from '../core/world-data.js';
import { recordCatch } from './catch-book.js';
import { putInBucket } from './rucksack.js';
import { hint } from '../ui/hint.js';
import { ac, plop, tone } from './audio.js';
import { pickNetCatch } from './net-catch.js';

const GROW = 0.6, LIE = 2.5, HAUL = 1, DRY = 20, REACH = 5, R = 2.2;
let net = null; // { phase:'grow'|'lie'|'haul', t, x, z, from }
let dry = 0;    // Sekunden, die das Netz noch trocknen muss

const isBoat = () => game.mode === 'drive' && game.driveCar && ITEMS[game.driveCar.type].boat && ITEMS[game.driveCar.type].net;

// Flache grüne Scheibe mit Gitter
const netMesh = (() => {
  const g = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CircleGeometry(R, 24), new THREE.MeshBasicMaterial({ color: 0x3fae5a, transparent: true, opacity: 0.45, depthWrite: false, side: THREE.DoubleSide }));
  disc.rotation.x = -Math.PI / 2; g.add(disc);
  const pts = [];
  for (let k = -4; k <= 4; k++) { const o = k * R / 4, h = Math.sqrt(Math.max(0, R * R - o * o)); pts.push(o, 0, -h, o, 0, h, -h, 0, o, h, 0, o); }
  const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.add(new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0xffffff })));
  g.visible = false; g.frustumCulled = false; scene.add(g); return g;
})();

let protT = null;
function clear() { clearTimeout(protT); net = null; game.netOut = false; netMesh.visible = false; }

const wet = (x, z) => { const t = tileAt(x, z); return !!t && isWater(t.i, t.j); };
/** Größter Anteil (1 bis MIN_S) des Netzes, der an dieser Stelle ganz auf Wasser liegt, sonst 0. */
const MIN_S = 1.2 / R;
function fit(x, z) {
  if (!wet(x, z)) return 0;
  for (const s of [1, 0.8, 0.65, MIN_S]) { const r = R * s; if (wet(x + r, z) && wet(x - r, z) && wet(x, z + r) && wet(x, z - r)) return s; }
  return 0;
}

function cast() {
  const c = game.driveCar, fx = Math.sin(c.h), fz = Math.cos(c.h);
  let best = null;
  for (const [f, l] of [[4.2, 0], [3.4, 0], [2.6, 0], [0, 3.4], [0, -3.4]]) {
    const x = c.x + fx * f + fz * l, z = c.z + fz * f - fx * l, s = fit(x, z);
    if (s > 0 && (!best || s > best.s)) best = { x, z, s };
    if (best && best.s === 1) break;
  }
  if (!best) { hint('Hier ist kein Wasser für das Netz. Fahr weiter raus aufs Wasser.', 3500); return; }
  c.v = 0;
  const { x, z, s } = best;
  net = { phase: 'grow', t: 0, x, z, s, from: { x: c.x, z: c.z } };
  game.netOut = true; netMesh.visible = true; netMesh.scale.setScalar(0.01); netMesh.position.set(x, 0.06, z);
  tone(700, 0.25, 'sine', 0.06, 0, 0.4); splash(x, z);
}

/** Was liegt im Netz? Echte Fische in Reichweite, dazu Fische aus dem Wasser rundum (wie beim Angeln). */
function haul() {
  const near = fishes.filter((f) => !f.jump && Math.hypot(f.x - net.x, f.z - net.z) < REACH && fishOk(f.type, net.x, net.z));
  const cand = near.map((f) => f.type);
  const tile = tileAt(net.x, net.z), ground = tile && gAt(tile.i, tile.j);
  if (ground === 'meer' || ground === 'wasser') {
    for (let q = 0; q < 3; q++) { const t = pickFish(ground === 'meer', true); if (fishOk(t, net.x, net.z)) cand.push(t); }
  }
  const { types, prot } = pickNetCatch(cand);
  for (const type of types) {
    const f = near.find((n) => n.type === type && fishes.includes(n));
    if (f) removeFish(f);
    const L = FISH[type].len; recordCatch(type, L[0] + Math.random() * (L[1] - L[0]));
    putInBucket(type);
  }
  return { n: types.length, prot };
}

function say(res) {
  if (res.n) { plop(); tone(523, 0.15, 'sine', 0.09); tone(784, 0.2, 'sine', 0.09, 0.15); }
  if (res.n === 3) hint('Drei Fische im Netz! Ab in den Eimer!', 3500);
  else if (res.n === 2) hint('Zwei Fische im Netz! Ab in den Eimer!', 3500);
  else if (res.n === 1) hint('Ein Fisch im Netz! Ab in den Eimer!', 3500);
  else if (res.prot) hint(`Ein ${FISH[res.prot].label}! Der schlüpft durchs Netz.`, 3500);
  else hint('Das Netz ist leer. Fahr weiter raus aufs Wasser.', 3500);
  if (res.n && res.prot) protT = setTimeout(() => hint(`Ein ${FISH[res.prot].label}! Der schlüpft durchs Netz.`, 3000), 3600);
}

function update(dt) {
  if (dry > 0) { dry = Math.max(0, dry - dt); if (!dry) { $('#btnNet').classList.remove('dry'); $('#netTxt').textContent = 'Netz'; } }
  if (!net) return;
  if (!isBoat()) { clear(); return; }
  const c = game.driveCar; net.t += dt;
  if (net.phase === 'grow') {
    const k = Math.min(1, net.t / GROW); netMesh.scale.setScalar(Math.max(0.01, k * net.s));
    if (k >= 1) { net.phase = 'lie'; net.t = 0; }
  } else if (net.phase === 'lie') {
    netMesh.position.y = 0.06 + Math.sin(net.t * 3) * 0.02;
    if (net.t >= LIE) { net.phase = 'haul'; net.t = 0; net.res = haul(); }
  } else {
    const k = Math.min(1, net.t / HAUL);
    netMesh.position.set(net.x + (c.x - net.x) * k, 0.06 + k * 0.5, net.z + (c.z - net.z) * k); netMesh.scale.setScalar(Math.max(0.01, (1 - k * 0.9) * net.s));
    if (k >= 1) { const res = net.res; clear(); dry = DRY; $('#btnNet').classList.add('dry'); say(res); emit('netz', { fische: res.n }); }
  }
}

$('#btnNet').addEventListener('click', () => {
  ac();
  if (!isBoat() || net) return;
  if (fishing) { hint('Hol erst die Angel ein.', 2200); return; }
  if (dry > 0) { hint('Das Netz muss erst trocknen.', 2200); return; }
  cast();
});
on('bild', ({ dt }) => update(dt));
