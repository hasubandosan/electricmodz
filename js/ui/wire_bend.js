// Изгибы одиночной жилы (W01): перетаскивание ручек, пункты меню.
import { termPos } from './svg.js';
import { bendIndex } from './wire_geo.js';

const snap = (v) => Math.round(v / 12) * 12;

export default {
  id: 'wire_bend',
  init({ bus, state, data, $ }) {
    let drag = null;
    const world = (x, y) => {
      const p = new DOMPoint(x, y).matrixTransform($('#viewport').getScreenCTM().inverse());
      return { x: snap(p.x), y: snap(p.y) };
    };
    const edit = (id, fn) => state.patch((s) => { const w = s.wires.find((x) => x.id === id); if (w) fn(w, s); });

    $('#layer-wires').addEventListener('pointerdown', (e) => {
      const h = e.target.closest('.wbend');
      if (!h || !e.isPrimary || e.button !== 0 || state.get().simulating) return;
      drag = { id: h.dataset.id, i: +h.dataset.i, sx: e.clientX, sy: e.clientY, min: e.pointerType === 'mouse' ? 4 : 10, live: false };
      bus.emit('history:begin', {});
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag || !e.isPrimary) return;
      drag.live ||= Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > drag.min;
      if (drag.live) edit(drag.id, (w) => { if (w.pts?.[drag.i]) w.pts[drag.i] = world(e.clientX, e.clientY); });
    });
    const stop = () => { if (drag) bus.emit('history:end', {}); drag = null; };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    bus.on('menu:open', stop);
    bus.on('pinch:start', stop);

    bus.on('menu:items', ({ id, kind, part, x, y, add }) => {
      if (kind !== 'wire' || part === 'bend' || state.get().simulating) return;
      add('Добавить изгиб здесь', () => {
        const p = world(x, y);
        edit(id, (w, s) => {
          const pos = (end) => {
            const c = s.components.find((o) => o.id === end.c);
            return termPos(c, data.components.find((d) => d.id === c.type), end.t);
          };
          const pts = w.pts ?? [];
          pts.splice(bendIndex(pos(w.from), pos(w.to), pts, p), 0, p);
          w.pts = pts;
        });
        bus.emit('component:select', { id }); // ручки видны у выбранной жилы
      });
    });
  },
};
