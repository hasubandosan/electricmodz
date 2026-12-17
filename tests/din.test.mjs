// Запуск: node tests/din.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';
import { mountedOn, seat, sizeOf } from '../js/ui/din.js';

const defs = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url)));
const D = Object.fromEntries(defs.map((d) => [d.id, d]));
const t = (name, fn) => { fn(); console.log('ok  ', name); };
const comp = (id, type, x, y, props = {}) => ({ id, type, x, y, props, state: {} });
const st = (...components) => ({ v: 1, levelId: null, simulating: false, components, wires: [], cables: [] });
const rail = comp('r', 'din', 100, 100); // ширина 352, линия y = 112

t('размер рейки зависит от длины', () => {
  assert.deepEqual(sizeOf(rail, D.din), [352, 24]);
  assert.equal(sizeOf({ ...rail, props: { modules: 4 } }, D.din)[0], 192);
  assert.deepEqual(sizeOf(comp('b', 'breaker1p', 0, 0), D.breaker1p), [40, 60]);
});

t('автомат у рейки садится на неё, по сетке 10', () => {
  const s = st(rail), b = comp('b', 'breaker1p', 0, 0);
  const p = seat(s, defs, b, 133, 95);
  assert.deepEqual(p, { x: 116 + 10 * Math.round((133 - 116) / 10), y: 112 - 30 });
});

t('далеко от рейки или не модульный аппарат остаются как есть', () => {
  const s = st(rail);
  assert.deepEqual(seat(s, defs, comp('b', 'breaker1p', 0, 0), 133, 300), { x: 133, y: 300 });
  assert.deepEqual(seat(s, defs, comp('l', 'lamp', 0, 0), 133, 95), { x: 133, y: 95 });
});

t('аппараты не налезают друг на друга и не выходят за концы', () => {
  let s = st(rail);
  for (let i = 1; i <= 4; i++) {
    const c = comp(`b${i}`, 'breaker1p', 0, 0);
    Object.assign(c, seat(s, defs, c, 150, 80)); // все хотят одно место
    s = st(...s.components, c);
  }
  const xs = s.components.slice(1).map((c) => c.x).sort((a, b) => a - b);
  xs.slice(1).forEach((x, i) => assert.ok(x >= xs[i] + 40, `нахлёст ${xs}`));
  assert.ok(xs[0] >= 116 && xs.at(-1) + 40 <= 100 + 352 - 16);
  const full = st(rail, ...xs.map((x, i) => comp(`f${i}`, 'breaker1p', x, 112 - 30)));
  assert.equal(mountedOn(full, defs, rail).length, 4);
  const short = comp('s', 'din', 0, 400, { modules: 4 }), first = comp('t1', 'breaker3p', 0, 0);
  Object.assign(first, seat(st(short), defs, first, 40, 380));
  assert.deepEqual({ x: first.x, y: first.y }, { x: 36, y: 382 }, '3P встал на короткую рейку');
  const second = comp('t2', 'breaker3p', 0, 0);
  assert.deepEqual(seat(st(short, first), defs, second, 40, 380), { x: 40, y: 380 }, 'второму места нет: остаётся как есть');
});

t('mountedOn видит только стоящие на рейке', () => {
  const on = comp('a', 'breaker1p', 120, 82), off = comp('b', 'breaker1p', 120, 200), side = comp('c', 'breaker1p', 600, 82);
  assert.deepEqual(mountedOn(st(rail, on, off, side), defs, rail).map((c) => c.id), ['a']);
});

t('движок не замечает рейку', () => {
  const s = st(comp('s', 'source', 0, 0), rail);
  const r = run(s, defs);
  assert.ok(!r.issues.some((i) => i.severity === 'error'));
});
