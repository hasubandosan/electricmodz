// «Вся схема»: кнопка ⤢; на телефоне срабатывает сама при загрузке уровня и повороте.
const NARROW = '(max-width: 900px), (max-height: 500px) and (pointer: coarse)'; // как в css/mobile.css
const PAD = 24;

export default {
  id: 'fit',
  init({ bus, $ }) {
    const narrow = matchMedia(NARROW);
    const fit = () => {
      const r = $('#field').getBoundingClientRect(), b = $('#layer-comps').getBBox();
      if (!b.width || !r.width) return;
      const k = Math.max(0.25, Math.min(1, (r.width - 2 * PAD) / b.width, (r.height - 2 * PAD) / b.height));
      bus.emit('view:set', { k, x: (r.width - b.width * k) / 2 - b.x * k, y: (r.height - b.height * k) / 2 - b.y * k });
    };
    const auto = () => { if (narrow.matches) requestAnimationFrame(fit); };
    const btn = Object.assign(document.createElement('button'), { id: 'fit', type: 'button', textContent: '⤢', title: 'Вся схема' });
    btn.setAttribute('aria-label', 'Вся схема');
    btn.addEventListener('click', fit);
    $('#stage').append(btn);
    bus.on('level:loaded', auto);
    matchMedia('(orientation: portrait)').addEventListener('change', auto);
    auto();
  },
};
