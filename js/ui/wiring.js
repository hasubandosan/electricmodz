// Одиночная жила (W01): кнопка «Одиночная жила», клемма → изгибы кликами по полю → клемма. Esc отменяет.
import { wireD } from './wire_geo.js';
import { snap, toWorld } from './pointer.js';
import { begin, connect, same } from './wire_make.js';

const end = (t) => ({ c: t.dataset.c, t: t.dataset.t });

export default {
  id: 'wiring',
  init({ bus, state, data, $ }) {
    const svg = $('#field'), overlay = $('#layer-overlay');
    let on = false, from = null, line = null, pts = [], keep = false;
    const cancel = () => { from = line = null; pts = []; overlay.replaceChildren(); };
    const btn = Object.assign(document.createElement('button'), { type: 'button', className: 'item', textContent: 'Одиночная жила' });
    $('#cables').append(btn);
    const mode = (next) => {
      if (next === on) return;
      on = next;
      cancel();
      btn.classList.toggle('active', on);
      svg.classList.toggle('laying', on);
      if (on) { bus.emit('cable:pick', { type: null }); bus.emit('palette:pick', { type: null }); }
      bus.emit('wire:mode', { on });
    };
    btn.addEventListener('click', () => mode(!on));
    const world = (e) => { const p = toWorld($('#viewport'), e); return { x: snap(p.x), y: snap(p.y), ux: 0, uy: 0 }; };
    const preview = (cur) => line.node.setAttribute('d', wireD(line.p, { ux: 0, uy: 0, ...(cur ?? pts.at(-1) ?? line.p) }, pts));

    $('#layer-comps').addEventListener('click', (e) => {
      const t = e.target.closest('.term');
      if (!on || !t || state.get().simulating) return;
      const to = end(t), a = from, bends = pts;
      cancel();
      if (!a) {
        from = to;
        line = begin(overlay, { x: +t.dataset.x, y: +t.dataset.y });
      } else if (!same(a, to)) {
        connect(state, data.components, a, to, bends);
        bus.emit('wire:created', { from: a, to });
      }
    });
    svg.addEventListener('pointermove', (e) => { if (line) preview(world(e)); });
    bus.on('canvas:click', ({ x, y }) => {
      keep = true; // следом придёт component:select null: жилу не отменяем
      if (!line) return;
      const p = { x: snap(x), y: snap(y) }, last = pts.at(-1);
      if (!last || Math.hypot(p.x - last.x, p.y - last.y) >= 6) pts.push(p);
      preview();
    });
    bus.on('wire:cancel', cancel);
    bus.on('component:select', ({ id }) => { if (id === null && !keep) cancel(); keep = false; });
    bus.on('cable:pick', ({ type }) => { if (type) mode(false); });
    bus.on('palette:pick', ({ type }) => { if (type) mode(false); });
    bus.on('erase:mode', (p) => { if (p.on) mode(false); });
    bus.on('state:changed', ({ state: s }) => { btn.disabled = s.simulating; if (s.simulating) mode(false); });
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') { if (line) cancel(); else mode(false); } });
    bus.on('level:loaded', () => mode(false));
    bus.on('reset', cancel);
  },
};
