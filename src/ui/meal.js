// Essen im Haus: am Tisch auf Essen tippen, ein Teller mit Fisch oder Brot steht kurz auf dem Tisch.
// Wird nur von main.js geladen (kein Zyklus).
import { game, pl } from '../core/state.js';
import { $ } from '../core/util.js';
import { on, emit } from '../core/events.js';
import { tables } from '../core/world-data.js';
import { scene } from '../render/renderer.js';
import { M, disposeGroup, mesh } from '../render/materials.js';
import { fishModel } from '../content/fish.js';
import { eimer, takeOne } from '../systems/rucksack.js';
import { mealChoice } from '../systems/meal-choice.js';
import { hint } from './hint.js';
import { ac, tone } from '../systems/audio.js';

const NEAR = 1.4, SHOW = 4, TOP = 0.78;
let near = null;   // Tisch in Reichweite
let plate = null;  // { g, t, table } solange der Teller steht

const eatBtn = $('#btnEat');

function makePlate(fish) {
  const g = new THREE.Group();
  const disc = mesh(new THREE.CylinderGeometry(0.22, 0.2, 0.03, 20), M('#FFFFFF'), 0, 0.015, 0, g);
  disc.userData.own = true;
  if (fish) {
    const f = fishModel(fish); f.scale.setScalar(0.28); f.position.y = 0.06;
    // Gebraten: alle Teile goldbraun (M ist geteilt und wird nicht freigegeben)
    const gold = M('#C98A3A');
    f.traverse((o) => { if (o.isMesh) o.material = gold; });
    g.add(f);
  } else {
    const b = mesh(new THREE.BoxGeometry(0.3, 0.1, 0.16), M('#B9803F'), 0, 0.08, 0, g);
    b.userData.own = true;
  }
  return g;
}

function update(dt) {
  if (plate) {
    plate.t += dt;
    // Weg, wenn die Zeit um ist oder der Tisch nicht mehr da ist (Haus abgerissen, Welt gewechselt)
    if (plate.t >= SHOW || ![...tables.values()].includes(plate.table)) { scene.remove(plate.g); disposeGroup(plate.g); plate = null; }
  }
  near = null;
  if (game.mode === 'walk' && !game.traveling && pl.y < 0.5 && !plate) {
    let bd = NEAR;
    for (const t of tables.values()) { const d = Math.hypot(t.x - pl.x, t.z - pl.z); if (d < bd) { bd = d; near = t; } }
  }
  eatBtn.hidden = !near;
}

eatBtn.addEventListener('click', () => {
  if (!near || plate) return;
  ac();
  const { fish } = mealChoice(eimer());
  if (fish) takeOne(fish);
  const g = makePlate(fish);
  g.position.set(near.x, TOP, near.z); scene.add(g);
  plate = { g, t: 0, table: near };
  tone(260, 0.08, 'triangle', 0.07); tone(330, 0.08, 'triangle', 0.07, 0.18); tone(290, 0.1, 'triangle', 0.06, 0.36);
  hint(fish ? 'Mmh, lecker! Gebratener Fisch!' : 'Mmh, ein leckeres Brot!', 3000);
  emit('gegessen', { fisch: !!fish });
  eatBtn.hidden = true;
});
on('bild', ({ dt }) => update(dt));
on('modus', () => { eatBtn.hidden = true; near = null; });
