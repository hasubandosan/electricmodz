// Перерисовка схемы при state:changed; подсветка по sim:report (контракт 3.8).
import { el, termPos } from './svg.js';
import { wireD } from './wire_geo.js';
import { drawComp } from './render_comp.js';
import { share } from '../sim/ampacity.js';

const WIDTH = { 1.5: 2, 2.5: 3, 4: 4, 6: 5 };

export default {
  id: 'render',
  init({ bus, state, data, $ }) {
    const defs = Object.fromEntries(data.components.map((d) => [d.id, d]));
    let sel = null, report = null;
    const draw = () => {
      const s = state.get(), lw = $('#layer-wires'), lc = $('#layer-comps');
      lw.replaceChildren();
      lc.replaceChildren();
      const bad = new Set((report?.issues ?? []).filter((i) => i.severity !== 'ok').flatMap((i) => i.refs));
      const on = new Set((report?.loads ?? []).filter((l) => l.powered).map((l) => l.id));
      const trip = new Set(report?.tripped ?? []);
      const amps = new Map((report?.wires ?? []).map((x) => [x.id, x.currentA]));
      const rail = (c) => defs[c.type].role === 'rail';
      for (const c of [...s.components].sort((a, b) => rail(b) - rail(a))) {
        drawComp(lc, c, defs[c.type], { selected: c.id === sel, bad: bad.has(c.id), on: on.has(c.id), trip: trip.has(c.id) });
      }
      for (const w of s.wires) {
        if (w.cable) continue; // жилы кабелей рисует ui/cable
        const a = s.components.find((c) => c.id === w.from.c), b = s.components.find((c) => c.id === w.to.c);
        if (!a || !b) continue;
        const d = wireD(termPos(a, defs[a.type], w.from.t), termPos(b, defs[b.type], w.to.t), w.pts);
        const style = `stroke:var(--w-${w.color});stroke-width:${WIDTH[w.section] ?? 2}`;
        el('path', { class: `wire${w.broken ? ' broken' : ''}${bad.has(w.id) ? ' bad' : ''}${w.id === sel ? ' selected' : ''}`, d, style, 'data-id': w.id }, lw);
        const hit = el('path', { class: 'hit', d, 'data-id': w.id }, lw);
        el('title', {}, hit).textContent = `${w.color}, ${w.section} мм²${w.broken ? ', обрыв' : ''}${amps.get(w.id) ? `, ${amps.get(w.id)} А (${share(w.section, amps.get(w.id))}%)` : ''}`;
        if (w.id === sel && !s.simulating) {
          (w.pts ?? []).forEach((p, i) => el('circle', { class: 'wbend', cx: p.x, cy: p.y, r: 6, 'data-id': w.id, 'data-i': i }, lw));
        }
        if (w.broken) {
          const m = hit.getPointAtLength(hit.getTotalLength() / 2);
          el('text', { class: 'cut', x: m.x, y: m.y, 'text-anchor': 'middle', 'dominant-baseline': 'central' }, lw).textContent = '✕';
        }
      }
    };
    bus.on('state:changed', draw);
    bus.on('sim:report', (p) => { report = p.report; draw(); });
    bus.on('component:select', ({ id }) => { sel = id; draw(); });
    bus.on('reset', () => { sel = null; report = null; });
    $('#layer-comps').addEventListener('click', (e) => {
      const g = e.target.closest('.comp');
      if (g) bus.emit('component:select', { id: g.dataset.id });
    });
    draw();
  },
};
