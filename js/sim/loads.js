// Нагрузки: каждая пара клемм = ветвь; ток ветви I = (P / число ветвей) / U.
import { key } from './graph.js';
import { link } from './labels.js';

export function loadsOf(g, R) {
  const out = [];
  for (const { c, def } of g.comps.filter((x) => x.def.behavior.kind === 'load')) {
    const pairs = def.behavior.pairs, rated = def.behavior.ratedV ?? 230;
    const p = c.props?.powerW ?? def.defaults?.props?.powerW ?? 0;
    for (const [x, y] of pairs) {
      const [a, b] = [key(c.id, x), key(c.id, y)], on = link(R, 'state', a, b);
      out.push({ id: c.id, def, a, b, rated, powered: !!on, volts: link(R, 'wiring', a, b)?.volts ?? 0,
        currentA: on ? p / pairs.length / rated : 0 });
    }
  }
  return out;
}

// Сводка для report: запитана, если все ветви запитаны; ток = максимум по ветвям (фазный).
export function summarize(loads) {
  const m = new Map();
  for (const l of loads) {
    const r = m.get(l.id) ?? { id: l.id, powered: true, currentA: 0, voltageV: l.volts };
    r.powered = r.powered && l.powered;
    r.currentA = Math.max(r.currentA, l.currentA);
    m.set(l.id, r);
  }
  return [...m.values()];
}
