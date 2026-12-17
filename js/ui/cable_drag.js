// Перетаскивание частей кабеля (E06): тело (весь кабель), конец, изгиб, кончик жилы (к клемме; в пустое место = отсоединить).
import { el } from './svg.js';
import { tipOf } from './cable_geo.js';
import { sync } from '../core/cables.js';

const snap = (v) => Math.round(v / 12) * 12;

export default {
  id: 'cable_drag',
  init({ bus, state, $ }) {
    const vp = $('#viewport'), ui = () => $('#layer-cable-ui');
    let d = null;
    const world = (e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(vp.getScreenCTM().inverse());
    const nearTerm = (p) => { // ближайшая клемма в пределах ~22 экранных пикселей
      const r = 22 / vp.getScreenCTM().a;
      let best = null;
      for (const t of document.querySelectorAll('#layer-comps .term')) {
        const q = Math.hypot(+t.dataset.x - p.x, +t.dataset.y - p.y);
        if (q < r && (!best || q < best.q)) best = { c: t.dataset.c, t: t.dataset.t, x: +t.dataset.x, y: +t.dataset.y, q };
      }
      return best;
    };
    const aim = (p) => {
      const k = state.get().cables.find((x) => x.id === d.id), from = k && tipOf(k, d.end, d.core), g = ui();
      g.replaceChildren();
      if (!from) return;
      d.hit = nearTerm(p);
      el('path', { class: 'cable-pre', d: `M${from.x} ${from.y} L${d.hit?.x ?? p.x} ${d.hit?.y ?? p.y}` }, g);
      if (d.hit) el('circle', { class: 'term-hot', cx: d.hit.x, cy: d.hit.y, r: 10 }, g);
    };
    const shift = (k, p) => {
      if (d.part === 'end') k[d.end] = { x: snap(p.x), y: snap(p.y) };
      else if (d.part === 'bend') k.pts[d.i] = { x: snap(p.x), y: snap(p.y) };
      else { // тело: весь кабель целиком
        const dx = snap(p.x - d.p0.x), dy = snap(p.y - d.p0.y), mv = (q) => ({ x: q.x + dx, y: q.y + dy });
        k.a = mv(d.o.a); k.b = mv(d.o.b); k.pts = d.o.pts.map(mv);
      }
    };
    $('#layer-cables').addEventListener('pointerdown', (e) => {
      const h = e.target.closest('[data-part]'), g = e.target.closest('.cable');
      if (!h || !g || !e.isPrimary || e.button !== 0 || state.get().simulating) return;
      const k = state.get().cables.find((x) => x.id === g.dataset.id);
      d = { id: k.id, part: h.dataset.part, end: h.dataset.end, core: h.dataset.core, i: +h.dataset.i, p0: world(e),
        o: { a: k.a, b: k.b, pts: k.pts }, sx: e.clientX, sy: e.clientY, live: false, key: '', min: e.pointerType === 'mouse' ? 4 : 10 };
      bus.emit('history:begin', {}); // всё перетаскивание = один шаг отмены
    });
    window.addEventListener('pointermove', (e) => {
      if (!d || !e.isPrimary) return;
      d.live ||= Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > d.min;
      if (!d.live) return;
      const p = world(e);
      if (d.part === 'tip') { aim(p); return; }
      const key = `${snap(p.x)},${snap(p.y)}`;
      if (key === d.key) return;
      d.key = key;
      state.patch((s) => { const k = s.cables.find((x) => x.id === d.id); if (k) shift(k, p); });
    });
    const stop = (cancel) => {
      if (!d) return;
      const x = d;
      d = null;
      ui().replaceChildren();
      if (x.part === 'tip' && x.live && !cancel) {
        state.patch((s) => {
          const k = s.cables.find((c) => c.id === x.id), slot = `${x.end}.${x.core}`;
          if (!k) return;
          if (x.hit) k.link[slot] = { c: x.hit.c, t: x.hit.t }; else delete k.link[slot];
          sync(s);
        });
      }
      bus.emit('history:end', {});
    };
    window.addEventListener('pointerup', () => stop(false));
    window.addEventListener('pointercancel', () => stop(true));
    bus.on('menu:open', () => stop(true));
    bus.on('pinch:start', () => stop(true));
  },
};
