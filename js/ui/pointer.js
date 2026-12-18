// Указатель (не модуль): привязка к сетке 12 и перевод экранных координат в мировые.
export const snap = (v) => Math.round(v / 12) * 12;
export const toWorld = (vp, e) => new DOMPoint(e.clientX, e.clientY).matrixTransform(vp.getScreenCTM().inverse());
