// Одиночная жила (W01): кнопка «Одиночная жила», клемма → изгибы кликами по полю → клемма. Esc отменяет.
import { el } from './svg.js';
import { wireD } from './wire_geo.js';
import { run } from '../sim/engine.js';

const COLOR = { L: 'brown', N: 'blue', PE: 'yellowgreen' };
const end = (t) => ({ c: t.dataset.c, t: t.dataset.t });
const snap = (v) => Math.round(v / 12) * 12;
const same = (p, q) => p.c === q.c && p.t === q.t;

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
    const world = (e) => {
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('#viewport').getScreenCTM().inverse());
      return { x: snap(p.x), y: snap(p.y), ux: 0, uy: 0 };
    };
    const preview = (cur) => line.node.setAttribute('d', wireD(line.p, { ux: 0, uy: 0, ...(cur ?? pts.at(-1) ?? line.p) }, pts));

    const connect = (a, b, bends) => state.patch((s) => {
      if (s.wires.some((w) => (same(w.from, a) && same(w.to, b)) || (same(w.from, b) && same(w.to, a)))) return;
      let i = 1;
      while (s.wires.some((w) => w.id === `w${i}`)) i++;
      const wire = { id: `w${i}`, from: a, to: b, color: 'brown', section: 1.5, ...(bends.length && { pts: bends }) };
      s.wires.push(wire);
      // Цвет по метке, которую движок находит на новом проводе; иначе по именам клемм.
      const { label } = run(s, data.components).wires.find((w) => w.id === wire.id);
      wire.color = COLOR[label] ?? COLOR[a.t] ?? COLOR[b.t] ?? 'brown';
    });

    $('#layer-comps').addEventListener('click', (e) => {
      const t = e.target.closest('.term');
      if (!on || !t || state.get().simulating) return;
      const to = end(t), a = from, bends = pts;
      cancel();
      if (!a) {
        from = to;
        const p = { x: +t.dataset.x, y: +t.dataset.y };
        el('circle', { class: 'pending', cx: p.x, cy: p.y, r: 9 }, overlay);
        line = { p: { ...p, ux: 0, uy: 0 }, node: el('path', { class: 'preview' }, overlay) };
      } else if (!same(a, to)) {
        connect(a, to, bends);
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
    bus.on('wire:remove', ({ id, part, i }) => state.patch((s) => {
      if (part === 'bend') s.wires.find((w) => w.id === id)?.pts?.splice(+i, 1);
      else s.wires = s.wires.filter((w) => w.id !== id);
    }));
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
