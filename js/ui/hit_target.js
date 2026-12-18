// Что под указателем (не модуль): провод, изгиб жилы, кабель (с частью) или компонент.
export const findTarget = (node) => {
  const hit = node.closest('.hit'), comp = node.closest('.comp'), cab = node.closest('.cable');
  const bend = node.closest('.wbend');
  if (bend) return { id: bend.dataset.id, kind: 'wire', part: 'bend', i: bend.dataset.i };
  if (hit) return { id: hit.dataset.id, kind: 'wire' };
  if (cab) { // кабель: часть (body|end|bend|tip) и её адрес лежат в data-*
    const p = node.closest('[data-part]')?.dataset ?? {};
    return { id: cab.dataset.id, kind: 'cable', part: p.part ?? 'body', end: p.end, core: p.core, i: p.i };
  }
  return comp && { id: comp.dataset.id, kind: 'comp', term: !!node.closest('.term') };
};
