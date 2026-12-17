// Кнопка «Удаление»: режим для телефона, где тап по элементу удаляет его.
export default {
  id: 'erase',
  init({ bus, $ }) {
    const svg = $('#field');
    let on = false;
    const btn = Object.assign(document.createElement('button'), { type: 'button', textContent: 'Удаление' });
    const set = (next) => {
      on = next;
      btn.classList.toggle('danger-on', on);
      btn.setAttribute('aria-pressed', on);
      svg.classList.toggle('erase', on);
      bus.emit('erase:mode', { on });
    };
    btn.addEventListener('click', () => {
      bus.emit('palette:pick', { type: null });
      bus.emit('wire:cancel', {});
      bus.emit('cable:pick', { type: null });
      set(!on);
    });
    $('#toolbar').append(btn);
    set(false);
    bus.on('state:changed', ({ state: s }) => { btn.disabled = s.simulating; if (s.simulating) set(false); });
    bus.on('palette:pick', ({ type }) => { if (type) set(false); });
    bus.on('level:loaded', () => set(false));
    document.addEventListener('keydown', (e) => { if (e.key === 'Escape') set(false); });
  },
};
