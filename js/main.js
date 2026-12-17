// Точка входа: данные, шина, состояние, подключение модулей из modules.js.
import { createBus } from './core/bus.js';
import { createStore } from './core/store.js';
import { loadData } from './core/loader.js';
import modules from './modules.js';

const $ = (sel, root = document) => root.querySelector(sel);

async function start() {
  const bus = createBus(), data = await loadData();
  const ctx = { bus, state: createStore(bus), data, $ };
  window.__ctx = ctx; // отладка из консоли
  const loops = [];
  for (const id of modules) {
    const mod = (await import(`./${id}.js`)).default;
    mod.init(ctx);
    if (mod.update) loops.push(mod);
  }
  if (!loops.length) return;
  let last = performance.now();
  const tick = (t) => { loops.forEach((m) => m.update(ctx, (t - last) / 1000)); last = t; requestAnimationFrame(tick); };
  requestAnimationFrame(tick);
}

start().catch((err) => {
  const box = $('#boot-error');
  box.hidden = false;
  box.textContent = `Ошибка запуска: ${err.message}`;
  console.error(err);
});
