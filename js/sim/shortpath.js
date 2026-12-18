// Автоматы на пути тока КЗ (B01). Ребро лежит на простом пути между источниками двух меток,
// если оно в одном блоке (двусвязной компоненте) с виртуальным ребром «источник x — источник y».
// Соседние ветки общей шины — тупики и в этот блок не попадают.

function blockWith(edges, virt) {
  const adj = new Map(), disc = new Map(), low = new Map(), stack = [];
  edges.forEach((e, i) => { for (const [p, q] of [[e.a, e.b], [e.b, e.a]]) adj.set(p, [...(adj.get(p) ?? []), [q, i]]); });
  let n = 0, found = [];
  const dfs = (u, via) => {
    disc.set(u, ++n); low.set(u, n);
    for (const [v, i] of adj.get(u)) {
      if (i === via) continue;
      if (disc.has(v)) { // обратное ребро
        if (disc.get(v) < disc.get(u)) { stack.push(i); low.set(u, Math.min(low.get(u), disc.get(v))); }
        continue;
      }
      stack.push(i); dfs(v, i);
      low.set(u, Math.min(low.get(u), low.get(v)));
      if (low.get(v) >= disc.get(u)) { // u — точка сочленения: снимаем блок
        const blk = [];
        do blk.push(stack.pop()); while (blk.at(-1) !== i);
        if (blk.includes(virt)) found = blk;
      }
    }
  };
  dfs(edges[virt].a, -1);
  return found.map((i) => edges[i]);
}

// id автоматов с замкнутым контактом на пути тока КЗ между метками x и y.
function pathBreakers(g, from, to) {
  const rename = (k) => (from.includes(k) ? '@x' : to.includes(k) ? '@y' : k), edges = [];
  for (const [a, list] of g.adj) for (const e of list) {
    if (a < e.to && (e.closed ?? true)) edges.push({ a: rename(a), b: rename(e.to), kind: e.kind, id: e.id });
  }
  edges.push({ a: '@x', b: '@y', kind: 'virtual' });
  return blockWith(edges, edges.length - 1).filter((e) => e.kind === 'brk').map((e) => e.id);
}

// R — метки из computeReach; КЗ между x и y, если их достижимость в текущем состоянии пересекается.
export function faultBreakers(g, R) {
  const ls = Object.keys(R).filter((l) => l !== 'PE'), ids = new Set();
  for (const x of ls) for (const y of ls)
    if (x < y && [...R[x].state].some((k) => R[y].state.has(k))) pathBreakers(g, g.sources[x], g.sources[y]).forEach((id) => ids.add(id));
  return ids;
}
