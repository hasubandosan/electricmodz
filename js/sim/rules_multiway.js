// Управление лампой из нескольких мест: каждый проходной/перекрёстный выключатель всегда меняет её состояние.
import { buildGraph, isClosed } from './graph.js';
import { computeReach, link } from './labels.js';
import { issue } from './severity.js';

export function multiwayIssues(state, defs, loads) {
  const byType = Object.fromEntries(defs.map((d) => [d.id, d]));
  const ids = state.components.filter((c) => byType[c.type].behavior.kind === 'changeover').map((c) => c.id);
  if (ids.length < 2 || ids.length > 6) return [];
  // Все сочетания положений: бит i = положение выключателя ids[i].
  const table = Array.from({ length: 2 ** ids.length }, (_, mask) => computeReach(buildGraph({ ...state,
    components: state.components.map((c) => (ids.includes(c.id)
      ? { ...c, state: { ...c.state, closed: !!(mask & (1 << ids.indexOf(c.id))) } } : c)) }, defs)));
  const out = [];
  for (const l of loads.filter((x) => x.def.role === 'lamp')) {
    const on = table.map((R) => !!link(R, 'state', l.a, l.b));
    const used = ids.filter((_, i) => on.every((v, mask) => v !== on[mask ^ (1 << i)]));
    if (used.length >= 2) out.push(issue(used.length > 2 ? 'THREE_WAY_OK' : 'TWO_WAY_OK', [l.id, ...used]));
  }
  return out;
}
