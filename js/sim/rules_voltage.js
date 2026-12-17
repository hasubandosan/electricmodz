// Напряжение сети (state.mains.volts) и реле напряжения.
import { buildGraph, key, isClosed } from './graph.js';
import { computeReach, link } from './labels.js';
import { issue } from './severity.js';

export const NOMINAL = 230;
export const mainsOf = (state) => state.mains?.volts ?? NOMINAL;
const prop = (c, def, name) => c.props?.[name] ?? def.defaults.props[name];
const open = (state, ids) => ({ ...state,
  components: state.components.map((c) => (ids.includes(c.id) ? { ...c, state: { ...c.state, closed: false } } : c)) });

// Какие реле разомкнуты сами: нет нуля на входе или напряжение вне уставок.
export function relays(state, defs) {
  const g = buildGraph(state, defs), R = computeReach(g), U = mainsOf(state), off = [], issues = [];
  const list = g.comps.filter(({ c, def }) => def.role === 'relay' && isClosed(c, def));
  for (const { c, def } of list) {
    const l = key(c.id, 'in_l'), n = key(c.id, 'in_n');
    const phase = Object.keys(R).some((x) => x !== 'N' && x !== 'PE' && R[x].state.has(l));
    if (!phase || U === 0) continue;
    if (!link(R, 'state', l, n)) issues.push(issue('RELAY_NO_N', [c.id]));
    else if (U > prop(c, def, 'umax') || U < prop(c, def, 'umin')) issues.push(issue('RELAY_TRIP', [c.id], { volts: U }));
    else continue;
    off.push(c.id);
  }
  return { state: open(state, off), issues, on: list.map(({ c }) => c.id).filter((id) => !off.includes(id)) };
}

// Что получают запитанные нагрузки: перенапряжение, просадка, защита через реле.
export function voltageIssues(state, defs, loads, on) {
  const U = mainsOf(state), powered = loads.filter((l) => l.powered), out = [];
  const code = U > 253 ? 'OVERVOLTAGE' : U < 207 ? 'UNDERVOLTAGE' : null;
  if (code) for (const id of new Set(powered.map((l) => l.id))) out.push(issue(code, [id], { volts: U }));
  for (const relay of on) {
    const R = computeReach(buildGraph(open(state, [relay]), defs));
    const behind = powered.some((l) => !link(R, 'state', l.a, l.b));
    if (behind && !code) out.push(issue('RELAY_OK', [relay]));
  }
  return out;
}
