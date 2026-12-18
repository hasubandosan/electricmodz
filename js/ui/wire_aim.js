// Рисование при переносе конца жилы (не модуль): кольца на концах и пунктир к клемме.
import { el, termPos } from './svg.js';
import { wireD } from './wire_geo.js';

export const endPos = (s, defs, r) => {
  const c = s.components.find((o) => o.id === r.c);
  return c && termPos(c, defs[c.type], r.t);
};

// Кольца на обоих концах жилы w (клик по кольцу начинает перенос).
export const drawRings = (g, s, defs, w) => {
  for (const end of ['from', 'to']) {
    const p = endPos(s, defs, w[end]);
    if (p) el('circle', { class: 'wend', cx: p.x, cy: p.y, r: 9, 'data-id': w.id, 'data-end': end }, g);
  }
};

// Пунктир от неподвижного конца к указателю p или к найденной клемме hit.
export const drawAim = (g, s, defs, w, end, p, hit) => {
  const fixed = endPos(s, defs, w[end === 'from' ? 'to' : 'from']), tip = hit ?? p;
  const pt = (q) => ({ x: q.x, y: q.y, ux: 0, uy: 0 }); // p может быть DOMPoint: копируем поля явно
  const [a, b] = end === 'from' ? [pt(tip), pt(fixed)] : [pt(fixed), pt(tip)];
  el('path', { class: 'preview', d: wireD(a, b, w.pts) }, g);
  if (hit) el('circle', { class: 'term-hot', cx: hit.x, cy: hit.y, r: 10 }, g);
};
