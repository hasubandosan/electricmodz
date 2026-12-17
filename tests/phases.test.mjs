// Запуск: node tests/phases.test.mjs. Две и три фазы, напряжение, 3P-автомат.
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
const codes = (s) => run(s, defs).issues.map((i) => i.code);
const t = (name, fn) => { fn(); console.log('ok  ', name); };

const p3 = ({ rating = 16, section = 2.5, skipL3 = false, jumper = false } = {}) => st(
  [comp('s', 'source3'), comp('b', 'breaker3p', { rating, curve: 'B', poles: 3 }, { closed: true }), comp('so', 'socket3p', { powerW: 6000 })],
  [W('s.L1', 'b.i1', section), W('s.L2', 'b.i2', section), W('s.L3', 'b.i3', section),
    W('b.o1', 'so.L1', section), W('b.o2', 'so.L2', section), ...(skipL3 ? [] : [W('b.o3', 'so.L3', section)]),
    W('s.N', 'so.N', section), W('s.PE', 'so.PE', section), ...(jumper ? [W('b.o1', 'b.o2', section)] : [])]);

const heater = (viaN = false) => st(
  [comp('s', 'source2'), comp('b', 'breaker2p', { rating: 16, curve: 'B', poles: 2 }, { closed: true }), comp('h', 'heater2ph')],
  viaN ? [W('s.L1', 'h.a'), W('s.N', 'h.b'), W('s.PE', 'h.pe')]
    : [W('s.L1', 'b.in_l'), W('s.L2', 'b.in_n'), W('b.out_l', 'h.a'), W('b.out_n', 'h.b'), W('s.PE', 'h.pe')]);

t('3 фазы: розетка 3P+N+PE, 6 кВт, 2.5 мм², 16 А', () => {
  const r = run(p3(), defs);
  assert.deepEqual(r.issues, []); assert.equal(r.loads[0].voltageV, 230);
  assert.ok(Math.abs(r.loads[0].currentA - 8.696) < 0.01); assert.equal(r.loads[0].powered, true);
});
t('3 фазы: не подключена L3', () => {
  const r = run(p3({ skipL3: true }), defs);
  assert.deepEqual(r.issues.map((i) => i.code), ['OPEN_CIRCUIT']); assert.equal(r.loads[0].powered, false);
});
t('3 фазы: КЗ между L1 и L2, срабатывает автомат', () => {
  const r = run(p3({ jumper: true }), defs);
  assert.deepEqual(r.issues.map((i) => i.code), ['SHORT_CIRCUIT']); assert.deepEqual(r.tripped, ['b']);
});
t('лампа 230 В между двумя фазами: WRONG_VOLTAGE', () => {
  const s = st([comp('s', 'source3'), comp('lm', 'lamp')], [W('s.L1', 'lm.a'), W('s.L2', 'lm.b')]);
  assert.deepEqual(codes(s), ['WRONG_VOLTAGE']);
});
t('2 фазы: нагреватель 400 В между L1 и L2', () => {
  const r = run(heater(), defs);
  assert.deepEqual(r.issues, []); assert.equal(r.loads[0].voltageV, 400); assert.equal(r.loads[0].currentA, 10);
});
t('нагреватель 400 В между фазой и нулём: WRONG_VOLTAGE', () => assert.deepEqual(codes(heater(true)), ['WRONG_VOLTAGE']));
t('3P-автомат 6 А: перегрузка', () => {
  const r = run(p3({ rating: 6 }), defs);
  assert.ok(r.issues.some((i) => i.code === 'OVERLOAD')); assert.deepEqual(r.tripped, ['b']);
});
t('3P-автомат 25 А на 1.5 мм²', () => assert.ok(codes(p3({ rating: 25, section: 1.5 })).includes('BREAKER_CABLE_MISMATCH')));
t('метка провода L2', () => {
  const s = p3(), w = s.wires.find((x) => x.from.t === 'L2');
  assert.equal(run(s, defs).wires.find((x) => x.id === w.id).label, 'L2');
});
