import { describe, it, expect } from 'vitest';
import { mealChoice } from '../../src/systems/meal-choice.js';

describe('Essen: Auswahl', () => {
  it('leerer Eimer: Brot', () => {
    expect(mealChoice({})).toEqual({ fish: null });
  });
  it('nimmt die Art mit der größten Anzahl', () => {
    expect(mealChoice({ barsch: 1, hecht: 3 })).toEqual({ fish: 'hecht' });
  });
});
