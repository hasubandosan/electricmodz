// Проверка прохождения уровня (контракт 3.7). Чистая функция.
export function check(level, state, report) {
  if (level.sandbox) return { passed: false, reasons: [] }; // песочница: без условий и оценки
  const { require = [], strict = true, props = [], minSection = 0, cableOnly = false } = level.pass;
  const have = report.issues.map((i) => i.code), reasons = [];
  for (const c of require) if (!have.includes(c)) reasons.push(`MISSING:${c}`);
  if (strict) for (const c of have) if (!require.includes(c)) reasons.push(`UNEXPECTED:${c}`);
  for (const p of props) {
    const comp = state.components.find((x) => x.id === p.ref);
    if (comp?.props?.[p.prop] !== p.eq) reasons.push(`PROP:${p.ref}.${p.prop}`);
  }
  // Уровень засчитывается только при нормальной сети.
  if ((state.mains?.volts ?? 230) !== 230) reasons.push('MAINS');
  if (state.wires.some((w) => w.section < minSection)) reasons.push('SECTION');
  if (cableOnly && state.wires.some((w) => !w.cable)) reasons.push('CABLE');
  return { passed: !reasons.length, reasons };
}
