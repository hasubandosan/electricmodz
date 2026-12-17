// Правила УЗО: пробой на корпус (props.fault) и ноль нагрузки в обход УЗО.
import { buildGraph, key, isClosed } from './graph.js';
import { computeReach } from './labels.js';
import { issue } from './severity.js';

const reaches = (R, mode, keys, pick) => Object.keys(R).filter(pick).some((l) => keys.some((k) => R[l][mode].has(k)));
const live = (R, keys) => reaches(R, 'state', keys, (l) => l !== 'N' && l !== 'PE');

// Разомкнуть УЗО и посмотреть, что остаётся на нагрузке: так находим, стоит ли оно перед ней.
const without = (g, defs, id) => computeReach(buildGraph({ ...g.state,
  components: g.state.components.map((c) => (c.id === id ? { ...c, state: { ...c.state, closed: false } } : c)) }, defs));

export function rcdIssues(g, R, defs) {
  const out = [];
  const rcds = g.comps.filter(({ c, def }) => def.rcd && isClosed(c, def))
    .map(({ c, def }) => ({ id: c.id, R: without(g, defs, c.id), def }));
  for (const { c, def } of g.comps.filter((x) => x.def.behavior.kind === 'load')) {
    const keys = def.behavior.pairs.flat().map((t) => key(c.id, t));
    if (!live(R, keys)) continue;
    const up = rcds.filter((r) => !live(r.R, keys));
    for (const r of up) {
      if (reaches(r.R, 'state', keys, (l) => l === 'N')) out.push(issue('RCD_N_BYPASS', [r.id, c.id]));
    }
    if (!(c.props?.fault) || !def.behavior.earth) continue;
    if (!R.PE.wiring.has(key(c.id, def.behavior.earth))) out.push(issue('CASE_LIVE', [c.id]));
    else if (up.length) out.push(issue('LEAK_TRIP', [...up.map((r) => r.id), c.id]));
    else out.push(issue('FAULT_NO_RCD', [c.id]));
  }
  return out;
}
