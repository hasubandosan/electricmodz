// Связка sim:run → движок → sim:report; изменение схемы снимает устаревший отчёт.
import { run } from '../sim/engine.js';

export default {
  id: 'simrun',
  init({ bus, state, data }) {
    bus.on('sim:run', () => bus.emit('sim:report', { report: run(state.get(), data.components) }));
    bus.on('state:changed', () => bus.emit('sim:report', { report: null }));
  },
};
