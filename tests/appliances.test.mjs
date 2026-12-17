// Запуск: node tests/appliances.test.mjs. Каждый прибор из components.json даёт ожидаемый ток и не ломает схему.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';

const defs = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url)));
const comp = (id, type, props = {}, state = {}) => ({ id, type, x: 0, y: 0, props, state });
let n = 0;
const W = (a, b, section = 2.5) => {
  const [c1, t1] = a.split('.'), [c2, t2] = b.split('.');
  return { id: `w${++n}`, from: { c: c1, t: t1 }, to: { c: c2, t: t2 }, color: 'brown', section };
};
const st = (components, wires) => ({ v: 1, levelId: null, simulating: true, components, wires });
const t = (name, fn) => { fn(); console.log('ok  ', name); };
const brk = (type, rating, poles) => comp('b', type, { rating, curve: 'B', poles }, { closed: true });

// Схемы «источник → автомат → нагрузка» для каждого типа нагрузки.
const CIRCUIT = {
  lamp: (props, rating = 10) => st([comp('s', 'source'), brk('breaker1p', rating, 1), comp('x', 'lamp', props)],
    [W('s.L', 'b.in', 1.5), W('b.out', 'x.a', 1.5), W('s.N', 'x.b', 1.5), W('s.PE', 'x.pe', 1.5)]),
  socket: (props, rating = 16) => st([comp('s', 'source'), brk('breaker1p', rating, 1), comp('x', 'socket', props)],
    [W('s.L', 'b.in'), W('b.out', 'x.L'), W('s.N', 'x.N'), W('s.PE', 'x.PE')]),
  socket3p: (props) => st([comp('s', 'source3'), brk('breaker3p', 16, 3), comp('x', 'socket3p', props)],
    [W('s.L1', 'b.i1'), W('s.L2', 'b.i2'), W('s.L3', 'b.i3'), W('b.o1', 'x.L1'), W('b.o2', 'x.L2'), W('b.o3', 'x.L3'), W('s.N', 'x.N'), W('s.PE', 'x.PE')]),
  heater2ph: (props) => st([comp('s', 'source2'), brk('breaker2p', 16, 2), comp('x', 'heater2ph', props)],
    [W('s.L1', 'b.in_l'), W('s.L2', 'b.in_n'), W('b.out_l', 'x.a'), W('b.out_n', 'x.b'), W('s.PE', 'x.pe')]),
};
const branches = { lamp: 1, socket: 1, socket3p: 3, heater2ph: 1 }, volts = { lamp: 230, socket: 230, socket3p: 230, heater2ph: 400 };

for (const def of defs.filter((d) => d.appliances)) {
  t(`${def.id}: приборы`, () => {
    const ids = def.appliances.map((a) => a.id);
    assert.equal(new Set(ids).size, ids.length, 'id приборов уникальны');
    for (const a of def.appliances) {
      assert.ok(def.options.powerW.includes(a.powerW), `${a.id}: мощность есть в options`);
      assert.ok(a.label && a.short && a.short.length <= 8, `${a.id}: подпись до 8 знаков`);
      const r = run(CIRCUIT[def.id]({ powerW: a.powerW, appliance: a.id }), defs);
      assert.ok(!r.issues.some((i) => i.severity === 'error'), `${def.id}/${a.id}: ${r.issues.map((i) => i.code)}`);
      const want = a.powerW / branches[def.id] / volts[def.id];
      assert.ok(Math.abs(r.loads[0].currentA - want) < 0.01, `${a.id}: ток ${r.loads[0].currentA} ≠ ${want}`);
      assert.equal(r.loads[0].powered, true);
    }
  });
}

t('чайник 2200 Вт на автомате 6 А: перегрузка', () => {
  const r = run(CIRCUIT.socket({ powerW: 2200, appliance: 'kettle' }, 6), defs);
  assert.ok(r.issues.some((i) => i.code === 'OVERLOAD'), r.issues.map((i) => i.code).join());
});
