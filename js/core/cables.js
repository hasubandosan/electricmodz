// Кабели (E06): модель без DOM. Кабель = оболочка с жилами; каждая жила на каждом конце цепляется к клемме.
// sync(s) собирает из кабелей обычные провода s.wires (их считает движок): жила = провод, когда оба её конца на клеммах.
export const TYPES = {
  nym2: { label: 'Кабель 2-жильный (L, N)', cores: ['L', 'N'] },
  nym3: { label: 'Кабель 3-жильный (L, N, PE)', cores: ['L', 'N', 'PE'] },
  nym5: { label: 'Кабель 5-жильный (3 фазы)', cores: ['L1', 'L2', 'L3', 'N', 'PE'] },
};
export const CORE_COLOR = { L: 'brown', N: 'blue', PE: 'yellowgreen', L1: 'brown', L2: 'black', L3: 'white' };
export const SECTIONS = [1.5, 2.5, 4, 6];
export const LEN = 180; // длина кабеля, брошенного двойным кликом

export const route = (k) => [k.a, ...k.pts, k.b];

// Новый кабель по точкам трассы: первая = конец a, последняя = конец b, между ними изгибы.
export function addCable(s, type, points) {
  const ps = points.length > 1 ? points : [points[0], { x: points[0].x + LEN, y: points[0].y }];
  s.cables ??= [];
  let i = 1;
  while (s.cables.some((k) => k.id === `k${i}`)) i++;
  const k = { id: `k${i}`, type, cores: [...TYPES[type].cores], section: 1.5,
    a: { ...ps[0] }, b: { ...ps.at(-1) }, pts: ps.slice(1, -1).map((p) => ({ ...p })), link: {}, broken: {} };
  s.cables.push(k);
  return k;
}

export function sync(s) {
  const have = new Set(s.components.map((c) => c.id)), wires = [];
  s.cables ??= [];
  for (const k of s.cables) {
    for (const [slot, t] of Object.entries(k.link)) if (!have.has(t.c)) delete k.link[slot];
    for (const core of k.cores) {
      const from = k.link[`a.${core}`], to = k.link[`b.${core}`];
      if (from && to) {
        wires.push({ id: `${k.id}.${core}`, from: { ...from }, to: { ...to }, color: CORE_COLOR[core] ?? 'brown',
          section: k.section, cable: k.id, core, ...(k.broken?.[core] ? { broken: true } : {}) });
      }
    }
  }
  s.wires = [...s.wires.filter((w) => !w.cable), ...wires];
}

// Ближайшая к точке p точка трассы: { d, at (куда вставить изгиб в pts), x, y }.
export function nearestSeg(k, p) {
  const r = route(k);
  let best = { d: Infinity, at: 0, x: p.x, y: p.y };
  for (let j = 0; j < r.length - 1; j++) {
    const [a, b] = [r[j], r[j + 1]], dx = b.x - a.x, dy = b.y - a.y, l2 = dx * dx + dy * dy || 1;
    const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.y - a.y) * dy) / l2));
    const q = { x: a.x + u * dx, y: a.y + u * dy }, d = Math.hypot(p.x - q.x, p.y - q.y);
    if (d < best.d) best = { d, at: j, x: q.x, y: q.y };
  }
  return best;
}

export function addBend(k, p) {
  const n = nearestSeg(k, p);
  k.pts.splice(n.at, 0, { x: Math.round(n.x), y: Math.round(n.y) });
}
