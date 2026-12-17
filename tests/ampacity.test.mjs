// Запуск: node tests/ampacity.test.mjs. Допустимые токи по сечению и строки расчёта жил.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';
import { addCable, sync } from '../js/core/cables.js';
import { AMPACITY, MAX_BREAKER, share, loadRows } from '../js/sim/ampacity.js';

const defs = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url)));
const comp = (id, type, props = {}, state = {}) => ({ id, type, x: 0, y: 0, props, state });
const t = (name, fn) => { fn(); console.log('ok  ', name); };

t('таблицы: растут с сечением, автомат защищает кабель', () => {
  const num = (o) => Object.keys(o).map(Number).sort((a, b) => a - b); // ключи 4 и 6 JS ставит раньше 1.5
  const secs = num(AMPACITY);
  assert.deepEqual(secs, num(MAX_BREAKER));
  secs.forEach((s, i) => { assert.ok(MAX_BREAKER[s] < AMPACITY[s]); if (i) assert.ok(AMPACITY[s] > AMPACITY[secs[i - 1]]); });
  assert.equal(share(2.5, 13.5), 50);
  assert.equal(share(3, 5), null);
});

// Источник → автомат 10 А → кабель 3×1.5 → розетка с чайником 2200 Вт.
const circuit = () => {
  const s = { v: 1, levelId: null, simulating: true, wires: [], cables: [],
    components: [comp('s', 'source'), comp('b', 'breaker1p', { rating: 10, curve: 'B', poles: 1 }, { closed: true }),
      comp('so', 'socket', { powerW: 2200, appliance: 'kettle' })] };
  s.wires.push({ id: 'w1', from: { c: 's', t: 'L' }, to: { c: 'b', t: 'in' }, color: 'brown', section: 1.5 });
  const k = addCable(s, 'nym3', [{ x: 0, y: 0 }, { x: 100, y: 0 }]);
  Object.assign(k.link, { 'a.L': { c: 'b', t: 'out' }, 'a.N': { c: 's', t: 'N' }, 'a.PE': { c: 's', t: 'PE' },
    'b.L': { c: 'so', t: 'L' }, 'b.N': { c: 'so', t: 'N' }, 'b.PE': { c: 'so', t: 'PE' } });
  sync(s);
  return { s, k };
};

t('строки жил кабеля: ток, мощность, процент', () => {
  const { s, k } = circuit(), report = run(s, defs);
  const rows = loadRows(report, k.cores.map((c) => ({ id: `${k.id}.${c}`, name: c })), k.section);
  const [L, N, PE] = rows;
  assert.ok(rows.every((r) => r.known));
  assert.ok(Math.abs(L.currentA - 9.57) < 0.01 && Math.abs(L.powerW - 2200) <= 3, `L: ${JSON.stringify(L)}`);
  assert.equal(L.limitA, 19);
  assert.equal(L.pct, 50);
  assert.equal(N.powerW, 0, 'у нуля потенциала нет, мощность не считаем');
  assert.equal(PE.currentA, 0);
});

t('без отчёта и для неподключённой жилы', () => {
  const { k } = circuit();
  assert.deepEqual(loadRows(null, [{ id: 'k1.L', name: 'L' }], k.section), [{ id: 'k1.L', name: 'L', known: false }]);
  const s = circuit().s;
  delete s.cables[0].link['b.N'];
  sync(s);
  const rows = loadRows(run(s, defs), [{ id: 'k1.N', name: 'N' }], 1.5);
  assert.equal(rows[0].known, false);
});

t('перегруженная жила: больше 100% (автомат 25 А не отключается)', () => {
  const { s, k } = circuit();
  s.components.find((c) => c.id === 'so').props.powerW = 5000;
  s.components.find((c) => c.id === 'b').props.rating = 25;
  const r = run(s, defs), L = loadRows(r, [{ id: 'k1.L', name: 'L' }], k.section)[0];
  assert.ok(L.pct > 100, JSON.stringify(L));
  assert.ok(r.issues.some((i) => i.code === 'BREAKER_CABLE_MISMATCH'), 'движок тоже ругается на автомат');
});

t('сработавший автомат: токов нет, жила 0%', () => {
  const { s, k } = circuit();
  s.components.find((c) => c.id === 'so').props.powerW = 3500; // 15 А при автомате 10 А
  const r = run(s, defs);
  assert.deepEqual(r.tripped, ['b']);
  assert.equal(loadRows(r, [{ id: 'k1.L', name: 'L' }], k.section)[0].pct, 0);
});
