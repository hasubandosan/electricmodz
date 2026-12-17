// Стек отмены (не модуль): снимки components + wires + cables, отдельная история на каждый уровень.
const LIMIT = 100;
const snap = (s) => JSON.stringify({ components: s.components, wires: s.wires, cables: s.cables });

export function createHistory() {
  const levels = new Map();
  let h = null, id, grouped = false;
  const commit = (s) => {
    const next = snap(s);
    if (next === h.present) return;
    h.past.push(h.present);
    if (h.past.length > LIMIT) h.past.shift();
    h.present = next;
    h.future = [];
  };
  const move = (from, to) => {
    if (grouped || !h?.[from].length) return null;
    h[to].push(h.present);
    h.present = h[from].pop();
    return JSON.parse(h.present);
  };
  return {
    // Каждое изменение состояния; внутри группы шаг не пишется.
    track(s) {
      if (!h || s.levelId !== id) {
        id = s.levelId;
        if (!levels.has(id)) levels.set(id, { past: [], future: [], present: snap(s) });
        h = levels.get(id);
      }
      if (!grouped) commit(s);
    },
    begin() { grouped = true; },
    end(s) { grouped = false; if (h) commit(s); },
    undo: () => move('past', 'future'),
    redo: () => move('future', 'past'),
    canUndo: () => !!h?.past.length,
    canRedo: () => !!h?.future.length,
  };
}
