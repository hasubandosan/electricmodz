// Хелперы SVG (не модуль): элементы, координаты клемм, путь провода.
const NS = 'http://www.w3.org/2000/svg';

export function el(tag, attrs = {}, parent = null) {
  const e = document.createElementNS(NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, v);
  parent?.append(e);
  return e;
}

// Мировые координаты клеммы и направление выхода (к ближайшему краю компонента).
export function termPos(comp, def, tid) {
  const t = def.terminals.find((x) => x.id === tid);
  if (!t) return { x: comp.x, y: comp.y, ux: 0, uy: 0 };
  const [w, h] = def.size ?? [0, 0], d = [t.dx, w - t.dx, t.dy, h - t.dy];
  const [ux, uy] = [[-1, 0], [1, 0], [0, -1], [0, 1]][d.indexOf(Math.min(...d))];
  return { x: comp.x + t.dx, y: comp.y + t.dy, ux, uy };
}

export function wirePath(a, b) {
  const d = Math.max(30, Math.hypot(b.x - a.x, b.y - a.y) / 3);
  return `M${a.x} ${a.y} C${a.x + a.ux * d} ${a.y + a.uy * d} ${b.x + b.ux * d} ${b.y + b.uy * d} ${b.x} ${b.y}`;
}
