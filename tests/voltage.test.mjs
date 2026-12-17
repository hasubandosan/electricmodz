// Запуск: node tests/voltage.test.mjs
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { run } from '../js/sim/engine.js';

const load = (f) => JSON.parse(readFileSync(new URL(`../data/${f}.json`, import.meta.url)));
const defs = load('components'), level = load('levels').find((l) => l.id === 'lvl5');
const end = (s) => { const [c, t] = s.split('.'); return { c, t }; };
const state = (volts, skip) => ({ v: 1, ...structuredClone(level.start), mains: { volts },
  wires: [...level.start.wires, ...level.solution.add.filter((w) => w.b !== skip)
    .map((w, i) => ({ id: `s${i}`, from: end(w.a), to: end(w.b), color: w.color, section: 2.5 }))] });

const cases = [[230, ['RELAY_OK'], true], [270, ['RELAY_TRIP'], false], [160, ['RELAY_TRIP'], false], [0, [], false]];
for (const [volts, want, powered] of cases) {
  const r = run(state(volts), defs);
  assert.deepEqual(r.issues.map((i) => i.code), want, `${volts} В`);
  assert.equal(r.loads[0].powered, powered, `${volts} В`);
  console.log('ok  ', volts, 'В');
}
assert.ok(run(state(230, 'v.in_n'), defs).issues.some((i) => i.code === 'RELAY_NO_N'));
console.log('ok   реле без нуля');
