// SimulationEngine: чистая функция run(state, defs) -> report. Контракт 3.4.
import { buildGraph, key } from './graph.js';
import { computeReach } from './labels.js';
import { loadsOf } from './loads.js';
import { shortNodes, shortIssue, loadIssues } from './rules.js';
import { breakerIssues } from './rules_breaker.js';
import { peIssues } from './rules_pe.js';

const report = (issues, loads, tripped, wires) => ({
  ok: issues.every((i) => i.severity === 'ok'), issues, tripped, wires,
  loads: loads.map(({ id, powered, currentA }) => ({ id, powered, currentA })),
});

export function run(state, defs) {
  const g = buildGraph(state, defs), R = computeReach(g);
  const label = (w) => ['L', 'N', 'PE'].find((l) => R[l].wiring.has(key(w.from.c, w.from.t))) ?? null;
  const wires = state.wires.map((w) => ({ id: w.id, label: label(w) }));
  const hot = shortNodes(R);
  if (hot.size) {
    const trip = g.comps.filter(({ c, def }) => def.role === 'breaker'
      && def.behavior.pairs.some((p) => p.every((t) => hot.has(key(c.id, t))))).map(({ c }) => c.id);
    return report([shortIssue(hot)], [], trip, wires);
  }
  const loads = loadsOf(g, R);
  const issues = [...loadIssues(R, loads), ...breakerIssues(g, loads), ...peIssues(g, R)];
  const tripped = issues.filter((i) => i.code === 'OVERLOAD').map((i) => i.refs[0]);
  return report(issues, loads, tripped, wires);
}
