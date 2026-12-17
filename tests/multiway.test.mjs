// Запуск: node tests/multiway.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const defs = load('components'), levels = load('levels');
const end = (s) => { const [c, t] = s.split('.'); return { c, t }; };

for (const [id, ids] of [['lvl6', ['p1', 'p2']], ['lvl7', ['p1', 'x', 'p2']]]) {
  const level = levels.find((l) => l.id === id);
  for (let mask = 0; mask < 2 ** ids.length; mask++) {
    const s = { v: 1, ...structuredClone(level.start) };
    s.wires.push(...level.solution.add.map((w, i) => ({ id: `s${i}`, from: end(w.a), to: end(w.b), color: w.color, section: w.section })));
    ids.forEach((c, i) => { s.components.find((x) => x.id === c).state.closed = !!(mask & (1 << i)); });
    const odd = ids.reduce((n, _, i) => n + ((mask >> i) & 1), 0) % 2 === 1;
    const r = run(s, defs);
    assert.equal(r.loads[0].powered, !odd, `${id} ${mask}`);
    assert.ok(r.issues.every((i) => i.severity === 'ok'), `${id} ${mask}`);
  }
  console.log('ok  ', id, 'все положения');
}
