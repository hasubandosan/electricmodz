// SVG-поле: слои, зум колесом, панорама перетаскиванием (контракт 3.8).
import { el } from './svg.js';

export default {
  id: 'canvas',
  init({ bus, $ }) {
    const svg = $('#field'), stage = $('#stage'), view = { x: 0, y: 0, k: 1 };
    const vp = el('g', { id: 'viewport' }, svg);
    ['layer-wires', 'layer-comps', 'layer-overlay'].forEach((id) => el('g', { id }, vp));
    const apply = () => {
      vp.setAttribute('transform', `translate(${view.x} ${view.y}) scale(${view.k})`);
      stage.style.backgroundSize = `${24 * view.k}px ${24 * view.k}px`;
      stage.style.backgroundPosition = `${view.x}px ${view.y}px`;
    };
    const local = (e) => { const r = svg.getBoundingClientRect(); return { x: e.clientX - r.left, y: e.clientY - r.top }; };

    const zoom = (client, factor) => {
      const p = local(client), k = Math.min(4, Math.max(0.25, view.k * factor));
      view.x = p.x - ((p.x - view.x) / view.k) * k;
      view.y = p.y - ((p.y - view.y) / view.k) * k;
      view.k = k;
      apply();
    };
    svg.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoom(e, e.deltaY < 0 ? 1.1 : 1 / 1.1);
    }, { passive: false });
    bus.on('view:zoom', ({ x, y, dx, dy, factor }) => {
      view.x += dx;
      view.y += dy;
      zoom({ clientX: x, clientY: y }, factor);
    });
    bus.on('view:set', (next) => { Object.assign(view, { x: next.x, y: next.y, k: next.k }); apply(); });

    let drag = null;
    svg.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || (e.target !== svg && e.button !== 1)) return;
      drag = { sx: e.clientX, sy: e.clientY, vx: view.x, vy: view.y, moved: false };
      svg.setPointerCapture?.(e.pointerId);
    });
    svg.addEventListener('pointermove', (e) => {
      if (!drag || !e.isPrimary) return;
      const dx = e.clientX - drag.sx, dy = e.clientY - drag.sy;
      if (Math.hypot(dx, dy) > 4) drag.moved = true;
      if (drag.moved) { view.x = drag.vx + dx; view.y = drag.vy + dy; apply(); }
    });
    svg.addEventListener('pointerup', (e) => {
      const d = drag;
      drag = null;
      if (!d || d.moved || e.button !== 0) return;
      const p = local(e);
      bus.emit('canvas:click', { x: (p.x - view.x) / view.k, y: (p.y - view.y) / view.k });
      bus.emit('component:select', { id: null });
    });
    svg.addEventListener('pointercancel', () => { drag = null; });
    bus.on('pinch:start', () => { drag = null; });
    bus.on('reset', () => { view.x = view.y = 0; view.k = 1; apply(); });
    apply();
  },
};
