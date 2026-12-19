// Essen im Haus: welcher Fisch kommt auf den Teller? Reine Logik ohne Browser, deshalb testbar.

/** Art mit der größten Anzahl im Eimer, sonst null (dann gibt es Brot). */
export function mealChoice(eimer) {
  let fish = null, best = 0;
  for (const [art, n] of Object.entries(eimer || {})) if (n > best) { best = n; fish = art; }
  return { fish };
}
