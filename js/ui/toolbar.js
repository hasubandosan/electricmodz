// Тулбар: «Проверить», режим симуляции и «Сброс».
export default {
  id: 'toolbar',
  init({ bus, state, $ }) {
    const button = (text, evt, cls = '') => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, className: cls });
      b.addEventListener('click', () => bus.emit(evt, {}));
      return b;
    };
    const sim = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Симуляция' });
    sim.addEventListener('click', () => {
      bus.emit('palette:pick', { type: null });
      state.patch((s) => { s.simulating = !s.simulating; });
      if (state.get().simulating) bus.emit('sim:run', {});
    });
    bus.on('state:changed', ({ state: s }) => {
      sim.textContent = s.simulating ? 'Остановить симуляцию' : 'Симуляция';
    });
    $('#toolbar').append(button('Проверить', 'sim:run', 'primary'), sim, button('Сброс', 'reset'));
  },
};
