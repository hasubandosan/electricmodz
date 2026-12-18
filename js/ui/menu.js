// Меню элемента (ПКМ или долгое нажатие) и удаление компонента.
import { sync } from '../core/cables.js';
import { menuItems } from './menu_items.js';

export default {
  id: 'menu',
  init(ctx) {
    const { bus, state } = ctx;
    const box = Object.assign(document.createElement('div'), { className: 'menu', hidden: true });
    document.body.append(box);
    const close = () => { box.hidden = true; };
    bus.on('menu:open', (target) => {
      box.replaceChildren(...menuItems(ctx, target).map(([text, run]) => {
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
