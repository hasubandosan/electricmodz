// Правила: заземление (нет PE, PE перепутан с L/N).
import { issue } from './severity.js';

export function peIssues(g, R) {
  const out = [];
  for (const { c, def } of g.comps) {
    const e = def.behavior.earth;
    if (!e) continue;
    const k = `${c.id}.${e}`;
    if (R.L.wiring.has(k) || R.N.wiring.has(k)) out.push(issue('PE_MIXED', [c.id]));
    else if (!R.PE.wiring.has(k) && (def.role === 'socket' || g.adj.has(k))) out.push(issue('NO_EARTH', [c.id]));
  }
  const mixed = ['L', 'N'].some((l) => [...R.PE.wiring].some((k) => R[l].wiring.has(k)));
  if (mixed && !out.some((i) => i.code === 'PE_MIXED')) out.push(issue('PE_MIXED'));
  return out;
}
