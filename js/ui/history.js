// История действий: кнопки ↶ ↷ и Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z.
import { createHistory } from './undo_stack.js';

export default {
  id: 'history',
  init({ bus, state, $ }) {
    const history = createHistory();
    const button = (text, label, fn) => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, title: label });
      b.setAttribute('aria-label', label);
      b.addEventListener('click', fn);
      $('#toolbar').append(b);
      return b;
    };
    const step = (dir) => {
      const snap = history[dir]();
      if (!snap) return;
      bus.emit('component:select', { id: null }); // отменяет и начатый провод
      state.patch((s) => Object.assign(s, snap));
      if (state.get().simulating) bus.emit('sim:run', {});
    };
    const back = button('↶', 'Отменить (Ctrl+Z)', () => step('undo'));
    const forward = button('↷', 'Повторить (Ctrl+Y)', () => step('redo'));
    const mark = () => { back.disabled = !history.canUndo(); forward.disabled = !history.canRedo(); };

    bus.on('state:changed', ({ state: s }) => { history.track(s); mark(); });
    bus.on('history:begin', () => history.begin());
    bus.on('history:end', () => { history.end(state.get()); mark(); });
    document.addEventListener('keydown', (e) => {
      // e.code не зависит от раскладки (русская «Я» = KeyZ).
      if (!(e.ctrlKey || e.metaKey) || e.altKey || !['KeyZ', 'KeyY'].includes(e.code)) return;
      e.preventDefault();
      step(e.code === 'KeyY' || e.shiftKey ? 'redo' : 'undo');
    });
    history.track(state.get());
    mark();
  },
};
