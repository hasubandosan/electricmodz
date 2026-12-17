// Палитра: кнопки компонентов текущего уровня; повторный клик или Esc отменяет выбор.
export default {
  id: 'palette',
  init({ bus, data, $ }) {
    const box = $('#palette');
    let pick = null;
    const show = (types) => box.replaceChildren(...types.map((type) => {
      const b = document.createElement('button');
      b.type = 'button';
      b.className = 'item';
      b.dataset.type = type;
      b.textContent = data.components.find((d) => d.id === type)?.label ?? type;
      b.addEventListener('click', () => bus.emit('palette:pick', { type: pick === type ? null : type }));
      return b;
    }));
    bus.on('level:loaded', ({ level }) => {
      bus.emit('palette:pick', { type: null });
      const extra = Object.entries({ jbox: 'splice', breaker1p: 'din' }) // гильза рядом с коробкой, рейка рядом с автоматом
        .filter(([has, add]) => level.palette.includes(has) && !level.palette.includes(add)).map(([, add]) => add);
      show([...level.palette, ...extra]);
    });
    bus.on('palette:pick', ({ type }) => {
      pick = type;
      for (const b of box.children) b.classList.toggle('active', b.dataset.type === type);
    });
    document.addEventListener('keydown', (e) => {
      if (e.key === 'Escape' && pick) bus.emit('palette:pick', { type: null });
    });
  },
};
