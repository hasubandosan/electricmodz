// Два пальца: масштаб и сдвиг поля (view:zoom); одиночные жесты при этом отменяются.
export default {
  id: 'pinch',
  init({ bus, $ }) {
    const svg = $('#field'), pts = new Map();
    let prev = null;
    const info = () => {
      const [a, b] = [...pts.values()];
      return { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2, d: Math.hypot(a.x - b.x, a.y - b.y) };
    };
    svg.addEventListener('pointerdown', (e) => {
      if (e.pointerType !== 'touch') return;
      if (e.isPrimary) pts.clear(); // на случай потерянного pointerup
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size !== 2) return;
      // Захват: перерисовка схемы не должна оборвать события пальцев.
      for (const id of pts.keys()) try { svg.setPointerCapture(id); } catch { /* палец уже убран */ }
      prev = info();
      bus.emit('pinch:start', {});
    }, true);
    window.addEventListener('pointermove', (e) => {
      if (!pts.has(e.pointerId)) return;
      pts.set(e.pointerId, { x: e.clientX, y: e.clientY });
      if (pts.size < 2) return;
      const next = info();
      bus.emit('view:zoom', { x: next.x, y: next.y, dx: next.x - prev.x, dy: next.y - prev.y,
        factor: prev.d ? next.d / prev.d : 1 });
      prev = next;
    });
    const drop = (e) => pts.delete(e.pointerId);
    window.addEventListener('pointerup', drop);
    window.addEventListener('pointercancel', drop);
  },
};
