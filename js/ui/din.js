// DIN-рейка (не модуль): размер, посадка модульных аппаратов, что стоит на рейке.
export const MARGIN = 16, STEP = 10, REACH = 30;

export function sizeOf(c, def) {
  const k = def.stretch;
  if (!k) return def.size;
  return [k.base + k.per * (c.props?.[k.prop] ?? def.defaults.props[k.prop]), def.size[1]];
}

const byId = (defs) => Object.fromEntries(defs.map((d) => [d.id, d]));
const box = (c, d) => { const [w, h] = sizeOf(c, d); return { x: c.x, y: c.y, w, h }; };
const lineY = (r) => r.y + r.h / 2;
const seatY = (r, h) => lineY(r) - h / 2;

// Аппараты, сидящие на рейке: ровно по её линии и внутри концов.
export function mountedOn(state, defs, rail) {
  const D = byId(defs), r = box(rail, D[rail.type]);
  return state.components.filter((c) => {
    if (c.id === rail.id || !D[c.type].din) return false;
    const b = box(c, D[c.type]);
    return b.y === seatY(r, b.h) && b.x >= r.x + MARGIN && b.x + b.w <= r.x + r.w - MARGIN;
  });
}

// Куда встанет аппарат c, если его отпустить в точке (x, y): на ближайшую рейку со свободным местом, иначе как есть.
export function seat(state, defs, c, x, y) {
  const D = byId(defs), d = D[c.type];
  if (!d.din) return { x, y };
  const [w, h] = d.size, cx = x + w / 2, cy = y + h / 2;
  const rails = state.components.filter((r) => D[r.type].role === 'rail').map((r) => ({ r, b: box(r, D[r.type]) }))
    .filter(({ b }) => cx >= b.x && cx <= b.x + b.w && Math.abs(cy - lineY(b)) <= REACH)
    .sort((p, q) => Math.abs(cy - lineY(p.b)) - Math.abs(cy - lineY(q.b)));
  for (const { r, b } of rails) {
    const lo = b.x + MARGIN, hi = b.x + b.w - MARGIN - w;
    if (hi < lo) continue;
    const busy = mountedOn(state, defs, r).filter((o) => o.id !== c.id).map((o) => [o.x, o.x + D[o.type].size[0]]);
    const free = (a) => a >= lo && a <= hi && busy.every(([s, e]) => a >= e || a + w <= s);
    const want = lo + STEP * Math.round((x - lo) / STEP);
    const best = [want, lo, ...busy.flatMap(([s, e]) => [e, s - w])].filter(free)
      .sort((p, q) => Math.abs(p - x) - Math.abs(q - x))[0];
    if (best !== undefined) return { x: best, y: seatY(b, h) };
  }
  return { x, y };
}
