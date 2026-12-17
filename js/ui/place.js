// Размещение выбранного в палитре компонента кликом по полю (контракт 3.8).
import { seat } from './din.js';

export default {
  id: 'place',
  init({ bus, state, data, $ }) {
    const svg = $('#field'), snap = (v) => Math.round(v / 12) * 12;
    let pick = null;
    bus.on('palette:pick', ({ type }) => {
      pick = type;
      svg.style.cursor = type ? 'copy' : '';
    });
    const put = ({ x, y }) => {
      if (!pick || state.get().simulating) return;
      const type = pick, def = data.components.find((d) => d.id === type);
      let at;
      state.patch((s) => {
        let i = 1;
        while (s.components.some((c) => c.id === `${type}-${i}`)) i++;
        const c = { id: `${type}-${i}`, type, x: snap(x), y: snap(y),
          props: structuredClone(def.defaults?.props ?? {}), state: structuredClone(def.defaults?.state ?? {}) };
        at = seat(s, data.components, c, c.x, c.y); // аппарат садится на рейку рядом
        s.components.push(Object.assign(c, at));
      });
      bus.emit('canvas:place', { type, x: at.x, y: at.y });
      bus.emit('palette:pick', { type: null });
    };
    bus.on('canvas:click', put);
    // Клик по самой рейке (она не пустое место) тоже ставит выбранный аппарат.
    $('#layer-comps').addEventListener('click', (e) => {
      if (!pick || !e.target.closest('.comp.rail')) return;
      const p = new DOMPoint(e.clientX, e.clientY).matrixTransform($('#viewport').getScreenCTM().inverse());
      put(p);
    });
  },
};
