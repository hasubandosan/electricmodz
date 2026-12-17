// Токи по проводам для анимации. Ток каждой запитанной ветви нагрузки идёт от источника (L)
// к клемме нагрузки по кратчайшему пути и возвращается к N; токи в общих проводах складываются.
// Направление условное (L → N): переменный ток реально меняет знак 50 раз в секунду.
import { key } from './graph.js';
import { link } from './labels.js';

const live = (e, off) => !off.has(e.id) && (e.kind === 'sw' || e.kind === 'brk' ? e.closed : true);

// Кратчайший путь от клемм источника до клеммы goal: [{ u, wid }] (u = откуда вышли).
function pathTo(g, seeds, goal, off, block) {
  const prev = new Map(seeds.map((s) => [s, null])), queue = [...seeds];
  for (let i = 0; i < queue.length && !prev.has(goal); i++) {
    if (block.has(queue[i]) && prev.get(queue[i])) continue;
    for (const e of g.adj.get(queue[i]) || []) {
      if (prev.has(e.to) || !live(e, off)) continue;
      prev.set(e.to, { u: queue[i], wid: e.wid });
      queue.push(e.to);
    }
  }
  const path = [];
  for (let n = goal; prev.get(n); n = prev.get(n).u) path.push(prev.get(n));
  return prev.has(goal) ? path.reverse() : [];
}

// wires: [{id, label}] → то же + currentA (А), dir (+1 от from к to, -1 обратно, 0 тока нет), voltageV (потенциал к N).
export function flowWires(g, R, wires, loads, off, volts) {
  const byId = new Map(g.state.wires.map((w) => [w.id, w])), sum = new Map();
  const others = (l) => new Set(Object.entries(g.sources).filter(([k]) => k !== l).flatMap(([, v]) => v));
  const path = (label, goal) => pathTo(g, g.sources[label] ?? [], goal, off, others(label));
  const add = (edges, amp) => edges.forEach(({ u, wid }) => {
    const w = wid && byId.get(wid);
    if (w) sum.set(wid, (sum.get(wid) ?? 0) + (key(w.from.c, w.from.t) === u ? amp : -amp));
  });
  for (const l of loads) {
    const f = l.powered && l.currentA > 0 ? link(R, 'state', l.a, l.b) : null;
    if (!f) continue;
    const [inT, outT, inL, outL] = f.x === 'N' ? [l.b, l.a, f.y, f.x] : [l.a, l.b, f.x, f.y];
    const supply = path(inL, inT), back = path(outL, outT);
    if (!supply.length || !back.length) continue;   // цепь разомкнула сработавшая защита: тока нет нигде
    add(supply, l.currentA);
    add(back, -l.currentA);
  }
  return wires.map((w) => {
    const s = sum.get(w.id) ?? 0, hot = w.label && w.label !== 'N' && w.label !== 'PE';
    return { ...w, currentA: Math.round(Math.abs(s) * 1000) / 1000, dir: Math.abs(s) < 1e-6 ? 0 : Math.sign(s), voltageV: hot ? volts : 0 };
  });
}
