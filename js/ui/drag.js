// Перетаскивание компонентов за корпус с привязкой к сетке (вне симуляции).
import { mountedOn, seat } from './din.js';

const snap = (v) => Math.round(v / 12) * 12;

export default {
  id: 'drag',
  init({ bus, state, data, $ }) {
    const defs = data.components;
    let drag = null;
    const world = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform($('#viewport').getScreenCTM().inverse());
    $('#layer-comps').addEventListener('pointerdown', (e) => {
      const g = e.target.closest('.comp');
      if (!g || !e.isPrimary || e.button !== 0 || e.target.closest('.term') || state.get().simulating) return;
      const c = state.get().components.find((x) => x.id === g.dataset.id), p = world(e);
      drag = { id: c.id, dx: c.x - p.x, dy: c.y - p.y, x: c.x, y: c.y,
        carry: defs.find((d) => d.id === c.type).role === 'rail' ? mountedOn(state.get(), defs, c).map((o) => ({ id: o.id, ox: o.x - c.x, oy: o.y - c.y })) : [],
        sx: e.clientX, sy: e.clientY, min: e.pointerType === 'mouse' ? 4 : 10, live: false };
      bus.emit('history:begin', {}); // всё перетаскивание = один шаг отмены
    });
    window.addEventListener('pointermove', (e) => {
      if (!drag || !e.isPrimary) return;
      drag.live ||= Math.hypot(e.clientX - drag.sx, e.clientY - drag.sy) > drag.min;
      if (!drag.live) return; // дрожание пальца не сдвигает
      const p = world(e), x = snap(p.x + drag.dx), y = snap(p.y + drag.dy);
      if (x === drag.x && y === drag.y) return;
      Object.assign(drag, { x, y });
      state.patch((s) => {
        const c = s.components.find((o) => o.id === drag.id);
        if (!c) return;
        Object.assign(c, seat(s, defs, c, x, y)); // модульный аппарат садится на рейку
        for (const k of drag.carry) Object.assign(s.components.find((o) => o.id === k.id) ?? {}, { x: c.x + k.ox, y: c.y + k.oy });
      });
    });
    const stop = () => { if (drag) bus.emit('history:end', {}); drag = null; };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    bus.on('menu:open', stop);
    bus.on('pinch:start', stop);
  },
};
