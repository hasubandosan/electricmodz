// Меню элемента (ПКМ или долгое нажатие) и удаление компонента.
import { sync } from '../core/cables.js';

export default {
  id: 'menu',
  init({ bus, state, data }) {
    const box = Object.assign(document.createElement('div'), { className: 'menu', hidden: true });
    document.body.append(box);
    const close = () => { box.hidden = true; };
    // Авария меняет схему и сразу пересчитывает её; касание только пересчитывает.
    const change = (list, id, fn) => {
      state.patch((s) => fn(s[list].find((x) => x.id === id)));
      bus.emit('sim:run', {});
    };
    const items = (target) => {
      const { id, kind } = target;
      if (kind === 'cable') { // пункты кабеля добавляет cable_menu
        const list = [];
        bus.emit('menu:items', { ...target, add: (text, fn) => list.push([text, fn]) });
        return list;
      }
      if (target.part === 'bend') {
        return state.get().simulating ? [] : [['Убрать изгиб', () => bus.emit('wire:remove', target)]];
      }
      const s = state.get(), c = kind === 'comp' && s.components.find((x) => x.id === id);
      const list = [];
      if (c && c.state?.closed !== undefined) {
        const two = data.components.find((d) => d.id === c.type).behavior.kind === 'changeover';
        list.push([two ? 'Переключить' : c.state.closed ? 'Выключить' : 'Включить', () => bus.emit('component:toggle', { id })]);
      }
      const touch = () => bus.emit('sim:run', { touch: { kind, id } });
      const def = c ? data.components.find((d) => d.id === c.type) : null;
      if (def?.behavior.kind === 'load' && def.behavior.earth) {
        const on = !!c.props?.fault;
        list.push([on ? 'Убрать пробой' : 'Пробой на корпус', () => change('components', id, (x) => { x.props = { ...x.props, fault: !on }; })],
          ['Коснуться корпуса', touch]);
      }
      if (!c) {
        const cut = !!s.wires.find((w) => w.id === id)?.broken;
        list.push([cut ? 'Восстановить провод' : 'Оборвать провод', () => change('wires', id, (x) => { x.broken = !cut; })],
          ['Коснуться провода', touch]);
        bus.emit('menu:items', { ...target, add: (text, fn) => list.push([text, fn]) });
      }
      list.push(['Свойства', () => {
        bus.emit('component:select', { id });
        bus.emit('panel:open', { name: 'right' }); // на телефоне инспектор скрыт
      }]);
      if (!s.simulating) list.push(['Удалить', () => bus.emit(c ? 'component:remove' : 'wire:remove', { id })]);
      return list;
    };
    bus.on('menu:open', (target) => {
      box.replaceChildren(...items(target).map(([text, run]) => {
        const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text });
        b.addEventListener('click', () => { close(); run(); });
        return b;
      }));
      box.hidden = !box.firstChild;
      if (box.hidden) return;
      const r = box.getBoundingClientRect();
      box.style.left = `${Math.max(4, Math.min(target.x + 4, innerWidth - r.width - 4))}px`;
      box.style.top = `${Math.max(4, Math.min(target.y + 4, innerHeight - r.height - 4))}px`;
      box.firstChild.focus({ preventScroll: true });
    });
    bus.on('component:remove', ({ id }) => {
      state.patch((s) => {
        s.components = s.components.filter((c) => c.id !== id);
        s.wires = s.wires.filter((w) => w.from.c !== id && w.to.c !== id);
        sync(s); // жилы кабелей на удалённых клеммах отцепляются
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
