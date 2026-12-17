// Правила: автомат против кабеля и перегрузка (по каждому полюсу отдельно).
import { bfs, key } from './graph.js';
import { issue } from './severity.js';
import { MAX_BREAKER as MAX } from './ampacity.js';


export function breakerIssues(g, loads) {
  const out = [], srcs = new Set(Object.values(g.sources).flat());
  const breakers = g.comps.filter((x) => x.def.role === 'breaker');
  const all = new Set(breakers.map((x) => x.c.id)); // провод за следующим автоматом защищает уже он
  for (const { c, def } of breakers) {
    const rating = c.props?.rating ?? def.defaults.props.rating;
    const downs = def.behavior.pairs.map(([, o]) => bfs(g, [key(c.id, o)], { force: true, skip: c.id, block: srcs }));
    const own = def.behavior.pairs.map(([, o]) => bfs(g, [key(c.id, o)], { force: true, skip: all, block: srcs }));
    const bad = g.state.wires.filter((w) => own.some((d) => d.has(key(w.from.c, w.from.t))) && (MAX[w.section] ?? 0) < rating);
    if (bad.length) out.push(issue('BREAKER_CABLE_MISMATCH', [c.id, ...bad.map((w) => w.id)],
      { rating, section: bad[0].section, maxRating: MAX[bad[0].section] }));
    const amps = Math.max(...downs.map((d) => loads.filter((l) => l.powered && (d.has(l.a) || d.has(l.b)))
      .reduce((s, l) => s + l.currentA, 0)));
    if (amps > rating) out.push(issue('OVERLOAD', [c.id], { rating, currentA: +amps.toFixed(2) }));
  }
  return out;
}
