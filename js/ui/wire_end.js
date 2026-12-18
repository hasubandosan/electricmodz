// Перенос конца одиночной жилы (не модуль): правила и запись в черновик состояния.
const same = (p, q) => p.c === q.c && p.t === q.t;

// Переносит конец `end` ('from' | 'to') жилы `id` на клемму `to` {c, t}. Изгибы и цвет остаются.
// Возвращает true, если жила изменилась; иначе черновик не тронут.
export function moveEnd(draft, id, end, to) {
  const w = draft.wires.find((x) => x.id === id);
  if (!w || w.cable || !['from', 'to'].includes(end) || !to) return false;
  const other = w[end === 'from' ? 'to' : 'from'];
  if (!draft.components.some((c) => c.id === to.c) || same(w[end], to) || same(other, to)) return false;
  if (draft.wires.some((x) => x !== w && ((same(x.from, to) && same(x.to, other)) || (same(x.from, other) && same(x.to, to))))) return false;
  w[end] = { c: to.c, t: to.t };
  return true;
}
