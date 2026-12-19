import { describe, it, expect } from 'vitest';
import { pickNetCatch } from '../../src/systems/net-catch.js';

describe('Netz-Fang', () => {
  it('nimmt zwei bis drei Arten und nie die geschützte', () => {
    for (const r of [0, 0.3, 0.9]) {
      const c = pickNetCatch(['barsch', 'hai', 'hecht', 'karpfen'], () => r);
      expect(c.types.length).toBeGreaterThanOrEqual(2);
      expect(c.types.length).toBeLessThanOrEqual(3);
      expect(c.types).not.toContain('hai');
      expect(c.prot).toBe('hai');
    }
  });
  it('mit drei Treffern bei hohem Zufall', () => {
    expect(pickNetCatch(['barsch', 'hecht'], () => 0.9).types.length).toBe(3);
  });
  it('ohne Fische: leer, kein Schutz-Hinweis', () => {
    expect(pickNetCatch([])).toEqual({ types: [], prot: null });
  });
  it('nur geschützte Arten: leer, aber Hinweis', () => {
    expect(pickNetCatch(['hai'])).toEqual({ types: [], prot: 'hai' });
  });
});
