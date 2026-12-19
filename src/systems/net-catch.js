// Netz: was kommt ins Netz? Reine Logik ohne Browser, deshalb testbar.
import { isProtected } from '../content/fish/index.js';

/**
 * candidates: Arten-IDs in Reichweite des Netzes.
 * Rückgabe: types (zwei bis drei Arten für den Eimer, nie geschützte, leer wenn nichts da ist)
 * und prot (erste geschützte Art, die schlüpft durchs Netz, oder null).
 */
export function pickNetCatch(candidates, rnd = Math.random) {
  const free = candidates.filter((id) => !isProtected(id));
  const prot = candidates.find((id) => isProtected(id)) || null;
  if (!free.length) return { types: [], prot };
  const n = rnd() < 0.5 ? 2 : 3;
  const types = [];
  for (let k = 0; k < n; k++) types.push(free[Math.min(free.length - 1, Math.floor(rnd() * free.length))]);
  return { types, prot };
}
