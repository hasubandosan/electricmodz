// Уровни: список, цель, подсказка, сохранение прогресса; reset возвращает стартовую схему.
import { check } from '../sim/levelcheck.js';

const KEY = 'electricmodz.v1';
const read = () => {
  try { return { levels: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { levels: {} }; }
};
const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* без сохранения */ } };
const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });

export default {
  id: 'levels',
  init({ bus, state, data, $ }) {
    const box = $('#levels');
    const goal = make('p', 'goal', ''), hint = make('details', 'hint', ''), tip = make('div', '', '');
    hint.append(make('summary', '', 'Подсказка'), tip);
    let n = 0;
    const buttons = data.levels.map((l) => {
      const b = make('button', l.sandbox ? 'item sandbox' : 'item', l.sandbox ? l.title : `${++n}. ${l.title}`);
      b.type = 'button';
      b.addEventListener('click', () => bus.emit('level:load', { levelId: l.id }));
      return b;
    });
    box.append(...buttons, goal, hint);
    const saved = read();
    const mark = () => buttons.forEach((b, i) => b.classList.toggle('passed', !!saved.levels[data.levels[i].id]?.passed));
    mark();

    bus.on('level:load', ({ levelId }) => {
      const level = data.levels.find((l) => l.id === levelId);
      if (!level) return;
      bus.emit('component:select', { id: null });
      bus.emit('sim:report', { report: null });
      saved.last = levelId;
      const { components, wires, cables = [] } = saved.levels[levelId]?.wires ? saved.levels[levelId] : level.start;
      state.set(structuredClone({ levelId, components, wires, cables }));
      buttons.forEach((b, i) => b.classList.toggle('active', data.levels[i] === level));
      goal.textContent = level.goal;
      tip.textContent = level.hint;
      hint.open = false;
      bus.emit('level:loaded', { level });
    });
    bus.on('state:changed', ({ state: s }) => {
      if (!s.levelId) return;
      saved.levels[s.levelId] = { ...saved.levels[s.levelId], components: s.components, wires: s.wires, cables: s.cables };
      write(saved);
    });
    bus.on('sim:report', ({ report }) => {
      const s = state.get(), level = data.levels.find((l) => l.id === s.levelId);
      if (!report || !level || !check(level, s, report).passed) return;
      saved.levels[s.levelId] = { ...saved.levels[s.levelId], passed: true };
      write(saved);
      mark();
    });
    bus.on('reset', () => {
      const { levelId } = state.get();
      delete saved.levels[levelId]?.components;
      delete saved.levels[levelId]?.wires;
      delete saved.levels[levelId]?.cables;
      bus.emit('level:load', { levelId });
    });
    const last = data.levels.some((l) => l.id === saved.last) ? saved.last : data.levels[0].id;
    bus.emit('level:load', { levelId: last });
  },
};
