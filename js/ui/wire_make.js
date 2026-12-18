// Создание одиночной жилы (не модуль): начало прокладки с превью, запись жилы, цвет по метке потенциала.
import { el } from './svg.js';
import { run } from '../sim/engine.js';

const COLOR = { L: 'brown', N: 'blue', PE: 'yellowgreen' };
export const same = (p, q) => p.c === q.c && p.t === q.t;

// Начало прокладки: кружок на клемме и линия превью. Возвращает {p, node} для превью.
export const begin = (overlay, p) => {
  el('circle', { class: 'pending', cx: p.x, cy: p.y, r: 9 }, overlay);
  return { p: { ...p, ux: 0, uy: 0 }, node: el('path', { class: 'preview' }, overlay) };
};

export const connect = (state, defs, a, b, bends) => state.patch((s) => {
  if (s.wires.some((w) => (same(w.from, a) && same(w.to, b)) || (same(w.from, b) && same(w.to, a)))) return;
  let i = 1;
  while (s.wires.some((w) => w.id === `w${i}`)) i++;
  const wire = { id: `w${i}`, from: a, to: b, color: 'brown', section: 1.5, ...(bends.length && { pts: bends }) };
  s.wires.push(wire);
  // Цвет по метке, которую движок находит на новом проводе; иначе по именам клемм.
  const { label } = run(s, defs).wires.find((w) => w.id === wire.id);
  wire.color = COLOR[label] ?? COLOR[a.t] ?? COLOR[b.t] ?? 'brown';
});
