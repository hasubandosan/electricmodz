// Запуск: node tests/engine.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';
import { SEV } from '../js/sim/severity.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const defs = load('components'), texts = load('issues');
const comp = (id, type, props = {}, state = {}) => ({ id, type, x: 0, y: 0, props, state });
let n = 0;
const W = (a, b, section = 1.5) => {
  const [c1, t1] = a.split('.'), [c2, t2] = b.split('.');
  return { id: `w${++n}`, from: { c: c1, t: t1 }, to: { c: c2, t: t2 }, color: 'brown', section };
};
const st = (components, wires) => ({ v: 1, levelId: null, simulating: true, components, wires });
const codes = (s) => run(s, defs).issues.map((i) => i.code);

const light = ({ rating = 10, nSwitched = false, shortIt = false, dropN = false, off = false } = {}) => st(
  [comp('s', 'source'), comp('b', 'breaker1p', { rating, curve: 'B', poles: 1 }, { closed: true }),
    comp('j', 'jbox'), comp('sw', 'switch1', {}, { closed: !off }), comp('lm', 'lamp')],
  [W('s.L', 'b.in'), W('b.out', 'j.a1'), W('s.N', 'j.b1'),
    ...(nSwitched ? [W('j.a2', 'lm.a'), W('j.b2', 'sw.a'), W('sw.b', 'lm.b')]
      : [W('j.a2', 'sw.a'), W('sw.b', 'lm.a'), ...(dropN ? [] : [W('j.b2', 'lm.b')])]),
    ...(shortIt ? [W('j.a3', 'j.b3')] : [])]);

const sock = ({ rating = 16, section = 2.5, power = 2000, pe = 'ok' } = {}) => st(
  [comp('s', 'source'), comp('b', 'breaker1p', { rating, curve: 'B', poles: 1 }, { closed: true }),
    comp('so', 'socket', { powerW: power })],
  [W('s.L', 'b.in', section), W('b.out', 'so.L', section), W('s.N', 'so.N', section),
    ...(pe === 'ok' ? [W('s.PE', 'so.PE', section)] : pe === 'n' ? [W('s.N', 'so.PE', section)] : [])]);

const t = (name, fn) => { fn(); console.log('ok  ', name); };

t('лампа: правильная схема', () => {
  const r = run(light(), defs);
  assert.deepEqual(codes(light()), ['LAMP_OK']);
  assert.equal(r.ok, true); assert.equal(r.loads[0].powered, true);
});
t('лампа: выключатель выключен', () => {
  const r = run(light({ off: true }), defs);
  assert.equal(r.loads[0].powered, false); assert.equal(r.issues[0].params.on, false);
});
t('выключатель в нуле', () => assert.deepEqual(codes(light({ nSwitched: true })), ['SWITCH_ON_NEUTRAL']));
t('КЗ L-N и срабатывание автомата', () => {
  const r = run(light({ shortIt: true }), defs);
  assert.deepEqual(r.issues.map((i) => i.code), ['SHORT_CIRCUIT']); assert.deepEqual(r.tripped, ['b']);
});
t('обрыв: нет нуля на лампе', () => {
  const r = run(light({ dropN: true }), defs);
  assert.deepEqual(r.issues[0].params.missing, ['N']);
});
t('автомат 25 А на 1.5 мм²', () => assert.ok(codes(light({ rating: 25 })).includes('BREAKER_CABLE_MISMATCH')));
t('розетка 2.5 мм², 16 А, PE: всё верно', () => {
  const r = run(sock(), defs);
  assert.deepEqual(r.issues, []); assert.ok(Math.abs(r.loads[0].currentA - 8.696) < 0.01);
});
t('розетка без PE', () => assert.deepEqual(codes(sock({ pe: 'none' })), ['NO_EARTH']));
t('PE соединён с N', () => assert.deepEqual(codes(sock({ pe: 'n' })), ['PE_MIXED']));
t('перегрузка автомата 6 А', () => {
  const r = run(sock({ rating: 6, power: 2200 }), defs);
  assert.ok(codes(sock({ rating: 6, power: 2200 })).includes('OVERLOAD')); assert.deepEqual(r.tripped, ['b']);
});
t('severity совпадает с issues.json', () => {
  for (const [code, v] of Object.entries(texts)) assert.equal(SEV[code], v.severity, code);
});
