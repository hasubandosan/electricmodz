// Инспектор: параметры выбранного компонента (options) или провода (сечение, цвет).
import { TYPES, SECTIONS, sync } from '../core/cables.js';

const COLORS = { brown: 'коричневый', red: 'красный', black: 'чёрный', blue: 'синий',
  yellowgreen: 'жёлто-зелёный', white: 'белый', orange: 'оранжевый' };
const NAMES = { rating: 'Номинал, А', curve: 'Характеристика', powerW: 'Мощность, Вт', fault: 'Пробой на корпус', umax: 'Отключать выше, В', umin: 'Отключать ниже, В', modules: 'Длина, мест 1P' };
const make = (tag, text = '') => Object.assign(document.createElement(tag), { textContent: text });

export default {
  id: 'inspector',
  init({ bus, state, data, $ }) {
    const box = $('#inspector');
    let sel = null;
    const field = (name, values, value, apply, label = (v) => v) => {
      const row = make('label', name), input = make('select');
      row.className = 'field';
      input.dataset.name = name;
      input.append(...values.map((v) => new Option(label(v), v, false, v === value)));
      input.addEventListener('change', () => {
        const next = values.find((v) => String(v) === input.value);
        bus.emit('sim:report', { report: null });
        state.patch((s) => apply(s, next));
      });
      row.append(input);
      return row;
    };
    const show = () => {
      const s = state.get();
      const w = s.wires.find((x) => x.id === sel), c = s.components.find((x) => x.id === sel), k = s.cables.find((x) => x.id === sel);
      box.replaceChildren();
      const edit = (list, fn) => (draft, v) => fn(draft[list].find((x) => x.id === sel), v);
      if (k) {
        const at = (t) => (t ? `${t.c}.${t.t}` : 'свободна');
        box.append(make('p', `${TYPES[k.type]?.label ?? 'Кабель'} (${k.id})`),
          field('Сечение, мм²', SECTIONS, k.section, (d, v) => { d.cables.find((x) => x.id === sel).section = v; sync(d); }),
          ...k.cores.map((core) => make('div', `${core}: ${at(k.link[`a.${core}`])} — ${at(k.link[`b.${core}`])}`)));
      } else if (w) {
        box.append(make('p', `Провод ${w.from.c}.${w.from.t} → ${w.to.c}.${w.to.t}`),
          field('Сечение, мм²', [1.5, 2.5, 4, 6], w.section, edit('wires', (x, v) => { x.section = v; })),
          field('Цвет', Object.keys(COLORS), w.color, edit('wires', (x, v) => { x.color = v; }), (v) => COLORS[v]));
      } else if (c) {
        const def = data.components.find((d) => d.id === c.type);
        box.append(make('p', def.label), ...Object.entries(def.options ?? {}).map(([key, values]) =>
          field(NAMES[key] ?? key, values, c.props?.[key] ?? def.defaults?.props?.[key],
            edit('components', (x, v) => { x.props = { ...x.props, [key]: v }; }),
            (v) => (typeof v === 'boolean' ? (v ? 'да' : 'нет') : v))));
      } else {
        sel = null;
        box.append(make('p', 'Кликните по проводу или компоненту.'));
      }
    };
    $('#layer-wires').addEventListener('click', (e) => {
      const hit = e.target.closest('.hit');
      if (hit) bus.emit('component:select', { id: hit.dataset.id });
    });
    bus.on('component:select', ({ id }) => { sel = id; show(); });
    bus.on('state:changed', show);
    show();
  },
};
