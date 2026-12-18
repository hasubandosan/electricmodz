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

// B01: при КЗ срабатывают только автоматы на пути тока, а не соседние ветки с общей шиной.
// Шина L: j.a1..a4, шина N: j.b1..b4. Ветка X: автомат x → лампа lx; main = вводной автомат перед шиной.
const bus = ({ main = false, shortA = false, shortB = false, bOff = false, mainOff = false } = {}) => st(
  [comp('s', 'source'), comp('j', 'jbox'), comp('lA', 'lamp'), comp('lB', 'lamp'),
    ...(main ? [comp('m', 'breaker1p', { rating: 25, curve: 'B', poles: 1 }, { closed: !mainOff })] : []),
    comp('A', 'breaker1p', { rating: 10, curve: 'B', poles: 1 }, { closed: true }),
    comp('B', 'breaker1p', { rating: 10, curve: 'B', poles: 1 }, { closed: !bOff })],
  [...(main ? [W('s.L', 'm.in'), W('m.out', 'j.a1')] : [W('s.L', 'j.a1')]), W('s.N', 'j.b1'),
    W('j.a2', 'A.in'), W('A.out', 'lA.a'), W('lA.b', 'j.b2'),
    W('j.a3', 'B.in'), W('B.out', 'lB.a'), W('lB.b', 'j.b3'),
    ...(shortA ? [W('A.out', 'j.b4')] : []), ...(shortB ? [W('B.out', 'j.b4')] : [])]);
const trip = (s) => [...run(s, defs).tripped].sort();

t('B01: КЗ в ветке A не отключает исправную ветку B на общей шине', () => {
  assert.deepEqual(codes(bus({ shortA: true })), ['SHORT_CIRCUIT']);
  assert.deepEqual(trip(bus({ shortA: true })), ['A']);
  assert.deepEqual(trip(bus({ shortB: true })), ['B']);
});
t('B01: вводной автомат на пути тока срабатывает вместе с автоматом ветки, соседняя ветка нет', () => {
  assert.deepEqual(trip(bus({ main: true, shortA: true })), ['A', 'm']);
});
t('B01: два КЗ в разных ветках: срабатывают оба автомата веток', () => {
  assert.deepEqual(trip(bus({ shortA: true, shortB: true })), ['A', 'B']);
});
t('B01: уже выключенный автомат не срабатывает', () => {
  assert.deepEqual(trip(bus({ shortA: true, bOff: true })), ['A']);
  assert.deepEqual(trip(bus({ main: true, shortA: true, mainOff: true })), []);
});
t('B01: КЗ без единого автомата на пути: срабатывающих нет', () => {
  const s = st([comp('s', 'source'), comp('j', 'jbox')], [W('s.L', 'j.a1'), W('s.N', 'j.b1'), W('j.a2', 'j.b2')]);
  assert.deepEqual(codes(s), ['SHORT_CIRCUIT']); assert.deepEqual(trip(s), []);
});
t('B01: двухполюсный автомат срабатывает при КЗ за ним, соседний нет', () => {
  const s = st(
    [comp('s', 'source'), comp('p', 'breaker2p', { rating: 16, curve: 'B', poles: 2 }, { closed: true }),
      comp('q', 'breaker2p', { rating: 16, curve: 'B', poles: 2 }, { closed: true }), comp('j', 'jbox'), comp('k', 'jbox')],
    [W('s.L', 'j.a1'), W('s.N', 'j.b1'), W('j.a2', 'p.in_l'), W('j.b2', 'p.in_n'), W('j.a3', 'q.in_l'), W('j.b3', 'q.in_n'),
      W('p.out_l', 'k.a1'), W('p.out_n', 'k.b1'), W('k.a2', 'k.b2')]);
  assert.deepEqual(codes(s), ['SHORT_CIRCUIT']); assert.deepEqual(trip(s), ['p']);
});
