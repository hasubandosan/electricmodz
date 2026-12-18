// Пункты меню элемента (не модуль): список [текст, действие] для компонента, провода, кабеля.
export const menuItems = ({ bus, state, data }, target) => {
  // Авария меняет схему и сразу пересчитывает её; касание только пересчитывает.
  const change = (list, id, fn) => {
    state.patch((s) => fn(s[list].find((x) => x.id === id)));
    bus.emit('sim:run', {});
  };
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
