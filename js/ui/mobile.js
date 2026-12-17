// Телефон: вкладки панелей и строка с итогом поверх поля (видны только в узкой раскладке).
const TABS = [['', 'Схема'], ['left', 'Уровни и детали'], ['right', 'Свойства и итог']];
const make = (tag, props) => Object.assign(document.createElement(tag), props);

export default {
  id: 'mobile',
  init({ bus, $ }) {
    const nav = make('nav', { id: 'tabs' });
    const peek = make('button', { id: 'peek', type: 'button', hidden: true });
    const open = (name) => {
      document.body.dataset.panel = name;
      buttons.forEach((b, i) => b.setAttribute('aria-pressed', TABS[i][0] === name));
    };
    const buttons = TABS.map(([name, text]) => {
      const b = make('button', { type: 'button', textContent: text });
      b.addEventListener('click', () => { open(name); if (name === 'right') $('#right').scrollTop = 0; });
      return b;
    });
    const say = (text) => { peek.textContent = text; peek.hidden = !text; };
    nav.append(...buttons);
    $('#app').append(nav);
    $('#stage').append(peek);
    peek.addEventListener('click', () => { open('right'); $('#console').scrollIntoView(); });
    bus.on('panel:open', ({ name }) => open(name));
    bus.on('palette:pick', ({ type }) => {
      if (type) open('');
      say(type ? 'Тапните по полю, чтобы поставить деталь' : '');
    });
    bus.on('wire:mode', ({ on }) => {
      if (on) open('');
      say(on ? 'Клемма → точки изгиба на поле → клемма' : '');
    });
    // Консоль подписана раньше, поэтому текст отчёта в ней уже готов.
    bus.on('sim:report', ({ report }) => say(report
      ? [$('#console .verdict'), $('#console .issue h3')].map((n) => n?.textContent).filter(Boolean).join(' · ') : ''));
    open('');
  },
};
