// Нагрузки: запитана ли, ток I = P / U.
import { key } from './graph.js';

const U = 230;
export const powered = (R, a, b) =>
  (R.L.state.has(a) && R.N.state.has(b)) || (R.N.state.has(a) && R.L.state.has(b));

export function loadsOf(g, R) {
  return g.comps.filter(({ def }) => def.behavior.kind === 'load').map(({ c, def }) => {
    const [a, b] = def.behavior.pairs[0].map((t) => key(c.id, t));
    const on = powered(R, a, b);
    const p = c.props?.powerW ?? def.defaults?.props?.powerW ?? 0;
    return { id: c.id, def, a, b, powered: on, currentA: on ? p / U : 0 };
  });
}
