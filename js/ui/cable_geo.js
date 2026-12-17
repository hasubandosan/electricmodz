// Геометрия кабеля (не модуль, без DOM): оболочка, веер жил на концах, путь жилы до клемм.
import { wirePath } from './svg.js';
import { route } from '../core/cables.js';

export const coreWidth = (k) => (k.section <= 1.5 ? 2 : k.section <= 2.5 ? 2.5 : k.section <= 4 ? 3 : 3.5);
const spacing = (k) => coreWidth(k) + 1.5;
export const sheathWidth = (k) => k.cores.length * spacing(k) + 4;
const lane = (k, core) => k.cores.indexOf(core) - (k.cores.length - 1) / 2;

// Единичный вектор от b к a; если точки совпали, fallback.
const unit = (a, b, fb = { x: 1, y: 0 }) => {
  const d = Math.hypot(a.x - b.x, a.y - b.y);
  return d < 1e-6 ? fb : { x: (a.x - b.x) / d, y: (a.y - b.y) / d };
};

// Конец кабеля: E — точка, t — «наружу», m — нормаль к направлению a → b (общая для обоих концов).
function endOf(k, end) {
  const r = route(k), a = end === 'a', E = a ? r[0] : r.at(-1), t = unit(E, a ? r[1] : r.at(-2), { x: a ? -1 : 1, y: 0 });
  return { E, t, m: a ? { x: t.y, y: -t.x } : { x: -t.y, y: t.x } };
}

// Кончик жилы: где она выходит из веера (там же ручка, за которую жилу тянут к клемме).
export function tipOf(k, end, core) {
  const { E, t, m } = endOf(k, end), o = lane(k, core) * 12;
  return { x: E.x + t.x * 30 + m.x * o, y: E.y + t.y * 30 + m.y * o, ux: t.x, uy: t.y };
}

// Трасса, сдвинутая вбок на d (жилы идут в оболочке рядом).
function shifted(r, d) {
  return r.map((p, j) => {
    const t = unit(r[Math.min(r.length - 1, j + 1)], r[Math.max(0, j - 1)]);
    return { x: p.x - t.y * d, y: p.y + t.x * d };
  });
}

export const sheathPath = (k) => `M${route(k).map((p) => `${p.x} ${p.y}`).join(' L')}`;

// Путь жилы от клеммы a через оболочку к клемме b; ta/tb = termPos клеммы или null (конец свободен).
export function corePath(k, core, ta, tb) {
  const A = tipOf(k, 'a', core), B = tipOf(k, 'b', core), L = (p) => `L${p.x} ${p.y}`;
  const body = shifted(route(k), lane(k, core) * spacing(k)).map(L).join(' ');
  const head = ta ? wirePath(ta, A) : `M${A.x} ${A.y}`;
  const tail = tb ? wirePath(B, tb).replace(/^M[^C]*/, '') : '';
  return `${head} ${body} ${L(B)} ${tail}`.trim();
}
