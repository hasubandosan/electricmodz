// Прогресс игрока в localStorage (не модуль): схемы уровней и отметки «пройден».
const KEY = 'electricmodz.v1';

export const read = () => {
  try { return { levels: {}, ...JSON.parse(localStorage.getItem(KEY)) }; } catch { return { levels: {} }; }
};
export const write = (v) => { try { localStorage.setItem(KEY, JSON.stringify(v)); } catch { /* без сохранения */ } };
// Сброс схемы уровня: отметка «пройден» остаётся.
export const forget = (saved, levelId) => {
  for (const k of ['components', 'wires', 'cables']) delete saved.levels[levelId]?.[k];
};
