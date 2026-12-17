// Список приборов в инспекторе: выбор подставляет мощность (данные: def.appliances в components.json).
export default {
  id: 'appliance',
  init({ bus, state, data, $ }) {
    const box = $('#inspector');
    let sel = null;
    const show = () => {
      box.querySelector('.appl')?.remove();
      const c = state.get().components.find((x) => x.id === sel), def = c && data.components.find((d) => d.id === c.type);
      if (!def?.appliances) return;
      const row = Object.assign(document.createElement('label'), { className: 'field appl', textContent: 'Прибор' });
      const input = document.createElement('select');
      const cur = def.appliances.find((a) => a.id === c.props?.appliance && a.powerW === c.props?.powerW);
      input.append(new Option('своя мощность', '', false, !cur),
        ...def.appliances.map((a) => new Option(`${a.label}, ${a.powerW} Вт`, a.id, false, a === cur)));
      input.addEventListener('change', () => {
        const a = def.appliances.find((x) => x.id === input.value);
        bus.emit('sim:report', { report: null });
        state.patch((s) => {
          const t = s.components.find((x) => x.id === sel);
          const { appliance, ...rest } = t.props ?? {};
          t.props = a ? { ...rest, appliance: a.id, powerW: a.powerW } : rest; // «своя мощность» снимает метку прибора
        });
      });
      row.append(input);
      box.querySelector('p')?.after(row);
    };
    bus.on('component:select', ({ id }) => { sel = id; show(); });
    bus.on('state:changed', show);
  },
};
