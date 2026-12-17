// Правила: КЗ, обрыв, выключатель в нуле, лампа в порядке.
import { issue } from './severity.js';

export const shortNodes = (R) => new Set([...R.L.state].filter((k) => R.N.state.has(k)));

export const shortIssue = (hot) =>
  issue('SHORT_CIRCUIT', [...new Set([...hot].map((k) => k.split('.')[0]))]);

export function loadIssues(R, loads) {
  const out = [];
  for (const { id, def, a, b, powered } of loads) {
    const w = (l, k) => R[l].wiring.has(k);
    const d = (l, k) => R[l].direct.has(k);
    if (!((w('L', a) && w('N', b)) || (w('N', a) && w('L', b)))) {
      const missing = ['L', 'N'].filter((l) => !(w(l, a) || w(l, b)));
      out.push(issue('OPEN_CIRCUIT', [id], { missing, sameTerminal: !missing.length }));
      continue;
    }
    const bad = (x, y) => d('L', x) && w('N', y) && !d('N', y);
    if (bad(a, b) || bad(b, a)) out.push(issue('SWITCH_ON_NEUTRAL', [id]));
    else if (def.role === 'lamp') out.push(issue('LAMP_OK', [id], { on: powered }));
  }
  return out;
}
