// Перенос конца одиночной жилы на другую клемму (W02): кольца на концах выбранной жилы, тянуть к клемме.
import { el } from './svg.js';
import { toWorld } from './pointer.js';
import { nearTerm } from './cable_move.js';
import { moveEnd } from './wire_end.js';
import { drawRings, drawAim } from './wire_aim.js';

export default {
  id: 'wire_move',
  init({ bus, state, data, $ }) {
    const vp = $('#viewport'), defs = Object.fromEntries(data.components.map((c) => [c.id, c]));
    const ui = el('g', { id: 'layer-wire-ui' }, vp), rings = el('g', {}, ui), aim = el('g', {}, ui);
    const off = {}; // режимы, в которых кольца мешают клемме: wire, erase, cable
    let sel = null, d = null;
    const draw = () => {
      rings.replaceChildren();
      const s = state.get(), w = s.wires.find((x) => x.id === sel && !x.cable);
      if (w && !s.simulating && !Object.values(off).some(Boolean)) drawRings(rings, s, defs, w);
    };
    const aimAt = (p) => {
      const s = state.get(), w = s.wires.find((x) => x.id === d.id), near = nearTerm(vp, p);
      aim.replaceChildren();
      if (!w) return;
      d.hit = near && moveEnd(structuredClone(s), d.id, d.end, near) ? near : null; // только допустимые клеммы
      drawAim(aim, s, defs, w, d.end, p, d.hit);
    };
    rings.addEventListener('pointerdown', (e) => {
      const h = e.target.closest('.wend');
      if (!h || !e.isPrimary || e.button !== 0) return;
      d = { id: h.dataset.id, end: h.dataset.end, sx: e.clientX, sy: e.clientY, live: false, hit: null, min: e.pointerType === 'mouse' ? 4 : 10 };
      bus.emit('history:begin', {}); // перенос = один шаг отмены
    });
    window.addEventListener('pointermove', (e) => {
      if (!d || !e.isPrimary) return;
      d.live ||= Math.hypot(e.clientX - d.sx, e.clientY - d.sy) > d.min;
      if (d.live) aimAt(toWorld(vp, e));
    });
    const stop = (cancel) => {
      if (!d) return;
      const x = d;
      d = null;
      aim.replaceChildren();
      if (x.live && x.hit && !cancel) state.patch((s) => { moveEnd(s, x.id, x.end, x.hit); });
      bus.emit('history:end', {});
    };
    window.addEventListener('pointerup', () => stop(false));
    window.addEventListener('pointercancel', () => stop(true));
    bus.on('menu:open', () => stop(true));
    bus.on('pinch:start', () => stop(true));
    bus.on('state:changed', draw);
    bus.on('component:select', ({ id }) => { sel = id; draw(); });
    bus.on('reset', () => { stop(true); sel = null; draw(); });
    bus.on('wire:mode', ({ on }) => { off.wire = on; draw(); });
    bus.on('erase:mode', ({ on }) => { off.erase = on; draw(); });
    bus.on('cable:pick', ({ type }) => { off.cable = !!type; draw(); });
    draw();
  },
};
