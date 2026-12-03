/**
 * Progression simulée, quand la durée est inconnue : courbe hyperbolique
 * p = départ + reste × t / (t + SIM_HALF_MS).
 * La moitié du chemin restant est faite en 3 s, 90 % vers 27 s, 95 % vers 1 min : elle ralentit
 * sans jamais se figer, et n'atteint jamais 100 % seule (seule la fin réelle de la tâche remplit
 * le verre).
 */
const SIM_HALF_MS = 3000;
/** Intervalle de mise à jour. */
export const SIM_STEP_MS = 120;
/** Plafond de la progression simulée. */
export const SIM_MAX = 99;

/** Progression simulée après `elapsed` ms, en partant de `from` (0-100). */
export function simulatedProgress(from: number, elapsed: number): number {
  const p = from + ((100 - from) * elapsed) / (elapsed + SIM_HALF_MS);
  return Math.min(SIM_MAX, p);
}
