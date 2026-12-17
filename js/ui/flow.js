// Анимация тока (E11): точки бегут по проводам. Скорость = ток, густота и яркость = напряжение («напор»).
import { el, termPos } from './svg.js';
import { wireD } from './wire_geo.js';
import { corePath, coreWidth } from './cable_geo.js';

const WIDTH = { 1.5: 2, 2.5: 3, 4: 4, 6: 5 }, REF = 230;
export const speed = (amps) => Math.min(170, 14 + 28 * Math.sqrt(amps));            // пикс/с
export const gap = (volts) => 24 / Math.min(1.8, Math.max(0.3, volts / REF));        // пикс между точками
export const glow = (volts) => Math.min(1, Math.max(0.25, 0.25 + 0.75 * volts / REF));

export default {
  id: 'flow',
  init({ bus, state, data, $ }) {
    const defs = Object.fromEntries(data.components.map((d) => [d.id, d]));
    let report = null, on = true;
    try { on = localStorage.getItem('flow:off') !== '1'; } catch { /* без хранилища */ }
    const btn = Object.assign(document.createElement('button'), { type: 'button',
      title: 'Скорость точек = ток, густота и яркость = напряжение' });
    const draw = () => {
      let layer = $('#layer-flow');
      if (!layer) { layer = el('g', { id: 'layer-flow', 'pointer-events': 'none' }); ($('#layer-cables') ?? $('#layer-wires')).after(layer); }
      layer.replaceChildren();
      btn.textContent = on ? 'Анимация: вкл' : 'Анимация: выкл';
      if (!on || !report) return;
      const s = state.get(), bad = new Set(report.issues.filter((i) => i.severity === 'error').flatMap((i) => i.refs));
      for (const f of report.wires.filter((x) => x.dir)) {
        const w = s.wires.find((x) => x.id === f.id), a = s.components.find((c) => c.id === w?.from.c),
          b = s.components.find((c) => c.id === w?.to.c);
        if (!a || !b) continue;
        const p = gap(f.voltageV), pa = termPos(a, defs[a.type], w.from.t), pb = termPos(b, defs[b.type], w.to.t);
        const k = w.cable && s.cables.find((x) => x.id === w.cable), d = k ? corePath(k, w.core, pa, pb) : wireD(pa, pb, w.pts);
        el('path', { class: `flow${bad.has(f.id) ? ' hot' : ''}`, d, 'stroke-dasharray': `0.1 ${p - 0.1}`,
          style: `stroke-width:${k ? coreWidth(k) + 1.5 : (WIDTH[w.section] ?? 2) + 2.5};opacity:${glow(f.voltageV)};--p:${p}px;--s:${-f.dir};--dur:${p / speed(f.currentA)}s` }, layer);
      }
    };
    btn.addEventListener('click', () => {
      on = !on;
      try { localStorage.setItem('flow:off', on ? '0' : '1'); } catch { /* без хранилища */ }
      draw();
    });
    $('#toolbar').append(btn);
    bus.on('sim:report', (p) => { report = p.report; draw(); });
    draw();
  },
};
