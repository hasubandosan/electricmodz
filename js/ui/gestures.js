// Жесты поля: колёсико, ПКМ/долгое нажатие (меню), двойной клик/тап (действие), режим удаления.
export default {
  id: 'gestures',
  init({ bus, state, $ }) {
    const svg = $('#field');
    let press = null, last = null, moved = false, swallow = false, erase = false, timer = 0;
    const find = (node) => {
      const hit = node.closest('.hit'), comp = node.closest('.comp'), cab = node.closest('.cable');
      const bend = node.closest('.wbend');
      if (bend) return { id: bend.dataset.id, kind: 'wire', part: 'bend', i: bend.dataset.i };
      if (hit) return { id: hit.dataset.id, kind: 'wire' };
      if (cab) { // кабель: часть (body|end|bend|tip) и её адрес лежат в data-*
        const p = node.closest('[data-part]')?.dataset ?? {};
        return { id: cab.dataset.id, kind: 'cable', part: p.part ?? 'body', end: p.end, core: p.core, i: p.i };
      }
      return comp && { id: comp.dataset.id, kind: 'comp', term: !!node.closest('.term') };
    };
    const remove = (t) => bus.emit({ wire: 'wire:remove', cable: 'cable:remove' }[t.kind] ?? 'component:remove', t);
    const open = (t, x, y) => {
      clearTimeout(timer);
      if (press) press.done = true;
      swallow = true; // клик после меню не должен ничего делать
      if ($('#layer-overlay .pending')) bus.emit('wire:cancel', {});
      else if (t) bus.emit('menu:open', { ...t, x, y });
    };

    svg.addEventListener('pointerdown', (e) => {
      clearTimeout(timer);
      if (!e.isPrimary) { swallow = true; if (press) press.moved = true; return; } // второй палец
      swallow = moved = false;
      press = { x: e.clientX, y: e.clientY, button: e.button, touch: e.pointerType !== 'mouse', t: find(e.target) };
      if (press.touch && press.t) timer = setTimeout(() => open(press.t, press.x, press.y), 500);
    });
    window.addEventListener('pointermove', (e) => {
      if (!press || !e.isPrimary || Math.hypot(e.clientX - press.x, e.clientY - press.y) <= (press.touch ? 10 : 4)) return;
      press.moved = moved = true; // сдвиг = перетаскивание, не меню
      clearTimeout(timer);
    });
    window.addEventListener('pointerup', (e) => {
      const p = press;
      if (!e.isPrimary || !p) return;
      press = null;
      clearTimeout(timer);
      if (p.moved || p.done || !p.t) return;
      const { simulating } = state.get();
      if (p.button === 1) { if (!simulating) remove(p.t); return; }
      if (p.button !== 0) return;
      if (erase) { swallow = true; remove(p.t); return; }
      if (p.t.kind !== 'comp' || p.t.term) { last = null; return; }
      if (last?.id !== p.t.id || e.timeStamp - last.at > 350) { last = { id: p.t.id, at: e.timeStamp }; return; }
      last = null;
      // В симуляции первый клик уже переключил: второй только гасим.
      if (simulating) swallow = true;
      else bus.emit('component:toggle', { id: p.t.id });
    });
    window.addEventListener('pointercancel', () => { press = null; clearTimeout(timer); });
    svg.addEventListener('click', (e) => { if (swallow) e.stopPropagation(); }, true);
    svg.addEventListener('mousedown', (e) => { if (e.button === 1) e.preventDefault(); }); // без автопрокрутки
    svg.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      if (!moved && !press?.done) open(find(e.target), e.clientX, e.clientY);
    });
    bus.on('erase:mode', ({ on }) => { erase = on; });
  },
};
