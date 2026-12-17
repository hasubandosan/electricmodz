// Отрисовка кабелей (E06): оболочка, жилы, ручки концов, изгибов и кончиков жил. Слой g#layer-cables над компонентами.
import { el, termPos } from './svg.js';
import { corePath, tipOf, sheathPath, sheathWidth, coreWidth } from './cable_geo.js';
import { CORE_COLOR } from '../core/cables.js';
import { share } from '../sim/ampacity.js';

export default {
  id: 'cable',
  init({ bus, state, data, $ }) {
    const defs = Object.fromEntries(data.components.map((d) => [d.id, d]));
    const layer = el('g', { id: 'layer-cables' });
    $('#layer-comps').after(layer);
    $('#layer-overlay').after(el('g', { id: 'layer-cable-ui' }));
    let sel = null, report = null;
    const term = (s, t) => {
      const c = t && s.components.find((x) => x.id === t.c);
      return c && defs[c.type] ? termPos(c, defs[c.type], t.t) : null;
    };
    const draw = () => {
      const s = state.get(), amps = new Map((report?.wires ?? []).map((w) => [w.id, w.currentA]));
      const bad = new Set((report?.issues ?? []).filter((i) => i.severity !== 'ok').flatMap((i) => i.refs));
      layer.replaceChildren();
      for (const k of s.cables) {
        const flag = `${sel === k.id ? ' selected' : ''}${k.cores.some((c) => bad.has(`${k.id}.${c}`)) ? ' bad' : ''}`;
        const g = el('g', { class: `cable${flag}`, 'data-id': k.id }, layer);
        el('path', { class: 'sheath', d: sheathPath(k), style: `stroke-width:${sheathWidth(k)}` }, g);
        el('path', { class: 'chit', d: sheathPath(k), 'data-part': 'body' }, g);
        for (const core of k.cores) {
          const d = corePath(k, core, term(s, k.link[`a.${core}`]), term(s, k.link[`b.${core}`]));
          el('path', { class: `core${k.broken?.[core] ? ' broken' : ''}`, d,
            style: `stroke:var(--w-${CORE_COLOR[core] ?? 'brown'});stroke-width:${coreWidth(k)}` }, g);
        }
        for (const end of ['a', 'b']) el('circle', { class: 'cend', cx: k[end].x, cy: k[end].y, r: 8, 'data-part': 'end', 'data-end': end }, g);
        k.pts.forEach((p, i) => el('circle', { class: 'cbend', cx: p.x, cy: p.y, r: 6, 'data-part': 'bend', 'data-i': i }, g));
        for (const end of ['a', 'b']) {
          for (const core of k.cores) {
            const p = tipOf(k, end, core), to = k.link[`${end}.${core}`], A = amps.get(`${k.id}.${core}`);
            const tip = el('circle', { class: 'ctip', cx: p.x, cy: p.y, r: 6, style: `fill:var(--w-${CORE_COLOR[core] ?? 'brown'})`,
              'data-part': 'tip', 'data-end': end, 'data-core': core }, g);
            el('title', {}, tip).textContent = `${core}: ${to ? `${to.c}.${to.t}` : 'свободна'}${A ? `, ${A} А (${share(k.section, A)}%)` : ''}`;
          }
        }
      }
    };
    layer.addEventListener('click', (e) => {
      const g = e.target.closest('.cable');
      if (g) bus.emit('component:select', { id: g.dataset.id });
    });
    bus.on('state:changed', draw);
    bus.on('sim:report', (p) => { report = p.report; draw(); });
    bus.on('component:select', ({ id }) => { sel = id; draw(); });
    bus.on('reset', () => { sel = null; report = null; });
    draw();
  },
};
