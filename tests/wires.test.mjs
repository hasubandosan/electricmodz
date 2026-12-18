import assert from 'node:assert/strict';
import { wireD, bendIndex } from '../js/ui/wire_geo.js';
import { moveEnd } from '../js/ui/wire_end.js';

const a = { x: 0, y: 0, ux: 1, uy: 0 }, b = { x: 100, y: 100, ux: -1, uy: 0 };
assert.match(wireD(a, b), / C/);
assert.equal(wireD(a, b, [{ x: 50, y: 0 }]), 'M0 0 L14 0 L50 0 L86 100 L100 100');
const pts = [{ x: 100, y: 0 }];
assert.equal(bendIndex(a, b, pts, { x: 40, y: 3 }), 0);
assert.equal(bendIndex(a, b, pts, { x: 97, y: 60 }), 1);
assert.equal(bendIndex(a, b, [], { x: 50, y: 50 }), 0);
console.log('ok   жилы: путь и место изгиба');

// W02: перенос конца жилы
const circuit = () => ({
  components: ['a', 'b', 'c'].map((id) => ({ id })),
  wires: [
    { id: 'w1', from: { c: 'a', t: '1' }, to: { c: 'b', t: '1' }, color: 'brown', section: 1.5, pts: [{ x: 5, y: 5 }] },
    { id: 'w2', from: { c: 'a', t: '2' }, to: { c: 'c', t: '1' } },
    { id: 'k1.L', cable: 'k1', from: { c: 'a', t: '3' }, to: { c: 'b', t: '3' } },
  ],
});
let s = circuit();
assert.equal(moveEnd(s, 'w1', 'to', { c: 'c', t: '2' }), true);
assert.deepEqual(s.wires[0].to, { c: 'c', t: '2' });
assert.deepEqual(s.wires[0].from, { c: 'a', t: '1' });
assert.deepEqual(s.wires[0].pts, [{ x: 5, y: 5 }]);
assert.equal(s.wires[0].color, 'brown');
s = circuit();
assert.equal(moveEnd(s, 'w1', 'from', { c: 'c', t: '2' }), true);
assert.deepEqual(s.wires[0].from, { c: 'c', t: '2' });
const keep = JSON.stringify(circuit());
for (const [id, end, to] of [
  ['w1', 'to', { c: 'b', t: '1' }],   // та же клемма
  ['w1', 'to', { c: 'a', t: '1' }],   // оба конца на одной клемме
  ['w1', 'from', { c: 'zz', t: '1' }], // нет такого компонента
  ['w2', 'to', { c: 'a', t: '2' }],   // оба конца на одной клемме
  ['k1.L', 'to', { c: 'c', t: '1' }], // жилу кабеля не трогаем
  ['nope', 'to', { c: 'c', t: '1' }], // нет жилы
  ['w1', 'mid', { c: 'c', t: '1' }],  // нет такого конца
  ['w1', 'to', null],
]) {
  const t = circuit();
  assert.equal(moveEnd(t, id, end, to), false, `${id}.${end}`);
  assert.equal(JSON.stringify(t), keep, `${id}.${end}: состояние не меняется`);
}
// дубль: между a.2 и c.1 уже есть w2, w1 не может стать такой же (в любом направлении)
s = circuit();
s.wires[0].to = { c: 'b', t: '9' };
s.wires[0].from = { c: 'c', t: '1' };
assert.equal(moveEnd(s, 'w1', 'to', { c: 'a', t: '2' }), false);
s = circuit();
s.wires[0].from = { c: 'a', t: '2' };
assert.equal(moveEnd(s, 'w1', 'to', { c: 'c', t: '1' }), false);
console.log('ok   жилы: перенос конца на другую клемму');
