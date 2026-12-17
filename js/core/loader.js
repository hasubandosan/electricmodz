// Загрузка JSON-данных: components, levels, issues.
const NAMES = ['components', 'levels', 'issues'];

async function fetchJson(name, base) {
  const res = await fetch(`${base}${name}.json`);
  if (!res.ok) throw new Error(`data/${name}.json: HTTP ${res.status}`);
  return res.json();
}

export async function loadData(base = 'data/') {
  const parts = await Promise.all(NAMES.map((n) => fetchJson(n, base)));
  const data = Object.fromEntries(NAMES.map((n, i) => [n, parts[i]]));
  data.levels = [...data.levels, ...await fetchJson('levels_panel', base),
    ...await fetchJson('levels_3ph', base)]; // щиток (E05), кабель и 3 фазы (E08)
  return data;
}
