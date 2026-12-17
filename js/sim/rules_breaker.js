// Правила: автомат против кабеля и перегрузка.
import { bfs } from './graph.js';
import { issue } from './severity.js';

const MAX = { 1.5: 10, 2.5: 16, 4: 25, 6: 32 }; // макс. номинал автомата по сечению
const keyOf = (e) => `${e.c}.${e.t}`;

export function breakerIssues(g, loads) {
  const out = [], srcs = new Set(Object.values(g.sources).flat());
  for (const { c, def } of g.comps.filter((x) => x.def.role === 'breaker')) {
    const rating = c.props?.rating ?? def.defaults.props.rating;
    const outs = def.behavior.pairs.map(([, o]) => `${c.id}.${o}`);
    const down = bfs(g, outs, { force: true, skip: c.id, block: srcs });
    const bad = g.state.wires.filter((w) => down.has(keyOf(w.from)) && (MAX[w.section] ?? 0) < rating);
    if (bad.length) out.push(issue('BREAKER_CABLE_MISMATCH', [c.id, ...bad.map((w) => w.id)],
      { rating, section: bad[0].section, maxRating: MAX[bad[0].section] }));
    const amps = loads.filter((l) => l.powered && (down.has(l.a) || down.has(l.b)))
      .reduce((s, l) => s + l.currentA, 0);
    if (amps > rating) out.push(issue('OVERLOAD', [c.id], { rating, currentA: +amps.toFixed(2) }));
  }
  return out;
}
