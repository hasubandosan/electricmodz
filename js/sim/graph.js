// Граф клемм: узлы "компонент.клемма", рёбра: провод / шина / контакт.
export const key = (c, t) => `${c}.${t}`;
export const isClosed = (c, def) => c.state?.closed ?? def.defaults?.state?.closed ?? false;

export function buildGraph(state, defs) {
  const byType = Object.fromEntries(defs.map((d) => [d.id, d]));
  const adj = new Map();
  const link = (a, b, e) => {
    for (const [x, y] of [[a, b], [b, a]]) {
      if (!adj.has(x)) adj.set(x, []);
      adj.get(x).push({ to: y, ...e });
    }
  };
  const comps = state.components.map((c) => ({ c, def: byType[c.type] }));
  const sources = { L: [], N: [], PE: [] };
  for (const w of state.wires) if (!w.broken) link(key(w.from.c, w.from.t), key(w.to.c, w.to.t), { kind: 'wire', wid: w.id });
  for (const { c, def } of comps) {
    const b = def.behavior;
    if (b.kind === 'source') def.terminals.forEach((t) => (sources[t.id] ||= []).push(key(c.id, t.id)));
    if (b.kind === 'bus') {
      for (const g of b.groups || [def.terminals.map((t) => t.id)])
        for (let i = 1; i < g.length; i++) link(key(c.id, g[0]), key(c.id, g[i]), { kind: 'bus' });
    }
    // Переключатель: state.closed выбирает одно из двух положений.
    if (b.kind === 'changeover') b.positions.forEach((pairs, pos) => pairs.forEach(([x, y]) =>
      link(key(c.id, x), key(c.id, y), { kind: 'sw', id: c.id, closed: pos === Number(isClosed(c, def)) })));
    if (b.kind === 'contact') for (const [x, y] of b.pairs)
      link(key(c.id, x), key(c.id, y), { kind: def.role === 'switch' ? 'sw' : 'brk', id: c.id, closed: isClosed(c, def) });
  }
  return { adj, sources, comps, state };
}

// force: все контакты замкнуты; noSwitch: выключатели не проводят;
// block: в эти узлы заходим, но дальше не идём; skip: id компонента, чьи контакты игнорируем.
export function bfs(g, seeds, { force = false, noSwitch = false, block = new Set(), skip = null } = {}) {
  const seen = new Set(seeds), queue = seeds.filter((s) => !block.has(s));
  while (queue.length) {
    for (const e of g.adj.get(queue.pop()) || []) {
      const ok = e.kind === 'sw' ? !noSwitch && (force || e.closed) : e.kind === 'brk' ? force || e.closed : true;
      if (!ok || (skip?.has ? skip.has(e.id) : e.id !== undefined && e.id === skip) || seen.has(e.to)) continue;
      seen.add(e.to);
      if (!block.has(e.to)) queue.push(e.to);
    }
  }
  return seen;
}
