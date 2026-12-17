// Метки источников (L,N,PE или L1..L3,N,PE) и разность потенциалов между клеммами.
import { bfs } from './graph.js';

export function computeReach(g) {
  const reach = {};
  for (const [l, seeds] of Object.entries(g.sources)) {
    const block = new Set(Object.entries(g.sources).filter(([k]) => k !== l).flatMap(([, v]) => v));
    reach[l] = {
      state: bfs(g, seeds, { block }),                              // как сейчас включено
      wiring: bfs(g, seeds, { force: true, block }),                // все контакты замкнуты
      direct: bfs(g, seeds, { force: true, noSwitch: true, block }), // без выключателей
    };
  }
  return reach;
}

// Метки (кроме PE), достигающие клеммы k в режиме mode.
export const labelsAt = (R, mode, k) => Object.keys(R).filter((l) => l !== 'PE' && R[l][mode].has(k));

// Есть ли разность потенциалов между a и b: {x, y, volts} или null.
export function link(R, mode, a, b) {
  for (const x of labelsAt(R, mode, a)) for (const y of labelsAt(R, mode, b))
    if (x !== y) return { x, y, volts: x === 'N' || y === 'N' ? 230 : 400 };
  return null;
}
