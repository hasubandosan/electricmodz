// Консоль отчёта: итог уровня и объяснения по issues (тексты из data/issues.json).
import { check } from '../sim/levelcheck.js';

const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });
const PROP = { rating: 'номинал, А', curve: 'характеристика', powerW: 'мощность, Вт' };

export default {
  id: 'console',
  init({ bus, state, data, $ }) {
    const box = $('#console');
    const idle = () => box.replaceChildren(make('p', 'hint', 'Соберите схему и нажмите «Проверить».'));
    // Невыполненные условия уровня, о которых не скажут сами issues.
    const need = (level, reason) => {
      const [kind, arg] = reason.split(':');
      if (kind === 'CABLE') return 'Проложите линию кабелем: одиночные жилы на этом уровне не засчитываются.';
      if (kind === 'SECTION') return `Сечение всех проводов должно быть не меньше ${level.pass.minSection} мм².`;
      if (kind === 'MISSING') return `Нужный результат не получен: ${data.issues[arg].title}.`;
      if (kind !== 'PROP') return null;
      const p = level.pass.props.find((x) => `${x.ref}.${x.prop}` === arg);
      return `Для элемента ${p.ref} задайте ${PROP[p.prop] ?? p.prop}: ${p.eq}.`;
    };
    bus.on('sim:report', ({ report }) => {
      if (!report) return idle();
      const s = state.get(), level = data.levels.find((l) => l.id === s.levelId);
      const { passed, reasons } = check(level, s, report);
      // Касание — разовая проба, а не проверка уровня.
      const touch = report.issues.some((i) => i.code.startsWith('TOUCH_'));
      box.replaceChildren(touch ? make('p', 'verdict', 'Проверка касанием') : level.sandbox ? make('p', 'verdict', 'Песочница: свободная схема') : make('p', passed ? 'verdict ok' : 'verdict error',
        reasons.includes('MAINS') ? '⚡ Аварийный режим сети' : passed ? '✔ Уровень пройден' : '✖ Уровень не пройден'));
      for (const r of touch ? [] : reasons) {
        const text = need(level, r);
        if (text) box.append(make('p', 'need', text));
      }
      if (s.components.some((c) => c.state?.closed === false)) {
        box.append(make('p', 'hint', 'Есть выключенный выключатель или автомат: обрыв за ним ожидаем.'));
      }
      for (const i of report.issues) {
        const t = data.issues[i.code], item = make('section', 'issue', '');
        item.append(make('h3', i.severity, t.title), make('p', '', t.explain));
        if (i.severity !== 'ok' && t.fix) item.append(make('p', 'hint', `Как исправить: ${t.fix}`));
        box.append(item);
      }
    });
    idle();
  },
};
