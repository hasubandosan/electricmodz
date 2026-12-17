// Правила: КЗ, обрыв, неверное напряжение, выключатель в нуле, лампа в порядке.
import { issue } from './severity.js';
import { link, labelsAt } from './labels.js';

// Узлы, достижимые из двух разных меток (кроме PE) = КЗ.
export function shortNodes(R) {
  const ls = Object.keys(R).filter((l) => l !== 'PE'), hot = new Set();
  for (const x of ls) for (const y of ls)
    if (x < y) for (const k of R[x].state) if (R[y].state.has(k)) hot.add(k);
  return hot;
}

export const shortIssue = (hot) =>
  issue('SHORT_CIRCUIT', [...new Set([...hot].map((k) => k.split('.')[0]))]);

function openIssue(R, { id, a, b, rated }) {
  const labs = new Set([...labelsAt(R, 'wiring', a), ...labelsAt(R, 'wiring', b)]);
  const noPhase = ![...labs].some((l) => l !== 'N');
  const missing = noPhase ? ['L'] : labs.size < 2 ? [rated === 400 ? 'phase' : 'N'] : [];
  return issue('OPEN_CIRCUIT', [id], { missing, sameTerminal: !missing.length });
}

export function loadIssues(R, loads) {
  const out = [], seen = new Set();
  const add = (i) => { const k = i.code + i.refs[0]; if (!seen.has(k)) { seen.add(k); out.push(i); } };
  const phases = Object.keys(R).filter((l) => l !== 'N' && l !== 'PE');
  for (const l of loads) {
    const { id, def, a, b, rated, powered } = l, w = link(R, 'wiring', a, b);
    if (!w) { add(openIssue(R, l)); continue; }
    if (w.volts !== rated) { add(issue('WRONG_VOLTAGE', [id], { voltageV: w.volts, ratedV: rated })); continue; }
    const bad = (x, y) => phases.some((p) => R[p].direct.has(x)) && R.N.wiring.has(y) && !R.N.direct.has(y);
    if (bad(a, b) || bad(b, a)) add(issue('SWITCH_ON_NEUTRAL', [id]));
    else if (def.role === 'lamp') add(issue('LAMP_OK', [id], { on: powered }));
  }
  return out;
}
