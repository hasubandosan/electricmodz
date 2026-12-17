// Распространение меток L/N/PE от клемм источника.
import { bfs } from './graph.js';

export function computeReach(g) {
  const reach = {};
  for (const l of ['L', 'N', 'PE']) {
    const seeds = g.sources[l];
    const block = new Set(Object.entries(g.sources).filter(([k]) => k !== l).flatMap(([, v]) => v));
    reach[l] = {
      state: bfs(g, seeds, { block }),                              // как сейчас включено
      wiring: bfs(g, seeds, { force: true, block }),                // все контакты замкнуты
      direct: bfs(g, seeds, { force: true, noSwitch: true, block }), // без выключателей
    };
  }
  return reach;
}
