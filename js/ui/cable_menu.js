// Меню кабеля (E06): пункты добавляются через menu:items; cable:remove удаляет кабель, изгиб или отсоединяет жилу.
import { sync, addBend } from '../core/cables.js';

export default {
  id: 'cable_menu',
  init({ bus, state, $ }) {
    const edit = (id, fn, rerun = false) => {
      state.patch((s) => { const k = s.cables.find((x) => x.id === id); if (k) fn(k); sync(s); });
      if (rerun || state.get().simulating) bus.emit('sim:run', {});
    };
    bus.on('menu:items', ({ id, part, end, core, i, x, y, add }) => {
      const s = state.get(), k = s.cables.find((c) => c.id === id);
      if (!k) return;
      if (part === 'body' && !s.simulating) {
        add('Добавить изгиб здесь', () => {
          const p = new DOMPoint(x, y).matrixTransform($('#viewport').getScreenCTM().inverse());
          edit(id, (c) => addBend(c, p));
        });
      }
      if (part === 'bend' && !s.simulating) add('Убрать изгиб', () => edit(id, (c) => c.pts.splice(+i, 1)));
      if (part === 'tip') {
        if (k.link[`${end}.${core}`] && !s.simulating) add('Отсоединить жилу', () => edit(id, (c) => { delete c.link[`${end}.${core}`]; }));
        if (k.link[`a.${core}`] && k.link[`b.${core}`]) {
          const cut = !!k.broken?.[core];
          add(cut ? 'Восстановить жилу' : 'Оборвать жилу', () => edit(id, (c) => { c.broken = { ...c.broken, [core]: !cut }; }, true));
          add('Коснуться жилы', () => bus.emit('sim:run', { touch: { kind: 'wire', id: `${id}.${core}` } }));
        }
      }
      add('Свойства', () => {
        bus.emit('component:select', { id });
        bus.emit('panel:open', { name: 'right' }); // на телефоне инспектор скрыт
      });
      if (!s.simulating) add('Удалить кабель', () => bus.emit('cable:remove', { id }));
    });
    bus.on('cable:remove', ({ id, part, i, end, core }) => {
      if (part === 'bend') { edit(id, (c) => c.pts.splice(+i, 1)); return; }
      if (part === 'tip') { edit(id, (c) => { delete c.link[`${end}.${core}`]; }); return; }
      state.patch((s) => { s.cables = s.cables.filter((c) => c.id !== id); sync(s); });
      bus.emit('component:select', { id: null });
    });
  },
};
