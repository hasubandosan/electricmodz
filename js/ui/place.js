// Размещение выбранного в палитре компонента кликом по полю (контракт 3.8).
export default {
  id: 'place',
  init({ bus, state, data, $ }) {
    const svg = $('#field'), snap = (v) => Math.round(v / 12) * 12;
    let pick = null;
    bus.on('palette:pick', ({ type }) => {
      pick = type;
      svg.style.cursor = type ? 'copy' : '';
    });
    bus.on('canvas:click', ({ x, y }) => {
      if (!pick || state.get().simulating) return;
      const type = pick, def = data.components.find((d) => d.id === type);
      state.patch((s) => {
        let i = 1;
        while (s.components.some((c) => c.id === `${type}-${i}`)) i++;
        s.components.push({ id: `${type}-${i}`, type, x: snap(x), y: snap(y),
          props: structuredClone(def.defaults?.props ?? {}), state: structuredClone(def.defaults?.state ?? {}) });
      });
      bus.emit('canvas:place', { type, x: snap(x), y: snap(y) });
      bus.emit('palette:pick', { type: null });
    });
  },
};
