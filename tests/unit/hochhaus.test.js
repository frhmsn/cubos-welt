import { describe, it, expect } from 'vitest';
import hochhaus from '../../src/content/buildings/hochhaus.js';
import { canStepOn, groundAt, wallBlocks } from '../../src/core/levels.js';
import { toWorld } from '../../src/core/world-data.js';

// Weg durchs Hochhaus (Tür nach +z, Mitte 0,0): in kleinen Schritten gehen wie die Spielfigur.
const R = 0.32;
function walk(plan, pts) {
  const walls = plan.walls.map((w) => toWorld(w, 0, { x: 0, z: 0 }));
  let [x, z] = pts[0], y = 0, maxY = 0;
  for (let k = 1; k < pts.length; k++) {
    const [tx, tz] = pts[k], n = Math.ceil(Math.hypot(tx - x, tz - z) / 0.05);
    const sx = (tx - x) / n, sz = (tz - z) / n;
    for (let s = 0; s < n; s++) {
      x += sx; z += sz;
      if (!canStepOn(plan.floors, x, z, y)) throw new Error(`gesperrt bei ${x.toFixed(2)},${z.toFixed(2)} y=${y.toFixed(2)}`);
      y = groundAt(plan.floors, x, z, y);
      maxY = Math.max(maxY, y);
      for (const w of walls) {
        const qx = Math.max(w.x0, Math.min(x, w.x1)), qz = Math.max(w.z0, Math.min(z, w.z1));
        if (Math.hypot(x - qx, z - qz) < R - 1e-6 && wallBlocks(w, y)) throw new Error(`Wand bei ${x.toFixed(2)},${z.toFixed(2)} y=${y.toFixed(2)}`);
      }
    }
  }
  return { x, z, y, maxY };
}
const UP = [[0, 1.2], [-1.15, 1.2], [-1.15, -1.2], [1.15, -1.2], [1.15, 1.2], [-1.15, 1.2], [-1.15, -1.2], [1.15, -1.2], [1.15, 1.2], [0, 1.2]];

describe('Hochhaus: Treppen bis aufs Dach', () => {
  const plan = hochhaus.plan();
  it('der Weg durch alle Läufe endet auf dem Dach bei 12', () => {
    const e = walk(plan, UP);
    expect(e.y).toBeCloseTo(12);
    expect(e.maxY).toBeCloseTo(12);
  });
  it('jeder Stock wird unterwegs erreicht', () => {
    expect(walk(plan, [...UP.slice(0, 3), [0, -1.2]]).y).toBeCloseTo(3);
    expect(walk(plan, [...UP.slice(0, 5), [0, 1.2]]).y).toBeCloseTo(6);
    expect(walk(plan, [...UP.slice(0, 7), [0, -1.2]]).y).toBeCloseTo(9);
  });
  it('im ersten Stock nicht ins Treppenloch fallen', () => {
    expect(canStepOn(plan.floors, -1.1, 0.3, 3)).toBe(false);
  });
  it('unter dem niedrigen Teil eines Laufs geht man nicht durch', () => {
    // Lauf 2 (rechts) beginnt hinten bei 3, vorne ist er in Kopfhöhe
    expect(canStepOn(plan.floors, 1.1, -0.6, 3)).toBe(false);
    // Lauf 1 (links) im Erdgeschoss vorne: draufsteigen geht
    expect(canStepOn(plan.floors, -1.1, 1.3, 0)).toBe(true);
  });
  it('Geländer sperrt oben am Loch, nicht unten im Erdgeschoss', () => {
    const rails = plan.walls.map((w) => toWorld(w, 0, { x: 0, z: 0 })).filter((w) => w.y0 !== undefined);
    expect(rails.length).toBeGreaterThan(3);
    const at = (x, z, y) => rails.some((w) => x >= w.x0 - R && x <= w.x1 + R && z >= w.z0 - R && z <= w.z1 + R && wallBlocks(w, y));
    expect(at(-0.5, 0.8, 3)).toBe(true);
    expect(at(-0.5, 0.8, 0)).toBe(false);
    // vor der Türlücke oben eine Wand, unten frei
    expect(at(0, 1.4, 6)).toBe(true);
    expect(at(0, 1.4, 0)).toBe(false);
  });
});
