// Сечение жилы (медь): допустимый ток, максимальный автомат, загрузка. Чистые функции, без DOM.
// Допустимый длительный ток: скрытая проводка, две нагруженные жилы (ориентир по таблицам ПУЭ).
export const AMPACITY = { 1.5: 19, 2.5: 27, 4: 38, 6: 46 };
export const MAX_BREAKER = { 1.5: 10, 2.5: 16, 4: 25, 6: 32 }; // макс. номинал автомата по сечению (контракт 3.6)

// Загрузка жилы в процентах от допустимого тока её сечения (null, если сечение неизвестно).
export const share = (section, amps) => (AMPACITY[section] ? Math.round((100 * amps) / AMPACITY[section]) : null);

// Строки расчёта по жилам: wires = [{id, name}], report = результат run() или null.
export function loadRows(report, wires, section) {
  const by = new Map((report?.wires ?? []).map((w) => [w.id, w]));
  return wires.map(({ id, name }) => {
    const w = by.get(id);
    if (!w) return { id, name, known: false };
    const currentA = +w.currentA.toFixed(2);
    return { id, name, known: true, currentA, voltageV: w.voltageV, powerW: w.voltageV > 0 ? Math.round(currentA * w.voltageV) : 0,
      limitA: AMPACITY[section], pct: share(section, currentA) };
  });
}
