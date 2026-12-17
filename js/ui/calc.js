// Расчёт по жилам в инспекторе: ток, мощность и загрузка относительно допустимого тока сечения.
import { AMPACITY, MAX_BREAKER, loadRows } from '../sim/ampacity.js';

const make = (tag, cls, text = '') => Object.assign(document.createElement(tag), { className: cls, textContent: text });

export default {
  id: 'calc',
  init({ bus, state, $ }) {
    const box = $('#inspector');
    let sel = null, report = null;
    const show = () => {
      box.querySelector('.calc')?.remove();
      const s = state.get(), k = s.cables.find((x) => x.id === sel), w = s.wires.find((x) => x.id === sel && !x.cable), item = k ?? w;
      if (!item) return;
      const wires = k ? k.cores.map((core) => ({ id: `${k.id}.${core}`, name: core })) : [{ id: w.id, name: 'Жила' }];
      const div = make('div', 'calc');
      div.append(make('p', 'dim', `Медь ${item.section} мм²: допустимый ток ${AMPACITY[item.section]} А, автомат не выше ${MAX_BREAKER[item.section]} А.`));
      for (const r of loadRows(report, wires, item.section)) {
        const text = r.known ? `${r.name}: ${r.currentA} А${r.powerW ? ` · ${r.powerW} Вт` : ''} · ${r.pct}% допустимого` : `${r.name}: ${report ? 'тока нет' : '—'}`;
        div.append(make('div', r.pct > 100 ? 'over' : '', text));
      }
      if (!report) div.append(make('p', 'dim', 'Нажмите «Проверить»: появятся токи.'));
      box.append(div);
    };
    bus.on('component:select', ({ id }) => { sel = id; show(); });
    bus.on('state:changed', show);
    bus.on('sim:report', (p) => { report = p.report; show(); });
  },
};
