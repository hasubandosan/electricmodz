// Запуск: node tests/cables.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';
import { addCable, addBend, sync, nearestSeg, route, TYPES } from '../js/core/cables.js';
import { corePath, tipOf } from '../js/ui/cable_geo.js';

const defs = JSON.parse(readFileSync(new URL('../data/components.json', import.meta.url)));
const comp = (id, type, props = {}, state = {}) => ({ id, type, x: 0, y: 0, props, state });
const t = (name, fn) => { fn(); console.log('ok  ', name); };
const link = (k, slots) => { for (const [slot, to] of Object.entries(slots)) { const [c, tt] = to.split('.'); k.link[slot] = { c, t: tt }; } };

// Свет через коробку двумя кабелями; нули обоих кабелей сходятся в ОДНУ клемму b1 («гильза»).
const light = () => {
  const s = { v: 1, levelId: null, simulating: true, wires: [], cables: [],
    components: [comp('s', 'source'), comp('j', 'jbox'), comp('lm', 'lamp')] };
  const k1 = addCable(s, 'nym2', [{ x: 0, y: 0 }, { x: 100, y: 0 }]), k2 = addCable(s, 'nym2', [{ x: 0, y: 50 }, { x: 100, y: 50 }]);
  link(k1, { 'a.L': 's.L', 'a.N': 's.N', 'b.L': 'j.a1', 'b.N': 'j.b1' });
  link(k2, { 'a.L': 'j.a2', 'a.N': 'j.b1', 'b.L': 'lm.a', 'b.N': 'lm.b' });
  sync(s);
  return s;
};

t('жилы становятся проводами, когда оба конца на клеммах', () => {
  const s = light();
  assert.deepEqual(s.wires.map((w) => w.id), ['k1.L', 'k1.N', 'k2.L', 'k2.N']);
  assert.deepEqual(s.wires.map((w) => w.color), ['brown', 'blue', 'brown', 'blue']);
  assert.ok(s.wires.every((w) => w.cable && w.core && w.section === 1.5));
  delete s.cables[0].link['b.N'];
  sync(s);
  assert.deepEqual(s.wires.map((w) => w.id), ['k1.L', 'k2.L', 'k2.N']);
});
t('движок считает схему из кабелей; два нуля в одной клемме', () => {
  const r = run(light(), defs);
  assert.deepEqual(r.issues.map((i) => i.code), ['LAMP_OK']);
  assert.ok(r.wires.every((w) => w.currentA > 0 && w.currentA === r.wires[0].currentA));
});
t('сечение кабеля попадает во все жилы; обрыв жилы', () => {
  const s = light();
  s.cables[0].section = 4;
  s.cables[1].broken = { N: true };
  sync(s);
  assert.equal(s.wires.find((w) => w.id === 'k1.L').section, 4);
  assert.deepEqual(run(s, defs).issues.map((i) => i.code).includes('LAMP_OK'), false);
});
t('удалённый компонент отцепляет жилы', () => {
  const s = light();
  s.components = s.components.filter((c) => c.id !== 'lm');
  sync(s);
  assert.deepEqual(s.wires.map((w) => w.id), ['k1.L', 'k1.N']);
  assert.equal(s.cables[1].link['b.L'], undefined);
});
t('sync идемпотентна и не трогает одиночные провода', () => {
  const s = light();
  s.wires.push({ id: 'w1', from: { c: 's', t: 'PE' }, to: { c: 'lm', t: 'a' }, color: 'brown', section: 1.5 });
  sync(s);
  const once = JSON.stringify(s.wires);
  sync(s);
  assert.equal(JSON.stringify(s.wires), once);
  assert.equal(s.wires[0].id, 'w1');
});
t('кабель: типы, id, прямой кабель из одной точки, изгибы', () => {
  const s = { components: [], wires: [], cables: [] };
  const a = addCable(s, 'nym3', [{ x: 12, y: 12 }]), b = addCable(s, 'nym5', [{ x: 0, y: 0 }, { x: 60, y: 0 }, { x: 60, y: 60 }]);
  assert.deepEqual([a.id, b.id, a.cores.length, b.cores.length], ['k1', 'k2', 3, 5]);
  assert.deepEqual([a.b, a.pts], [{ x: 192, y: 12 }, []]);
  assert.deepEqual([b.pts, b.b], [[{ x: 60, y: 0 }], { x: 60, y: 60 }]);
  addBend(b, { x: 30, y: 5 });                      // на первом отрезке: изгиб встаёт перед существующим
  assert.deepEqual(b.pts, [{ x: 30, y: 0 }, { x: 60, y: 0 }]);
  addBend(b, { x: 70, y: 40 });                     // на втором: между (60,0) и концом
  assert.deepEqual(b.pts.at(-1), { x: 60, y: 40 });
  assert.equal(route(b).length, 5);
  assert.equal(nearestSeg(a, { x: 100, y: 12 }).at, 0);
  assert.equal(Object.keys(TYPES).length, 3);
});
t('геометрия: конечные числа, жилы на одной стороне на обоих концах', () => {
  const k = { id: 'k1', section: 1.5, cores: ['L', 'N', 'PE'], a: { x: 0, y: 0 }, pts: [{ x: 100, y: 0 }], b: { x: 100, y: 100 }, link: {} };
  const d = corePath(k, 'L', { x: -50, y: -20, ux: -1, uy: 0 }, { x: 150, y: 150, ux: 0, uy: 1 });
  assert.ok(d.startsWith('M-50 -20 C') && !/NaN|undefined/.test(d), d);
  assert.ok(!/NaN/.test(corePath({ ...k, pts: [], b: { x: 0, y: 0 } }, 'N', null, null)));   // кабель нулевой длины
  // Прямой кабель вдоль x: у каждой жилы кончики на обоих концах на одной высоте (жилы не перекрещиваются).
  const flat = { ...k, pts: [], b: { x: 100, y: 0 } };
  for (const core of flat.cores) assert.equal(tipOf(flat, 'a', core).y, tipOf(flat, 'b', core).y);
  assert.ok(tipOf(flat, 'a', 'L').y < tipOf(flat, 'a', 'PE').y);
  assert.ok(tipOf(flat, 'a', 'L').x < 0 && tipOf(flat, 'b', 'L').x > 100);   // кончики наружу от кабеля
});
