// Геометрия перетаскивания кабеля (не модуль): ближайшая клемма и сдвиг части кабеля.
import { snap } from './pointer.js';

// Ближайшая клемма в пределах ~22 экранных пикселей от мировой точки p.
export const nearTerm = (vp, p) => {
  const r = 22 / vp.getScreenCTM().a;
  let best = null;
  for (const t of document.querySelectorAll('#layer-comps .term')) {
    const q = Math.hypot(+t.dataset.x - p.x, +t.dataset.y - p.y);
    if (q < r && (!best || q < best.q)) best = { c: t.dataset.c, t: t.dataset.t, x: +t.dataset.x, y: +t.dataset.y, q };
  }
  return best;
};

// Двигает конец, изгиб или весь кабель (d — состояние перетаскивания, p — мировая точка).
export const shift = (k, d, p) => {
  if (d.part === 'end') k[d.end] = { x: snap(p.x), y: snap(p.y) };
  else if (d.part === 'bend') k.pts[d.i] = { x: snap(p.x), y: snap(p.y) };
  else { // тело: весь кабель целиком
    const dx = snap(p.x - d.p0.x), dy = snap(p.y - d.p0.y), mv = (q) => ({ x: q.x + dx, y: q.y + dy });
    k.a = mv(d.o.a); k.b = mv(d.o.b); k.pts = d.o.pts.map(mv);
  }
};
