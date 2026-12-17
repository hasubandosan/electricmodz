// Правила: автомат против кабеля и перегрузка (по каждому полюсу отдельно).
import { bfs, key } from './graph.js';
import { issue } from './severity.js';

const MAX = { 1.5: 10, 2.5: 16, 4: 25, 6: 32 }; // макс. номинал автомата по сечению

export function breakerIssues(g, loads) {
  const out = [], srcs = new Set(Object.values(g.sources).flat());
  for (const { c, def } of g.comps.filter((x) => x.def.role === 'breaker')) {
    const rating = c.props?.rating ?? def.defaults.props.rating;
    const downs = def.behavior.pairs.map(([, o]) => bfs(g, [key(c.id, o)], { force: true, skip: c.id, block: srcs }));
    const bad = g.state.wires.filter((w) => downs.some((d) => d.has(key(w.from.c, w.from.t))) && (MAX[w.section] ?? 0) < rating);
    if (bad.length) out.push(issue('BREAKER_CABLE_MISMATCH', [c.id, ...bad.map((w) => w.id)],
      { rating, section: bad[0].section, maxRating: MAX[bad[0].section] }));
    const amps = Math.max(...downs.map((d) => loads.filter((l) => l.powered && (d.has(l.a) || d.has(l.b)))
      .reduce((s, l) => s + l.currentA, 0)));
    if (amps > rating) out.push(issue('OVERLOAD', [c.id], { rating, currentA: +amps.toFixed(2) }));
  }
  return out;
}
