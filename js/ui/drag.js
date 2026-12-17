// Перетаскивание компонентов за корпус с привязкой к сетке (вне симуляции).
const snap = (v) => Math.round(v / 12) * 12;

export default {
  id: 'drag',
  init({ bus, state, $ }) {
    let drag = null;
    const world = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform($('#viewport').getScreenCTM().inverse());
    $('#layer-comps').addEventListener('pointerdown', (e) => {
      const g = e.target.closest('.comp');
      if (!g || !e.isPrimary || e.button !== 0 || e.target.closest('.term') || state.get().simulating) return;
      const c = state.get().components.find((x) => x.id === g.dataset.id), p = world(e);
      drag = { id: c.id, dx: c.x - p.x, dy: c.y - p.y, x: c.x, y: c.y,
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
      state.patch((s) => { Object.assign(s.components.find((c) => c.id === drag.id) ?? {}, { x, y }); });
    });
    const stop = () => { if (drag) bus.emit('history:end', {}); drag = null; };
    window.addEventListener('pointerup', stop);
    window.addEventListener('pointercancel', stop);
    bus.on('menu:open', stop);
    bus.on('pinch:start', stop);
  },
};
