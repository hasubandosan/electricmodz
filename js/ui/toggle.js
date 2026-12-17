// Переключение выключателя/автомата: событие component:toggle; в симуляции ещё и одиночный клик.
export default {
  id: 'toggle',
  init({ bus, state, $ }) {
    bus.on('component:toggle', ({ id }) => {
      state.patch((s) => {
        const c = s.components.find((x) => x.id === id);
        if (c?.state?.closed !== undefined) c.state.closed = !c.state.closed;
      });
      if (state.get().simulating) bus.emit('sim:run', {});
    });
    $('#layer-comps').addEventListener('click', (e) => {
      const g = e.target.closest('.switch, .breaker, .rcd, .relay');
      if (g && !e.target.closest('.term') && state.get().simulating) bus.emit('component:toggle', { id: g.dataset.id });
    });
  },
};
