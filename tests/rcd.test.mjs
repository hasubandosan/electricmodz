// Запуск: node tests/rcd.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';

const defs = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url)));
const comp = (id, type, props = {}) => ({ id, type, x: 0, y: 0, props, state: { closed: true } });
const W = (a, b, i) => {
  const [c1, t1] = a.split('.'), [c2, t2] = b.split('.');
  return { id: `w${i}`, from: { c: c1, t: t1 }, to: { c: c2, t: t2 }, color: 'brown', section: 2.5 };
};
const codes = ({ dev = 'rcd2p', fault = true, pe = true, bypass = false }) => run({ v: 1,
  components: [comp('s', 'source'), comp('r', dev, { rating: 16, curve: 'B' }), comp('so', 'socket', { fault })],
  wires: [['s.L', 'r.in_l'], ['s.N', 'r.in_n'], ['r.out_l', 'so.L'], [bypass ? 's.N' : 'r.out_n', 'so.N'],
    ...(pe ? [['s.PE', 'so.PE']] : [])].map(([a, b], i) => W(a, b, i)) }, defs).issues.map((i) => i.code);

const cases = [
  ['исправная линия', { fault: false }, []],
  ['пробой: УЗО срабатывает', {}, ['LEAK_TRIP']],
  ['пробой: дифавтомат срабатывает', { dev: 'rcbo' }, ['LEAK_TRIP']],
  ['пробой без УЗО', { dev: 'breaker2p' }, ['FAULT_NO_RCD']],
  ['пробой без PE', { pe: false }, ['NO_EARTH', 'CASE_LIVE']],
  ['ноль в обход УЗО', { fault: false, bypass: true }, ['RCD_N_BYPASS']],
];
for (const [name, opts, want] of cases) {
  assert.deepEqual(codes(opts), want, name);
  console.log('ok  ', name);
}
