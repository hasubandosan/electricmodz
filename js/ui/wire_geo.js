// Геометрия одиночной жилы с изгибами (не модуль): путь и место нового изгиба.
import { wirePath } from './svg.js';

const STUB = 14; // прямой выход из клеммы
export function wireD(a, b, pts = []) {
  if (!pts?.length) return wirePath(a, b);
  const out = (t) => ({ x: t.x + t.ux * STUB, y: t.y + t.uy * STUB });
  return `M${[a, out(a), ...pts, out(b), b].map((p) => `${p.x} ${p.y}`).join(' L')}`;
}

// Номер, под которым вставить изгиб p: ближайший отрезок трассы a → pts → b.
export function bendIndex(a, b, pts, p) {
  const line = [a, ...pts, b];
  const dist = (s, e) => {
    const dx = e.x - s.x, dy = e.y - s.y;
    const t = Math.max(0, Math.min(1, ((p.x - s.x) * dx + (p.y - s.y) * dy) / (dx * dx + dy * dy || 1)));
    return Math.hypot(p.x - s.x - t * dx, p.y - s.y - t * dy);
  };
  let best = 0;
  for (let i = 1; i < line.length - 1; i++) if (dist(line[i], line[i + 1]) < dist(line[best], line[best + 1])) best = i;
  return best;
}
