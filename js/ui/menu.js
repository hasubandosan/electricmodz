// Меню элемента (ПКМ или долгое нажатие) и удаление компонента.
export default {
  id: 'menu',
  init({ bus, state, data }) {
    const box = Object.assign(document.createElement('div'), { className: 'menu', hidden: true });
    document.body.append(box);
    const close = () => { box.hidden = true; };
    const items = ({ id, kind }) => {
      const s = state.get(), c = kind === 'comp' && s.components.find((x) => x.id === id);
      const list = [];
      if (c && c.state?.closed !== undefined) {
        const two = data.components.find((d) => d.id === c.type).behavior.kind === 'changeover';
        list.push([two ? 'Переключить' : c.state.closed ? 'Выключить' : 'Включить', () => bus.emit('component:toggle', { id })]);
      }
      list.push(['Свойства', () => bus.emit('component:select', { id })]);
      if (!s.simulating) list.push(['Удалить', () => bus.emit(c ? 'component:remove' : 'wire:remove', { id })]);
      return list;
    };
    bus.on('menu:open', (target) => {
      box.replaceChildren(...items(target).map(([text, run]) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
        b.addEventListener('click', () => { close(); run(); });
        return b;
      }));
      box.hidden = false;
      const r = box.getBoundingClientRect();
      box.style.left = `${Math.max(4, Math.min(target.x + 4, innerWidth - r.width - 4))}px`;
      box.style.top = `${Math.max(4, Math.min(target.y + 4, innerHeight - r.height - 4))}px`;
      box.firstChild.focus({ preventScroll: true });
    });
    bus.on('component:remove', ({ id }) => {
      state.patch((s) => {
        s.components = s.components.filter((c) => c.id !== id);
        s.wires = s.wires.filter((w) => w.from.c !== id && w.to.c !== id);
      });
      bus.emit('component:select', { id: null });
    });
    document.addEventListener('pointerdown', (e) => { if (!box.contains(e.target)) close(); }, true);
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') close(); });
    document.addEventListener('wheel', close, { passive: true });
    window.addEventListener('resize', close);
    bus.on('state:changed', close);
    bus.on('level:loaded', close);
  },
};
