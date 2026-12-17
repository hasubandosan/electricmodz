// Хранилище CircuitState (контракт 3.2). Всегда отдаёт копии.
export const CURRENT_V = 1;
export const emptyState = () => ({
  v: CURRENT_V, levelId: null, simulating: false, components: [], wires: [], cables: [],
});

// Миграции по полю v; сейчас достаточно проставить версию.
export function migrate(s) {
  const out = { ...emptyState(), ...s };
  if (!s.v) out.v = 1;
  return out;
}

export function createStore(bus, initial = emptyState()) {
  let s = migrate(structuredClone(initial));
  const store = {
    get: () => structuredClone(s),
    set(next) {
      s = migrate(structuredClone(next));
      bus.emit('state:changed', { state: structuredClone(s) });
    },
    patch(fn) {
      const draft = structuredClone(s);
      fn(draft);
      store.set(draft);
    },
  };
  return store;
}
