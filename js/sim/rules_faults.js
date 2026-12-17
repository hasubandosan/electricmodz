// Обрыв провода (в том числе нуля) и касание человеком корпуса или оголённого провода.
import { buildGraph, key, bfs, isClosed } from './graph.js';
import { computeReach } from './labels.js';
import { issue } from './severity.js';

const phased = (R, k) => Object.keys(R).some((l) => l !== 'N' && l !== 'PE' && R[l].state.has(k));
const loads = (g) => g.comps.filter((x) => x.def.behavior.kind === 'load');
const pairsOf = ({ c, def }) => def.behavior.pairs.map((p) => p.map((t) => key(c.id, t)));

// Узлы под потенциалом фазы: напрямую или через нагрузку, у которой нет пути в ноль.
function liveTest(g, R) {
  const via = new Set(), live = (k) => phased(R, k) || via.has(k);
  const pairs = loads(g).flatMap(pairsOf);
  for (let more = true; more;) {
    more = false;
    for (const [a, b] of pairs) for (const [x, y] of [[a, b], [b, a]])
      if (live(x) && !live(y) && !R.N.state.has(y) && !R.PE.state.has(y)) { bfs(g, [y]).forEach((k) => via.add(k)); more = true; }
  }
  return live;
}

export function breakIssues(g, R, defs) {
  const cut = g.state.wires.filter((w) => w.broken);
  if (!cut.length) return [];
  const full = computeReach(buildGraph({ ...g.state, wires: g.state.wires.map((w) => ({ ...w, broken: false })) }, defs));
  const live = liveTest(g, R);
  // Ноль оборван: до обрыва он был нулём, теперь на нём фаза через нагрузку.
  const lost = loads(g).filter((l) => pairsOf(l).some(([a, b]) => [[a, b], [b, a]]
    .some(([x, y]) => phased(R, x) && !phased(R, y) && live(y) && full.N.state.has(y))));
  return [...cut.map((w) => issue('WIRE_BROKEN', [w.id])), ...lost.map(({ c }) => issue('NEUTRAL_BREAK', [c.id]))];
}

// Опасно ли касаться: провод под фазой или корпус (пробой без PE, фаза на клемме PE).
function danger(g, R, { kind, id }) {
  const live = liveTest(g, R);
  if (kind === 'wire') {
    const w = g.state.wires.find((x) => x.id === id);
    return !!w && [w.from, w.to].some((e) => live(key(e.c, e.t)));
  }
  const load = loads(g).find((x) => x.c.id === id);
  if (!load?.def.behavior.earth) return false;
  const pe = key(id, load.def.behavior.earth);
  if (phased(R, pe)) return true;
  return !!load.c.props?.fault && !R.PE.wiring.has(pe) && pairsOf(load).flat().some(live);
}

// off: УЗО, уже сработавшие от утечки. volts: напряжение сети.
export function touchIssue(g, defs, touch, off, volts) {
  const opened = (ids) => {
    const next = buildGraph({ ...g.state, components: g.state.components.map((c) => (ids.includes(c.id)
      ? { ...c, state: { ...c.state, closed: false } } : c)) }, defs);
    return [next, computeReach(next)];
  };
  if (!volts || !danger(...opened(off), touch)) return issue('TOUCH_SAFE', [touch.id]);
  const rcds = g.comps.filter(({ c, def }) => def.rcd && isClosed(c, def) && !off.includes(c.id))
    .map(({ c }) => c.id).filter((id) => !danger(...opened([...off, id]), touch));
  return issue(rcds.length ? 'TOUCH_RCD' : 'TOUCH_SHOCK', [...rcds, touch.id]);
}
