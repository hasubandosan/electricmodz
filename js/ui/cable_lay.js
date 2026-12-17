// Прокладка кабеля (E06): выбрали тип → клики ставят точки трассы (изгибы) → двойной клик или Enter завершает.
// Двойной клик без точек бросает прямой кабель. Esc отменяет.
import { el } from './svg.js';
import { TYPES, addCable } from '../core/cables.js';

const snap = (v) => Math.round(v / 12) * 12;

export default {
  id: 'cable_lay',
  init({ bus, state, $ }) {
    const svg = $('#field');
    let type = null, pts = [];
    const buttons = Object.entries(TYPES).map(([id, t]) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', className: 'item', textContent: t.label });
      b.dataset.type = id;
      b.addEventListener('click', () => bus.emit('cable:pick', { type: type === id ? null : id }));
      return b;
    });
    $('#cables').append(...buttons);
    const world = (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('#viewport').getScreenCTM().inverse());
      return { x: snap(p.x), y: snap(p.y) };
    };
    const preview = (cur) => {
      const g = $('#layer-cable-ui');
      g.replaceChildren();
      if (type && pts.length) el('path', { class: 'cable-pre', d: `M${[...pts, ...(cur ? [cur] : [])].map((p) => `${p.x} ${p.y}`).join(' L')}` }, g);
    };
    const finish = () => {
      if (!type || !pts.length) return;
      let id;
      state.patch((s) => { id = addCable(s, type, pts).id; });
      bus.emit('cable:pick', { type: null });
      bus.emit('cable:laid', { id });
      bus.emit('component:select', { id });
    };
    bus.on('cable:pick', (p) => {
      type = p.type;
      pts = [];
      svg.classList.toggle('laying', !!type);
      buttons.forEach((b) => b.classList.toggle('active', b.dataset.type === type));
      if (type) bus.emit('palette:pick', { type: null });
      preview();
    });
    bus.on('palette:pick', (p) => { if (p.type && type) bus.emit('cable:pick', { type: null }); });
    bus.on('canvas:click', ({ x, y }) => {
      if (!type || state.get().simulating) return;
      const p = { x: snap(x), y: snap(y) }, last = pts.at(-1);
      if (last && Math.hypot(p.x - last.x, p.y - last.y) < 6) return; // вторая половина двойного клика
      pts.push(p);
      preview();
    });
    svg.addEventListener('pointermove', (e) => { if (type && pts.length) preview(world(e)); });
    svg.addEventListener('dblclick', (e) => { if (type && e.target === svg) finish(); });
    document.addEventListener('keydown', (e) => {
      if (!type) return;
      if (e.key === 'Escape') bus.emit('cable:pick', { type: null });
      else if (e.key === 'Enter') finish();
    });
    bus.on('state:changed', ({ state: s }) => {
      buttons.forEach((b) => { b.disabled = s.simulating; });
      if (s.simulating && type) bus.emit('cable:pick', { type: null });
    });
    bus.on('level:loaded', () => bus.emit('cable:pick', { type: null }));
  },
};
