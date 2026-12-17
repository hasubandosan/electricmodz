import assert from 'node:assert/strict';
import { createHistory } from '../js/ui/undo_stack.js';

const s = (levelId, x) => ({ levelId, components: [{ id: 'c', x }], wires: [] });
const h = createHistory();
h.track(s('a', 0));
assert.equal(h.canUndo(), false);
h.track(s('a', 0));
assert.equal(h.canUndo(), false, 'без изменений шага нет');

h.begin();
[1, 2, 3].forEach((x) => h.track(s('a', x)));
assert.equal(h.undo(), null, 'во время перетаскивания отмена не работает');
h.end(s('a', 3));
assert.equal(h.undo().components[0].x, 0, 'перетаскивание = один шаг');
assert.equal(h.canUndo(), false);
assert.equal(h.redo().components[0].x, 3);

h.track(s('b', 9));
assert.equal(h.canUndo(), false, 'у уровня своя история');
h.track(s('a', 3));
assert.equal(h.undo().components[0].x, 0);
h.track(s('a', 7));
assert.equal(h.canRedo(), false, 'новое действие стирает повтор');
console.log('history: ok');
