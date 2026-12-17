// Уровни: список, цель и подсказка; level:load и reset загружают стартовую схему.
const make = (tag, cls, text) => Object.assign(document.createElement(tag), { className: cls, textContent: text });

export default {
  id: 'levels',
  init({ bus, state, data, $ }) {
    const box = $('#levels');
    const goal = make('p', 'goal', ''), hint = make('details', 'hint', ''), tip = make('div', '', '');
    hint.append(make('summary', '', 'Подсказка'), tip);
    const buttons = data.levels.map((l, i) => {
      const b = make('button', 'item', `${i + 1}. ${l.title}`);
      b.type = 'button';
      b.addEventListener('click', () => bus.emit('level:load', { levelId: l.id }));
      return b;
    });
    box.append(...buttons, goal, hint);

    bus.on('level:load', ({ levelId }) => {
      const level = data.levels.find((l) => l.id === levelId);
      if (!level) return;
      bus.emit('component:select', { id: null });
      bus.emit('sim:report', { report: null });
      state.set({ levelId, ...structuredClone(level.start) });
      buttons.forEach((b, i) => b.classList.toggle('active', data.levels[i] === level));
      goal.textContent = level.goal;
      tip.textContent = level.hint;
      hint.open = false;
      bus.emit('level:loaded', { level });
    });
    bus.on('reset', () => bus.emit('level:load', { levelId: state.get().levelId }));
    bus.emit('level:load', { levelId: data.levels[0].id });
  },
};
