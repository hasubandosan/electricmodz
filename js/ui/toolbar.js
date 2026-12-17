// Тулбар: «Проверить» и «Сброс».
export default {
  id: 'toolbar',
  init({ bus, $ }) {
    const button = (text, evt, cls = '') => {
      const b = Object.assign(document.createElement('button'), { type: 'button', textContent: text, className: cls });
      b.addEventListener('click', () => bus.emit(evt, {}));
      return b;
    };
    $('#toolbar').append(button('Проверить', 'sim:run', 'primary'), button('Сброс', 'reset'));
  },
};
