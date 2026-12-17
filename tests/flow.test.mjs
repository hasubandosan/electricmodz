// Запуск: node tests/flow.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';
import { speed, gap, glow } from '../js/ui/flow.js';

const defs = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url)));
const comp = (id, type, props = {}, state = {}) => ({ id, type, x: 0, y: 0, props, state });
let n = 0;
const W = (a, b, section = 2.5) => {
  const [c1, t1] = a.split('.'), [c2, t2] = b.split('.');
  return { id: `w${++n}`, from: { c: c1, t: t1 }, to: { c: c2, t: t2 }, color: 'brown', section };
};
const st = (components, wires, extra = {}) => ({ v: 1, levelId: null, simulating: true, components, wires, ...extra });
const sock = ({ closed = true, rating = 16, power = 2000, mains } = {}) => st(
  [comp('s', 'source'), comp('b', 'breaker1p', { rating, curve: 'B', poles: 1 }, { closed }), comp('so', 'socket', { powerW: power })],
  [W('s.L', 'b.in'), W('b.out', 'so.L'), W('s.N', 'so.N'), W('s.PE', 'so.PE')], mains ? { mains: { volts: mains } } : {});
const by = (r) => Object.fromEntries(r.wires.map((w) => [w.id, w]));
const t = (name, fn) => { n = 0; fn(); console.log('ok  ', name); };

t('розетка: ток по L и N, PE без тока', () => {
  const r = run(sock(), defs), w = by(r), I = 2000 / 230;
  assert.ok(Math.abs(w.w1.currentA - I) < 0.001 && Math.abs(w.w2.currentA - I) < 0.001 && Math.abs(w.w3.currentA - I) < 0.001);
  assert.equal(w.w4.currentA, 0);
  assert.deepEqual([w.w1.dir, w.w2.dir, w.w3.dir, w.w4.dir], [1, 1, -1, 0]);   // N идёт обратно (to → from)
  assert.deepEqual([w.w1.voltageV, w.w3.voltageV, w.w4.voltageV], [230, 0, 0]);
});
t('автомат выключен: тока нет', () => {
  assert.ok(run(sock({ closed: false }), defs).wires.every((w) => w.dir === 0 && w.currentA === 0));
});
t('перегрузка: автомат сработал, ток исчез', () => {
  const r = run(sock({ rating: 6, power: 3500 }), defs);
  assert.deepEqual(r.tripped, ['b']);
  assert.ok(r.wires.every((w) => w.dir === 0));
});
t('просадка сети: ток и напряжение падают', () => {
  const r = run(sock({ mains: 115 }), defs), w = by(r);
  assert.ok(Math.abs(w.w1.currentA - 1000 / 230) < 0.001);
  assert.equal(w.w1.voltageV, 115);
});
t('общие провода складывают токи двух розеток', () => {
  const s = st([comp('s', 'source'), comp('b', 'breaker1p', { rating: 16, curve: 'B', poles: 1 }, { closed: true }),
    comp('a', 'socket', { powerW: 1000 }), comp('c', 'socket', { powerW: 500 })],
  [W('s.L', 'b.in'), W('b.out', 'a.L'), W('a.L', 'c.L'), W('s.N', 'a.N'), W('a.N', 'c.N'), W('s.PE', 'a.PE'), W('a.PE', 'c.PE')]);
  const w = by(run(s, defs));
  assert.ok(Math.abs(w.w1.currentA - 1500 / 230) < 0.001 && Math.abs(w.w3.currentA - 500 / 230) < 0.001);
});
t('шкалы анимации монотонны', () => {
  assert.ok(speed(0.2) < speed(2) && speed(2) < speed(16) && speed(500) <= 170);
  assert.ok(gap(400) < gap(230) && gap(230) < gap(100) && gap(0) > gap(230));
  assert.ok(glow(0) < glow(230) && glow(999) <= 1);
});
