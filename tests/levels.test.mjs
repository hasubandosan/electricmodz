// Запуск: node tests/levels.test.mjs. Каждый уровень: старт не проходит, solution проходит.
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';
import { check } from '../js/sim/levelcheck.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const defs = load('components'), levels = load('levels'), texts = load('issues');
const ids = new Set(defs.map((d) => d.id));
const end = (s) => { const [c, t] = s.split('.'); return { c, t }; };
const base = (l) => structuredClone({ v: 1, levelId: l.id, simulating: true, ...l.start });

for (const l of levels) {
  l.palette.forEach((t) => assert.ok(ids.has(t), `${l.id}: нет типа ${t}`));
  l.start.components.forEach((c) => assert.ok(ids.has(c.type), `${l.id}: нет типа ${c.type}`));
  l.pass.require.forEach((c) => assert.ok(texts[c], `${l.id}: нет кода ${c}`));
  const s0 = base(l);
  assert.equal(check(l, s0, run(s0, defs)).passed, false, `${l.id}: старт не должен проходить`);
  const s = base(l);
  (l.solution.edit || []).forEach((e) => { s.wires.find((w) => w.id === e.wire).section = e.section; });
  (l.solution.add || []).forEach((w, i) => s.wires.push({ id: `s${i}`, from: end(w.a), to: end(w.b), color: w.color, section: w.section }));
  assert.deepEqual(check(l, s, run(s, defs)).reasons, [], l.id);
  console.log('ok  ', l.id, l.title);
}
