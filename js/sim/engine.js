// SimulationEngine: чистая функция run(state, defs) -> report. Контракт 3.4.
import { buildGraph, key } from './graph.js';
import { computeReach } from './labels.js';
import { loadsOf, summarize } from './loads.js';
import { shortNodes, shortIssue, loadIssues } from './rules.js';
import { faultBreakers } from './shortpath.js';
import { breakerIssues } from './rules_breaker.js';
import { peIssues } from './rules_pe.js';
import { rcdIssues } from './rules_rcd.js';
import { multiwayIssues } from './rules_multiway.js';
import { breakIssues, touchIssue } from './rules_faults.js';
import { flowWires } from './flow.js';
import { relays, voltageIssues, mainsOf, NOMINAL } from './rules_voltage.js';

const report = (issues, loads, tripped, wires) => ({
  ok: issues.every((i) => i.severity === 'ok'), issues, tripped, wires,
  loads: summarize(loads),
});

export function run(input, defs, { touch } = {}) {
  const { state, issues: relayIssues, on } = relays(input, defs), k = mainsOf(input) / NOMINAL;
  const g = buildGraph(state, defs), R = computeReach(g);
  const label = (w) => Object.keys(R).find((l) => R[l].wiring.has(key(w.from.c, w.from.t))) ?? null;
  const wires = state.wires.map((w) => ({ id: w.id, label: label(w) }));
  const hot = shortNodes(R);
  if (hot.size) {
    const path = faultBreakers(g, R); // только автоматы на пути тока, не соседние ветки шины
    const trip = g.comps.filter(({ c, def }) => def.role === 'breaker' && path.has(c.id)).map(({ c }) => c.id);
    return report([shortIssue(hot)], [], trip, wires);
  }
  // Нагрузка резистивная: ток пропорционален напряжению сети.
  const loads = loadsOf(g, R).map((l) => ({ ...l, powered: l.powered && k > 0,
    currentA: l.currentA * k, volts: Math.round(l.volts * k) }));
  const issues = [...loadIssues(R, loads), ...breakerIssues(g, loads), ...peIssues(g, R), ...rcdIssues(g, R, defs),
    ...relayIssues, ...voltageIssues(state, defs, loads, on),
    ...multiwayIssues(state, defs, loads), ...breakIssues(g, R, defs)];
  if (touch) {
    const off = issues.filter((i) => i.code === 'LEAK_TRIP').flatMap((i) => i.refs.slice(0, -1));
    issues.unshift(touchIssue(g, defs, touch, off, mainsOf(input)));
  }
  const tripped = issues.flatMap((i) => (i.code === 'OVERLOAD' || i.code === 'RCD_N_BYPASS' ? [i.refs[0]]
    : i.code === 'RELAY_TRIP' ? [i.refs[0]] : ['LEAK_TRIP', 'TOUCH_RCD'].includes(i.code) ? i.refs.slice(0, -1) : []));
  return report(issues, loads, tripped, flowWires(g, R, wires, loads, new Set(tripped), mainsOf(input)));
}
