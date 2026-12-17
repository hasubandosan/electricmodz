// Рисует один компонент и его клеммы (DOM-контракт 3.8).
import { el, termPos } from './svg.js';
import { sizeOf } from './din.js';

const NAME = { source: 'ВВОД', switch: 'ВЫКЛ', lamp: 'ЛАМПА', socket: 'РОЗЕТКА', box: 'КОРОБКА', rcd: 'УЗО', relay: 'РЕЛЕ U' };

export function drawComp(layer, c, def, flags) {
  const [w, h] = sizeOf(c, def), P = { ...def.defaults?.props, ...c.props };
  const cls = ['comp', def.role, ...Object.keys(flags).filter((k) => flags[k])].join(' ');
  const g = el('g', { class: cls, 'data-id': c.id, transform: `translate(${c.x} ${c.y})` }, layer);
  el('rect', { class: 'body', width: w, height: h, rx: def.role === 'rail' ? 3 : 6 }, g);
  if (def.role === 'rail') { // монтажные прорези вдоль рейки
    for (let x = 24; x < w - 24; x += 24) el('rect', { class: 'slot', x, y: h / 2 - 3, width: 14, height: 6, rx: 3 }, g);
    return;
  }
  const text = (klass, x, y, s, anchor = 'middle') => {
    el('text', { class: klass, x, y, 'text-anchor': anchor, 'dominant-baseline': 'middle' }, g).textContent = s;
  };
  const box = def.role === 'box';
  const ap = def.appliances?.find((a) => a.id === P.appliance && a.powerW === P.powerW); // прибор подписывает деталь
  text('label', w / 2, box ? -9 : h / 2 - 7, def.role === 'breaker' ? `${def.rcd ? 'Д ' : ''}${P.rating}A ${P.curve}` : ap?.short ?? def.short ?? NAME[def.role] ?? def.label);
  const closed = c.state?.closed ?? def.defaults?.state?.closed;
  if (closed !== undefined) text(`state ${closed ? 'closed' : 'open'}`, w / 2, h / 2 + 8, flags.trip ? 'СРАБОТАЛ' : def.behavior.kind === 'changeover' ? `поз. ${closed ? 2 : 1}` : closed ? 'вкл' : 'выкл');
  else if (P.powerW) text('state', w / 2, h / 2 + 8, P.fault ? '⚠ пробой' : `${P.powerW} Вт`);
  for (const t of def.terminals) {
    const p = termPos(c, def, t.id);
    el('circle', { class: 'term', cx: t.dx, cy: t.dy, r: 5, 'data-c': c.id, 'data-t': t.id, 'data-x': p.x, 'data-y': p.y }, g);
    // В коробке клеммы стоят сеткой: подпись всегда под клеммой.
    if (box) text('tname', t.dx, t.dy + 11, t.id);
    else text('tname', t.dx - p.ux * 11, t.dy - p.uy * 11, t.id, p.ux < 0 ? 'start' : p.ux > 0 ? 'end' : 'middle');
  }
}
