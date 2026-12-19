import { describe, it, expect } from 'vitest';
import { groundAt, canStepOn, wallBlocks } from '../../src/core/levels.js';
import { floorToWorld, toWorld } from '../../src/core/world-data.js';

const box = { x0: -2, x1: 2, z0: -2, z1: 2 };
const ramp = { x0: -1, x1: 1, z0: -2, z1: 2, y0: 0, y1: 3, ax: 'z' };

describe('Bodenhöhe', () => {
  it('Erdgeschoss und Stockwerk übereinander', () => {
    const list = [{ ...box, y: 0 }, { ...box, y: 3 }];
    expect(groundAt(list, 0, 0, 0)).toBe(0);
    expect(groundAt(list, 0, 0, 3)).toBe(3);
  });
  it('Rampe: Mitte liefert 1.5, am hohen Ende von unten nur der Boden', () => {
    const list = [{ ...box, y: 0 }, ramp];
    expect(groundAt(list, 0, 0, 1.4)).toBeCloseTo(1.5);
    expect(groundAt(list, 0, 1.99, 0)).toBe(0);
  });
  it('Erdgeschoss-Boden bleibt unter dem Treppenlauf erreichbar', () => {
    const list = [{ ...box, y: 0 }, ramp];
    expect(groundAt(list, 0, 0.5, 0)).toBe(0);
  });
  it('von der Seite in den Lauf hinein ist verboten, unten am Anfang erlaubt', () => {
    const list = [{ ...box, y: 0 }, ramp];
    expect(canStepOn(list, 0, -0.5, 0)).toBe(false);
    expect(canStepOn(list, 0, -1.95, 0)).toBe(true);
    expect(canStepOn(list, 0, 0.5, 1.4)).toBe(true);
    expect(canStepOn(list, 3, 0, 0)).toBe(true);
  });
  it('kein Boden unter den Füßen oben: nicht ins Leere laufen', () => {
    expect(canStepOn([{ ...box, y: 3 }], 5, 0, 3)).toBe(false);
  });
});

describe('Flächen drehen mit dem Gebäude', () => {
  const c = { x: 10, z: -6 };
  for (const r of [0, 1, 2, 3]) {
    it('Rampe bei r=' + r + ': Mitte liegt bei 1.5, Anfang unten, Ende oben', () => {
      const w = floorToWorld(ramp, r, c);
      const mx = (w.x0 + w.x1) / 2, mz = (w.z0 + w.z1) / 2;
      expect(groundAt([w], mx, mz, 1.4)).toBeCloseTo(1.5);
      // Lokaler Anfang (0,-2) und Ende (0,2) in Weltkoordinaten
      const rot = (x, z) => [[x, z], [z, -x], [-x, -z], [-z, x]][r];
      const s = rot(0, -1.9), e = rot(0, 1.9);
      expect(groundAt([w], c.x + s[0], c.z + s[1], 0)).toBeCloseTo(0.075, 2);
      expect(groundAt([w], c.x + e[0], c.z + e[1], 3)).toBeCloseTo(2.925, 2);
      expect(w.ax).toBe(r & 1 ? 'x' : 'z');
    });
    it('Boden bei r=' + r + ' bleibt Boden', () => {
      const w = floorToWorld({ ...box, y: 3 }, r, c);
      expect(w.y).toBe(3);
      expect(groundAt([w], c.x, c.z, 3)).toBe(3);
    });
  }
  it('Wand mit Höhe behält y0 und y1 und sperrt nur dort', () => {
    const w = toWorld(['b', -1, 1, 0, .2, 3, 6], 1, { x: 0, z: 0 });
    expect(w.y0).toBe(3); expect(w.y1).toBe(6);
    expect(wallBlocks(w, 0)).toBe(false);
    expect(wallBlocks(w, 3)).toBe(true);
    expect(wallBlocks(w, 6)).toBe(false);
    expect(wallBlocks({ c: 0 }, 0)).toBe(true);
  });
});
