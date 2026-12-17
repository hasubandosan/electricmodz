// Запуск: node tests/faults.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';

const defs = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url)));
const comp = (id, type, props = {}) => ({ id, type, x: 0, y: 0, props, state: { closed: true } });
// Линия: ввод → защита → розетка; w0 L, w1 N, w2 L, w3 N, w4 PE.
const make = ({ dev = 'rcd2p', fault = false, cut = [], volts } = {}) => ({ v: 1, ...(volts === 0 && { mains: { volts } }),
  components: [comp('s', 'source'), comp('r', dev, { rating: 16, curve: 'B' }), comp('so', 'socket', { fault })],
  wires: [['s.L', 'r.in_l'], ['s.N', 'r.in_n'], ['r.out_l', 'so.L'], ['r.out_n', 'so.N'], ['s.PE', 'so.PE']]
    .map(([a, b], i) => {
      const [c1, t1] = a.split('.'), [c2, t2] = b.split('.');
      return { id: `w${i}`, from: { c: c1, t: t1 }, to: { c: c2, t: t2 }, color: 'brown', section: 2.5, broken: cut.includes(i) };
    }) });
const codes = (opts, touch) => run(make(opts), defs, { touch }).issues.map((i) => i.code);
const so = { kind: 'comp', id: 'so' }, wire = (id) => ({ kind: 'wire', id });
const has = (list, code, name) => assert.ok(list.includes(code), `${name}: ${list}`);

assert.deepEqual(codes({ cut: [3] }), ['OPEN_CIRCUIT', 'WIRE_BROKEN', 'NEUTRAL_BREAK']);
assert.ok(!codes({ cut: [2] }).includes('NEUTRAL_BREAK'), 'обрыв фазы не обрыв нуля');
has(codes({ cut: [4] }), 'WIRE_BROKEN', 'обрыв PE');
has(codes({}, so), 'TOUCH_SAFE', 'исправный корпус');
has(codes({ fault: true, dev: 'breaker2p' }, so), 'TOUCH_SAFE', 'пробой, но корпус заземлён');
has(codes({ fault: true, cut: [4] }, so), 'TOUCH_RCD', 'пробой без PE с УЗО');
has(codes({ fault: true, cut: [4], dev: 'breaker2p' }, so), 'TOUCH_SHOCK', 'пробой без PE и УЗО');
has(codes({}, wire('w2')), 'TOUCH_RCD', 'фаза за УЗО');
has(codes({}, wire('w0')), 'TOUCH_SHOCK', 'фаза до УЗО');
has(codes({}, wire('w3')), 'TOUCH_SAFE', 'ноль');
has(codes({ cut: [3] }, wire('w3')), 'TOUCH_RCD', 'оборванный ноль под фазой');
has(codes({ cut: [3], dev: 'breaker2p' }, wire('w3')), 'TOUCH_SHOCK', 'оборванный ноль без УЗО');
has(codes({ volts: 0 }, wire('w0')), 'TOUCH_SAFE', 'нет питания');
has(codes({ fault: true }, wire('w2')), 'TOUCH_SAFE', 'УЗО уже отключило линию');
assert.deepEqual(run(make(), defs, { touch: wire('w2') }).tripped, ['r']);
console.log('ok   обрывы и касание');
