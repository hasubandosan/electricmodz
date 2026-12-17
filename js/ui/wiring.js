// Инструмент провода: клик по двум клеммам; Esc или wire:cancel отменяет.
import { el, wirePath } from './svg.js';
import { run } from '../sim/engine.js';

const COLOR = { L: 'brown', N: 'blue', PE: 'yellowgreen' };
const end = (t) => ({ c: t.dataset.c, t: t.dataset.t });
const PLAIN = false; // E06: провода рисуются кабелем (cable_lay); true вернёт одиночные провода по клику на две клеммы
const same = (p, q) => p.c === q.c && p.t === q.t;

export default {
  id: 'wiring',
  init({ bus, state, data, $ }) {
    const svg = $('#field'), overlay = $('#layer-overlay');
    let from = null, line = null;
    const cancel = () => { from = line = null; overlay.replaceChildren(); };

    const connect = (a, b) => state.patch((s) => {
      if (s.wires.some((w) => (same(w.from, a) && same(w.to, b)) || (same(w.from, b) && same(w.to, a)))) return;
      let i = 1;
      while (s.wires.some((w) => w.id === `w${i}`)) i++;
      const wire = { id: `w${i}`, from: a, to: b, color: 'brown', section: 1.5 };
      s.wires.push(wire);
      // Цвет по метке, которую движок находит на новом проводе; иначе по именам клемм.
      const { label } = run(s, data.components).wires.find((w) => w.id === wire.id);
      wire.color = COLOR[label] ?? COLOR[a.t] ?? COLOR[b.t] ?? 'brown';
    });

    $('#layer-comps').addEventListener('click', (e) => {
      const t = e.target.closest('.term');
      if (!PLAIN || !t || state.get().simulating) return;
      const to = end(t), a = from;
      cancel();
      if (!a) {
        from = to;
        const p = { x: +t.dataset.x, y: +t.dataset.y };
        el('circle', { class: 'pending', cx: p.x, cy: p.y, r: 9 }, overlay);
        line = { p, node: el('path', { class: 'preview' }, overlay) };
      } else if (!same(a, to)) {
        connect(a, to);
        bus.emit('wire:created', { from: a, to });
      }
    });
    svg.addEventListener('pointermove', (e) => {
      if (!line) return;
      const m = $('#viewport').getScreenCTM().inverse(), p = new DOMPoint(e.clientX, e.clientY).matrixTransform(m);
      line.node.setAttribute('d', wirePath({ ...line.p, ux: 0, uy: 0 }, { x: p.x, y: p.y, ux: 0, uy: 0 }));
    });
    bus.on('wire:cancel', cancel);
    bus.on('wire:remove', ({ id }) => state.patch((s) => { s.wires = s.wires.filter((w) => w.id !== id); }));
    bus.on('component:select', ({ id }) => { if (id === null) cancel(); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') cancel(); });
    bus.on('level:loaded', cancel);
    bus.on('reset', cancel);
  },
};
