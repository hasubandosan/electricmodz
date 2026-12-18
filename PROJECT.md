# PROJECT.md — Тренажёр бытового электромонтажа

> Агент: читай этот файл первым, обновляй в том же диффе, что и код.
> Таблицы построчные, журнал только дописывается в конец.

## 1. Цель и стек
- Тренажёр-симулятор бытового электромонтажа (220/230 В и 3 фазы 400 В, TN-S/TN-C-S): от лампы до щитка.
- Приложение проверяет схему и объясняет, почему она работает или почему авария.
- Vanilla JS (ES-модули), HTML, CSS, SVG. Без сборщика, npm и библиотек.
- Запуск: `python -m http.server 8000` (на `file://` модули не работают).
- Данные (компоненты, уровни, тексты ошибок) в JSON, движок их не знает.

## 2. Правила для агентов
- Один исполнитель (ИИ или человек) = одна задача = один патч `NN-ID.patch` (`git diff`); `NN` — следующий по `git log`. В репозиторий пушит только владелец.
- С чего начать: прочитать этот файл и `git log`, прогнать `tests/*.mjs` (`node tests/<имя>.test.mjs`), взять задачу из раздела 5.1.
- Браузерный smoke-тест: `python tests/ui_smoke.py` из корня (нужны `pip install playwright` и `playwright install chromium`; сервер поднимает сам). Код выхода 0 = всё прошло. Меняете интерфейс — прогоните его до и после.
- Владелец пользуется Windows PowerShell: `&&` не работает, команды даются по одной. Ответы ему по-русски.
- В конце задачи честно написать, что проверено, а что нет.
- Задачу назначает владелец (чтобы двое не взяли одну). В патче: статус `done`, файлы в доске, карта модулей, журнал. Файлы чужой открытой задачи не трогать.
- Контракты (раздел 3) меняются только отдельной задачей + запись в «Журнале контрактов».
- Изменение контракта: обратно совместимое или с миграцией (`v` в CircuitState).
- Выдача только unified diff (`a/`, `b/`, контекст ≥3 строк). Патчи: `*.patch` в `.gitignore`.
- `done` только после чек-листа (раздел 7).
- Модуль ≤ ~60 строк, одна ответственность. Модули не импортируют друг друга: только EventBus и `ctx.state`.
- Хелпер (не модуль): файл без `export default`, не в `js/modules.js`; пишет «(не модуль)» в первой строке. Модуль может импортировать хелпер, но не другой модуль.

## 3. Контракты

### 3.1 Модуль
```js
export default { id: 'name', init(ctx), update?(ctx, dt) }
// ctx = { bus, state, data, $ }
// bus.on(evt, fn) -> off(); bus.emit(evt, payload)
// state.get() -> CircuitState (копия); state.set(next); state.patch(fn(draft))
// data = { components, levels, issues }  (загруженные JSON)
// $ = (sel, root?) -> Element
```
Модули подключаются в `js/modules.js`: одна строка на модуль, строки разделены пустой; задача раскомментирует свою строку (путь от `js/`, без `.js`).
Исключение: `core/*` импортируются всеми, `main.js` подключает модули.

### 3.2 CircuitState (сериализуемый JSON, версия `v`)
```json
{
  "v": 1,
  "levelId": "lvl1",
  "simulating": false,
  "components": [
    { "id": "c1", "type": "source", "x": 80, "y": 120,
      "props": { "rating": 16 },
      "state": { "closed": true } }
  ],
  "wires": [
    { "id": "w1", "from": {"c": "c1", "t": "L"}, "to": {"c": "c2", "t": "in"},
      "color": "brown", "section": 1.5 }
  ]
}
```
- `type` ссылается на `data/components.json`; в состоянии нет функций и ссылок на DOM.
- `props`: `rating` (6/10/16/25/32), `curve` (B/C), `poles` (1/2), `powerW` (нагрузка).
- `state.closed`: включён выключатель/автомат.
- Цвета: `brown|red|black` (L), `blue` (N), `yellowgreen` (PE), `white|orange` (коммутируемая L).
- Сечение: 1.5 / 2.5 / 4 / 6 мм², медь.

Расширение проводов v5 (необязательные поля, движок их игнорирует): `cable` (id многожильного кабеля) и `core` (жила: `L|N|PE|L1|L2|L3`). Кабель = пучок жил с общим сечением; ответвление делается в распредкоробке.

Расширение v19 (W01): необязательное `wires[].pts` — точки изгиба одиночной жилы `[{x,y}]` от `from` к `to`; движок их не видит. Перенос конца (W02) меняет только `from` или `to`; `pts`, `color`, `section` остаются, формат состояния не менялся.

Расширение v15 (кабели, E06): необязательное `cables[]`; в интерфейсе провода рисуются только кабелем, движок по-прежнему видит обычные `wires`.
```json
{ "id": "k1", "type": "nym3", "cores": ["L","N","PE"], "section": 1.5,
  "a": {"x":120,"y":120}, "b": {"x":240,"y":192}, "pts": [{"x":180,"y":120}],
  "link": { "a.L": {"c":"s","t":"L"}, "b.L": {"c":"so","t":"L"} }, "broken": { "N": true } }
```
- `a`, `b` — концы кабеля, `pts` — точки изгиба между ними (трасса `a → pts → b`). Жилы на каждом конце выходят веером.
- `link["<конец>.<жила>"]` — клемма, к которой подключён конец жилы; жилы цепляются по одной. К одной клемме можно подключить несколько жил (узел: гильза, WAGO, клемма коробки).
- `type`: `nym2` (L, N), `nym3` (L, N, PE), `nym5` (L1, L2, L3, N, PE); одно сечение на весь кабель. Цвета жил: L коричневая, N синяя, PE жёлто-зелёная, L2 чёрная, L3 белая.
- `sync(state)` (`js/core/cables.js`) пересобирает из кабелей провода `{id: "<кабель>.<жила>", from, to, color, section, cable, core, broken?}`: жила становится проводом, когда подключены оба её конца. Одиночные провода без `cable` не трогаются. Любое изменение кабеля идёт через `sync` в том же `state.patch`.
- Компонент `splice` (гильза, 4 клеммы в одной шине) идёт в палитре рядом с коробкой.

### 3.3 Описание компонента (`data/components.json`)
```json
{ "id": "switch1", "label": "Выключатель",
  "terminals": [{"id":"a","dx":0,"dy":0},{"id":"b","dx":60,"dy":0}],
  "behavior": { "kind": "contact", "pairs": [["a","b"]] },
  "props": {} }
```
`behavior.kind`: `source` | `contact` (замыкает пары при `state.closed`) | `bus` (все клеммы накоротко: коробка) | `load` (между парами нагрузка, `powerW`) | `earth` (клемма PE, корпус).
Расширения v5: у `source` метки = id его клемм (`L,N,PE` или `L1,L2,L3,N,PE`); у `load` несколько `pairs` = несколько ветвей (мощность делится поровну), `ratedV` (по умолчанию 230).
Расширения v2 (необязательные поля, обратно совместимы): `role` (`switch|breaker|lamp|socket|source|box`), `size` [w,h], `earth` (id клеммы PE у `load`), `groups` (у `bus`: массивы клемм, по умолчанию все клеммы = одна группа), `defaults` {props,state}, `options` (допустимые значения props для инспектора).

Расширение v16 (DIN-рейка, E04; необязательные поля, движок их не видит): компонент `din` с `role: rail`, `behavior.kind: none` (без клемм); `stretch` `{prop, base, per}`: ширина = `base + per * props[prop]` (у рейки `props.modules` — длина в местах 1P, `options` 4…16); у модульных аппаратов (автоматы, УЗО, реле) `din: true`. Аппарат «сидит на рейке», когда его центр по высоте лежит на линии рейки, а сам он целиком между её краями с полями 16; отдельного поля в состоянии нет, посадка вычисляется по координатам.

Расширение v18 (приборы, S02; необязательные поля, движок их не видит): у `load` список `appliances` `[{id, label, short, powerW}]` (`short` ≤ 8 знаков для подписи на детали); в `props` необязательное `appliance` (id прибора). Прибор считается выбранным, пока `props.powerW` равна мощности прибора: ручная смена мощности снимает подпись. Движок по-прежнему видит только `powerW`.

### 3.4 report (результат `SimulationEngine.run(state, defs) -> report`, defs = data/components.json)
```json
{
  "ok": false,
  "issues": [
    { "code": "SHORT_CIRCUIT", "severity": "error",
      "refs": ["w3", "c4"], "params": {} }
  ],
  "loads": [ { "id": "c5", "powered": true, "currentA": 0.43 } ],
  "wires": [ { "id": "w1", "label": "L" } ],
  "tripped": ["c2"]
}
```
Тексты по `code` лежат в `data/issues.json` (`title`, `explain`, `fix`).

Коды `issues`: `SHORT_CIRCUIT`, `OPEN_CIRCUIT`, `SWITCH_ON_NEUTRAL`, `BREAKER_CABLE_MISMATCH`, `NO_EARTH`, `PE_MIXED`, `LAMP_OK`, `OVERLOAD`.

Расширение report v5: `loads[].voltageV` (напряжение на нагрузке по схеме), `loads[].currentA` = ток фазы (максимум по ветвям); новый код `WRONG_VOLTAGE` (напряжение не равно `ratedV`).

Расширение v7 (УЗО): у компонента `rcd: true` (пары L и N); у `load` `props.fault` (пробой на корпус); коды `LEAK_TRIP`, `FAULT_NO_RCD`, `CASE_LIVE`, `RCD_N_BYPASS`.

Расширение v8: необязательное `state.mains.volts` (нет = 230); коды `RELAY_OK`, `RELAY_TRIP`, `RELAY_NO_N`, `OVERVOLTAGE`, `UNDERVOLTAGE`; причина уровня `MAINS`.

Расширение v9: `behavior.kind` = `changeover` с `positions` (два набора пар, `state.closed` выбирает), `short` (подпись); коды `TWO_WAY_OK`, `THREE_WAY_OK`.

Расширение v12 (аварии): необязательное `wires[].broken` (провод не проводит); `run(state, defs, { touch: {kind: 'comp'|'wire', id} })` добавляет результат касания первым в `issues`; коды `WIRE_BROKEN`, `NEUTRAL_BREAK`, `TOUCH_RCD`, `TOUCH_SHOCK`, `TOUCH_SAFE`. `sim:run` принимает `{touch?}`. Касание не хранится в состоянии.

Расширение v14 (анимация тока): `wires[]` = `{id, label, currentA, dir, voltageV}`; `currentA` — ток провода, А (по кратчайшему пути от источника к ветви нагрузки, токи общих проводов складываются); `dir` = `1` (ток от `from` к `to`), `-1` (обратно) или `0` (тока нет); `voltageV` — потенциал провода относительно N (фаза = напряжение сети, N и PE = 0). Направление условное: L → нагрузка → N. Если защита сработала или цепь разомкнута, `dir = 0` на всех проводах цепи. При КЗ токи не считаются.

### 3.5 События EventBus
| событие | payload | кто шлёт |
|---|---|---|
| `state:changed` | `{state}` | state-store |
| `level:load` | `{levelId}` | панель уровней |
| `level:loaded` | `{level}` | level-runner |
| `palette:pick` | `{type}` | палитра |
| `canvas:click` | `{x, y}` | канвас |
| `canvas:place` | `{type, x, y}` | place |
| `wire:created` | `{from, to}` | инструмент провода |
| `wire:remove` | `{id, part?, i?}` | menu, gestures; part = `bend` убирает изгиб |
| `component:select` | `{id \| null}` | render, канвас |
| `component:toggle` | `{id}` | toggle (клик в симуляции), gestures (двойной клик/тап), menu |
| `menu:open` | `{id, kind: comp\|wire\|cable, x, y, part?, end?, core?, i?}` | gestures (x, y — экранные; у кабеля part = body, end, bend или tip) |
| `component:remove` | `{id}` | gestures, menu |
| `wire:cancel` | `{}` | gestures, erase |
| `wire:mode` | `{on}` | wiring: режим одиночной жилы |
| `erase:mode` | `{on}` | erase |
| `pinch:start` | `{}` | pinch: отменить drag и панораму |
| `view:zoom` | `{x, y, dx, dy, factor}` (x, y — экранные) | pinch |
| `view:set` | `{x, y, k}` | fit |
| `panel:open` | `{name: ''\|left\|right}` | menu |
| `cable:pick` | `{type \| null}` | cable_lay, erase: режим прокладки кабеля |
| `cable:laid` | `{id}` | cable_lay |
| `cable:remove` | `{id, part?, i?, end?, core?}` | gestures, cable_menu: без part — кабель, `bend` — изгиб, `tip` — отсоединить жилу |
| `menu:items` | `{...menu:open, add(text, fn)}` | menu: пункты кабеля добавляет cable_menu, жилы — wire_bend |
| `sim:run` | `{}` | кнопка «Проверить» |
| `sim:report` | `{report}` | sim-runner |
| `reset` | `{}` | кнопка «Сброс» |
| `history:begin` | `{}` | drag: начало группы (один шаг отмены) |
| `history:end` | `{}` | drag: конец группы |

### 3.6 Алгоритм SimulationEngine (чистая функция)
1. **Узлы:** union-find по клеммам. Объединяем: концы проводов; клеммы `bus`; пары `contact` при `closed`.
2. **Метки:** от клемм `source` (L, N, PE) BFS по узлам. Узел получает набор меток `{L,N,PE}` и флаг «через контакт» (был ли контакт выключателя на пути).
3. **КЗ:** есть узел с метками L и N одновременно, и на пути нет нагрузки → `SHORT_CIRCUIT`. Срабатывают автоматы с замкнутым контактом на пути тока КЗ (простой путь источник L → КЗ → источник N, `sim/shortpath.js`, v22): последовательные (вводной и линейный) срабатывают вместе, соседние ветки общей шины и уже выключенные автоматы нет.
4. **Нагрузка:** для `load` смотрим метки обеих сторон. `{L}`+`{N}` → запитана, ток `I = P / 230`. Нет L или N → `OPEN_CIRCUIT` с указанием, чего не хватает.
5. **Выключатель в нуле:** L подаётся на нагрузку без контакта, а N только через контакт → `SWITCH_ON_NEUTRAL`.
6. **Кабель и автомат:** для каждого провода на пути тока: макс. номинал автомата по сечению (1.5→10 А, 2.5→16, 4→25, 6→32). Если `rating` выше → `BREAKER_CABLE_MISMATCH` (обход не проходит сквозь другие автоматы: провод за следующим автоматом проверяется по нему, v20). Ток нагрузки выше номинала → `OVERLOAD`.
7. **PE:** клемма PE розетки без метки PE → `NO_EARTH`; метки L/N на PE-узле → `PE_MIXED`.
8. Результат собирается в `report` (3.4). Без DOM, без побочных эффектов, без `Date`/`Math.random`.

Обобщение v5: метки = id клемм источников. КЗ = узел, достижимый из двух разных меток (кроме PE). Напряжение между метками: нулевой и фаза = 230 В, две фазы = 400 В. Ток ветви `I = (P / число ветвей) / ratedV`. Автомат проверяется по каждому полюсу отдельно.

### 3.7 Level (`data/levels.json` — массив)
```json
{ "id": "lvl1", "title": "...", "goal": "...", "hint": "...",
  "palette": ["switch1", "lamp"],
  "start": { "components": [], "wires": [] },
  "pass": { "require": ["LAMP_OK"], "strict": true,
            "props": [{"ref": "b", "prop": "rating", "eq": 16}], "minSection": 2.5 },
  "solution": { "add": [{"a": "j.a2", "b": "sw.a", "color": "brown", "section": 1.5}],
                "edit": [{"wire": "w1", "section": 2.5}] } }
```
- `pass.cableOnly: true` (v21): все провода должны быть жилами кабеля, иначе reason `CABLE`.
- `palette`: типы, которые можно добавлять. `start`: стартовая схема (без `v`).
- `check(level, state, report) -> {passed, reasons[]}` (`js/sim/levelcheck.js`, чистая).
- `require`: коды issues, которые обязаны быть. `strict`: других кодов быть не должно.
- `props`, `minSection`: доп. условия. `reasons`: `MISSING:<код>`, `UNEXPECTED:<код>`, `PROP:<ref>.<prop>`, `SECTION`.
- Тест перед `solution` выставляет номиналы из `pass.props` (так игрок меняет их в свойствах).
- `solution` нужен тестам и подсказке «показать ответ».
- Песочница (v17): уровень с `sandbox: true` без `pass` и `solution`; `check` для него всегда `{passed: false, reasons: []}`, уровень не отмечается пройденным, консоль пишет «Песочница: свободная схема» и объяснения по issues. Её `palette` = все компоненты `data/components.json` (тест следит за этим), `start` пустой. Песочница первая в списке и открывается при первом запуске; в списке не нумеруется.

### 3.8 SVG-слой (контракт для UI-модулей)
- canvas создаёт в `#field`: `g#viewport` (transform: зум/панорама) со слоями `g#layer-wires`, `g#layer-comps`, `g#layer-overlay`. Мировые координаты = координаты внутри `#viewport`.
- Клик по пустому месту без сдвига: `canvas:click {x, y}` (мировые) и `component:select {id: null}`.
- `palette:pick {type|null}` включает размещение: следующий `canvas:click` создаёт компонент (с `defaults`), шлёт `canvas:place` и сбрасывает выбор.
- render перерисовывает `layer-wires` и `layer-comps` при `state:changed`; `sim:report {report}` подсвечивает (`report: null` снимает).
- DOM: `g.comp[data-id]` (+ классы роли и `selected bad on trip`); `circle.term[data-c][data-t][data-x][data-y]` (x, y = мировые координаты клеммы); `path.wire[data-id]`; `path.hit[data-id]` (невидимая область клика провода).
- Хелперы `js/ui/svg.js` (не модуль): `el(tag, attrs, parent)`, `termPos(comp, def, tid) -> {x, y, ux, uy}`, `wirePath(a, b)`.
- Кабели (v15): `g#layer-cables` над компонентами (оболочка `path.sheath`, жилы `path.core`, ручки `path.chit[data-part=body]`, `circle.cend[data-end]`, `circle.cbend[data-i]`, `circle.ctip[data-end][data-core]`), группа `g.cable[data-id]`. `g#layer-flow` лежит над кабелями. `g#layer-cable-ui` — превью прокладки и перетаскивания. Жилы-провода (`wires[].cable`) `render` не рисует.
- Рейки (E04) `render` рисует первыми, под остальными компонентами: `g.comp.rail` с прорезями `rect.slot`. `js/ui/din.js` (не модуль): `sizeOf(c, def)`, `mountedOn(state, defs, rail)`, `seat(state, defs, c, x, y)`; используют drag, place и render_comp.
- Изгибы жилы (W01): `circle.wbend[data-id][data-i]` в `#layer-wires`, только у выбранного провода вне симуляции; путь строит `js/ui/wire_geo.js` (не модуль).
- Перенос конца жилы (W02, v23): `g#layer-wire-ui` — последний слой в `#viewport` (над кабелями и потоком); в нём кольца `circle.wend[data-id][data-end=from|to]` на концах выбранной одиночной жилы (не в симуляции, не в режимах «Одиночная жила», «Удаление», прокладки кабеля) и превью переноса (`path.preview`, `circle.term-hot`). Жила кабеля колец не получает.
- Для отладки `window.__ctx` = ctx.

## 4. Карта модулей
| файл | ответственность | статус | владелец |
|---|---|---|---|
| index.html | каркас страницы, 3 колонки | ready | T02 |
| css/theme.css | тёмная тема, сетка | ready | T02 |
| js/main.js | загрузка data/, подключение модулей | ready | T02 |
| js/modules.js | реестр модулей (строка на модуль) | ready | T02 |
| js/core/bus.js | EventBus | ready | T01 |
| js/core/store.js | CircuitState store + миграции `v` | ready | T01 |
| js/core/loader.js | fetch JSON-данных | ready | T01 |
| js/sim/graph.js | union-find, узлы | ready | T06 |
| js/sim/labels.js | распространение меток L/N/PE | ready | T06 |
| js/sim/rules.js | КЗ, обрыв, выключатель в нуле, LAMP_OK | ready | T07 |
| js/sim/severity.js | коды issues и severity | ready | T07 |
| js/sim/loads.js | нагрузки, ток I=P/U | ready | T07 |
| js/sim/rules_breaker.js | автомат/кабель, перегрузка | ready | T07 |
| js/sim/rules_pe.js | заземление | ready | T07 |
| tests/engine.test.mjs | сценарные тесты движка, в том числе срабатывание автоматов при КЗ на общей шине (`node tests/engine.test.mjs`) | ready | B01 |
| tests/phases.test.mjs | 2/3 фазы, WRONG_VOLTAGE, 3P-автомат | ready | E07 |
| js/sim/engine.js | `run(state) -> report` | ready | B01 |
| js/sim/shortpath.js | автоматы на пути тока КЗ: блок графа с виртуальным ребром источник–источник (не модуль) | ready | B01 |
| js/ui/canvas.js | SVG-поле, зум и панорама | ready | T08 |
| js/ui/place.js | размещение компонента из палитры | ready | T08 |
| js/ui/svg.js | хелперы SVG (не модуль) | ready | T08 |
| js/ui/render.js | отрисовка компонентов и проводов | ready | T09 |
| js/ui/render_comp.js | отрисовка одного компонента и клемм | ready | T09 |
| css/scene.css | стили схемы | ready | T09 |
| js/ui/wiring.js | режим «Одиночная жила»: кнопка, прокладка с изгибами, превью | ready | R01 |
| js/ui/wire_make.js | создание жилы: начало прокладки, id, цвет по метке (не модуль) | ready | R01 |
| js/ui/wire_remove.js | wire:remove: удаление жилы и её изгиба | ready | R01 |
| js/ui/pointer.js | snap к сетке 12 и экранные → мировые координаты (не модуль) | ready | R01 |
| js/ui/wire_bend.js | перетаскивание и добавление изгибов жилы | ready | W01 |
| js/ui/wire_geo.js | путь жилы с изгибами (не модуль) | ready | W01 |
| tests/wires.test.mjs | тесты геометрии жил и правил переноса конца (`moveEnd`) | ready | W02 |
| js/ui/wire_move.js | перенос конца одиночной жилы на другую клемму: кольца на концах, перетаскивание, отмена одним шагом | ready | W02 |
| js/ui/wire_end.js | правила и запись переноса конца: `moveEnd(draft, id, end, to)` (не модуль) | ready | W02 |
| js/ui/wire_aim.js | кольца на концах и превью переноса (не модуль) | ready | W02 |
| js/ui/gestures.js | колёсико, меню, двойной клик/тап, режим удаления | ready | R01 |
| js/ui/hit_target.js | что под указателем: провод, изгиб, кабель, компонент (не модуль) | ready | R01 |
| js/ui/erase.js | кнопка и режим «Удаление» | ready | U02 |
| js/ui/menu.js | окно меню элемента, удаление компонента | ready | R01 |
| js/ui/menu_items.js | пункты меню компонента, провода, кабеля (не модуль) | ready | R01 |
| js/ui/palette.js | левая панель компонентов | ready | T11 |
| js/ui/levels.js | список уровней, цели | ready | R01 |
| js/ui/progress.js | прогресс в localStorage: чтение, запись, сброс схемы уровня (не модуль) | ready | R01 |
| js/ui/inspector.js | правая панель свойств | ready | T13 |
| js/ui/console.js | консоль отчёта, подсветка | ready | T14 |
| js/ui/toolbar.js | сброс, «Проверить» | ready | T15 |
| js/ui/simrun.js | связка `sim:run` → engine → `sim:report` | ready | T15 |
| js/ui/toggle.js | переключение в симуляции | ready | T16 |
| js/sim/rules_rcd.js | УЗО и пробой на корпус | ready | E01 |
| js/sim/rules_faults.js | обрывы и касание | ready | E10 |
| js/sim/flow.js | токи и направление по проводам | ready | E11 |
| js/core/cables.js | модель кабелей: типы, addCable, sync (жилы → провода), изгибы | ready | E06 |
| js/sim/ampacity.js | допустимый ток и макс. автомат по сечению, загрузка жилы, строки расчёта (не модуль) | ready | S03 |
| js/ui/calc.js | блок «Расчёт» в инспекторе кабеля и провода: ток, мощность, % от допустимого | ready | S03 |
| tests/ampacity.test.mjs | тесты таблиц сечений и строк расчёта жил | ready | S03 |
| js/ui/appliance.js | список приборов в инспекторе нагрузки (подставляет мощность) | ready | S02 |
| tests/appliances.test.mjs | тесты приборов: ток каждого прибора, перегрузка | ready | S02 |
| js/ui/din.js | DIN-рейка: размер, посадка аппаратов, что стоит на рейке (не модуль) | ready | E04 |
| tests/din.test.mjs | тесты рейки: размер, посадка, нахлёст, mountedOn, движок | ready | E04 |
| js/ui/cable_geo.js | геометрия: оболочка, веер жил, путь жилы (не модуль) | ready | E06 |
| js/ui/cable.js | отрисовка кабелей и ручек | ready | E06 |
| js/ui/cable_lay.js | кнопки типов, прокладка кликами, изгибы | ready | R01 |
| js/ui/cable_drag.js | перетаскивание кабеля, концов, изгибов, жил к клеммам | ready | R01 |
| js/ui/cable_move.js | ближайшая клемма и сдвиг части кабеля (не модуль) | ready | R01 |
| js/ui/cable_menu.js | ПКМ-меню кабеля, cable:remove | ready | E06 |
| tests/cables.test.mjs | тесты кабелей: жилы → провода, гильза, изгибы, геометрия | ready | E06 |
| js/ui/flow.js | анимация тока: скорость = ток, густота = напряжение | ready | E11 |
| tests/flow.test.mjs | тесты токов по проводам и шкал анимации | ready | E11 |
| tests/faults.test.mjs | тесты обрывов и касания | ready | E10 |
| data/components.json | описание компонентов | ready | T03 |
| data/levels.json | песочница и уровни 1–7 | ready | T05 |
| js/sim/levelcheck.js | check(level,state,report) | ready | T05 |
| tests/levels.test.mjs | старт не проходит, solution проходит | ready | T05 |
| data/levels_panel.json | уровни щитка 8–9 (loader добавляет их к levels) | ready | E05 |
| data/levels_3ph.json | уровни 10–12: кабель, 3 фазы, 400 В | ready | E08 |
| data/issues.json | тексты ошибок | ready | T04 |
| css/mobile.css | раскладка телефона | ready | U03 |
| js/ui/mobile.js | вкладки панелей, строка итога | ready | U03 |
| js/ui/pinch.js | масштаб двумя пальцами | ready | U03 |
| js/ui/fit.js | «вся схема» | ready | U03 |
| js/ui/history.js | кнопки и клавиши отмены/повтора | ready | U01 |
| js/ui/undo_stack.js | стек отмены по уровням (не модуль) | ready | U01 |
| tests/history.test.mjs | тесты стека отмены | ready | U01 |
| js/sim/rules_multiway.js | проходные и перекрёстные выключатели | ready | E03 |
| js/sim/rules_voltage.js | реле напряжения, повышенное и пониженное | ready | E02 |
| js/ui/drag.js | перетаскивание компонентов | ready | F02 |
| js/ui/mains.js | блок «Сеть и аварии» | ready | E09 |
| tests/multiway.test.mjs | тесты проходных выключателей | ready | E03 |
| tests/ui_smoke.py | браузерный smoke-тест (Playwright): все уровни открываются и проходятся, мышь, меню, перенос конца жилы, кабель, отмена, телефон, консоль без ошибок | ready | W02 |
| tests/rcd.test.mjs | тесты УЗО | ready | E01 |
| tests/voltage.test.mjs | тесты реле напряжения | ready | E02 |

## 5. Доска задач
| ID | описание | статус | агент | файлы | зависит от |
|---|---|---|---|---|---|
| C01 | Расширение контракта 3.3 (role, size, earth, groups, defaults, options) | done | claude | PROJECT.md | — |
| C02 | Контракт run(state, defs) (3.4, 3.6) | done | claude | PROJECT.md | C01 |
| C03 | Контракт 3.7: формат Level, реестр модулей | done | claude | PROJECT.md | C02 |
| C04 | Контракт v5: кабель, 2/3 фазы, ratedV, WRONG_VOLTAGE | done | claude | PROJECT.md | C03 |
| C05 | Контракт 3.8: SVG-слой и DOM | done | claude | PROJECT.md | C04 |
| T01 | EventBus, store, loader | done | claude | js/core/* | — |
| T02 | Каркас страницы и тема | done | claude | index.html, css/theme.css, js/main.js, js/modules.js | T01, T05 |
| T03 | components.json (все компоненты MVP) | done | claude | data/components.json | C01 |
| T04 | issues.json (тексты ошибок) | done | claude | data/issues.json | — |
| T05 | levels.json (3 уровня) | done | claude | data/levels.json, js/sim/levelcheck.js, tests/levels.test.mjs | T03, C03 |
| T06 | graph.js + labels.js | done | claude | js/sim/graph.js, js/sim/labels.js | T01 |
| T07 | rules.js + engine.js | done | claude | js/sim/{rules,rules_breaker,rules_pe,severity,loads,engine}.js, tests/engine.test.mjs | T06, C02 |
| T08 | SVG-канвас, зум, панорама | done | claude | js/ui/canvas.js, js/ui/place.js, js/ui/svg.js, js/modules.js, js/main.js | T02, C05 |
| T09 | Отрисовка компонентов и проводов | done | claude | js/ui/render.js, js/ui/render_comp.js, css/scene.css, index.html, js/modules.js | T08, T03 |
| T10 | Инструмент провода, удаление (клик/ПКМ) | done | claude | js/ui/wiring.js, js/modules.js, css/scene.css | T09 |
| T11 | Палитра компонентов | done | claude | js/ui/palette.js, js/modules.js, css/theme.css | T03, T08 |
| T12 | Панель уровней | done | claude | js/ui/levels.js, js/modules.js, css/theme.css | T05, T02 |
| T13 | Инспектор (номинал, сечение, цвет) | done | claude | js/ui/inspector.js, js/ui/render.js, js/modules.js, css/scene.css, css/theme.css | T09 |
| T14 | Консоль отчёта и подсветка | done | claude | js/ui/console.js, js/modules.js, css/theme.css | T07, T04 |
| T15 | Тулбар и simrun | done | claude | js/ui/toolbar.js, js/ui/simrun.js, js/modules.js | T07 |
| T16 | Переключение выключателей/автоматов в симуляции | done | claude | js/ui/toggle.js, toolbar.js, place.js, console.js, js/modules.js | T09, T15 |
| F01 | Подписи в распредкоробке не налезают | done | claude | js/ui/render_comp.js | T16 |
| F02 | Перетаскивание компонентов | done | claude | js/ui/drag.js, js/modules.js, css/scene.css | T16 |
| F03 | Сохранение прогресса (localStorage) | done | claude | js/ui/levels.js, css/theme.css | T16 |
| F04 | Цвет нового провода по потенциалу | done | claude | js/ui/wiring.js | T16 |
| E01 | УЗО и дифавтоматы | done | claude | js/sim/rules_rcd.js, js/sim/*, data/*, js/ui/*, tests/rcd.test.mjs | T07 |
| E02 | Реле напряжения | done | claude | js/sim/*, data/*, js/ui/*, tests/voltage.test.mjs | T07 |
| E03 | Проходные и перекрёстные выключатели | done | claude | js/sim/*, data/*, js/ui/render_comp.js, tests/multiway.test.mjs | T07 |
| E04 | DIN-рейка щитка: модульные аппараты садятся на рейку, рейка носит их с собой | done | claude | js/ui/{din,drag,place,render,render_comp,palette,inspector}.js, data/components.json, css/scene.css, tests/din.test.mjs | T09 |
| E05 | Уровни щитка (квартирный щит) | done | claude | data/levels_panel.json, js/core/loader.js, js/sim/{graph,rules_breaker}.js, tests/levels.test.mjs | E01, E04 |
| E06 | Многожильный кабель в интерфейсе (жилы L/N/PE, ответвление в коробке) | done | claude | js/ui/cable.js | C04, T10 |
| E07 | Движок: метки источника, 2/3 фазы, 3P-автомат, WRONG_VOLTAGE | done | claude | js/sim/*, data/components.json, data/issues.json, tests/phases.test.mjs | C04, T07 |
| E08 | Уровни: кабель и трёхфазное подключение | done | claude | data/levels_3ph.json, js/core/loader.js, tests/levels.test.mjs | E06, E07 |
| E09 | Блок «Сеть и аварии» | done | claude | js/ui/mains.js, console.js, index.html, js/modules.js, css/theme.css | E02 |
| U01 | История действий: Ctrl+Z / Ctrl+Y и кнопки отмены | done | claude | js/ui/history.js, js/ui/undo_stack.js, js/ui/drag.js, js/modules.js, css/theme.css, tests/history.test.mjs | E03 |
| U02 | Управление: колёсико удаляет, меню (ПКМ / долгое нажатие), двойной клик переключает, режим удаления | done | claude | js/ui/{gestures,erase,menu,wiring,toggle,drag,canvas}.js, js/modules.js, css/* | U01 |
| E10 | Аварии на элементах: пробой, касание человека, обрыв провода и нуля | done | claude | js/sim/{rules_faults,engine,graph,severity}.js, js/ui/{menu,console,render,simrun}.js, data/issues.json, css/scene.css, tests/faults.test.mjs | U02 |
| U03 | Мобильная раскладка, масштаб двумя пальцами | done | claude | css/mobile.css, js/ui/{mobile,pinch,fit,canvas,drag,gestures,menu}.js, index.html, js/modules.js | U02 |
| S01 | Песочница: уровень без цели, все компоненты в палитре, свободная схема без проверки «пройден» | done | claude | data/levels.json, js/sim/levelcheck.js, js/ui/{levels,console}.js, css/theme.css, tests/levels.test.mjs | E04 |
| S02 | Реальные нагрузки: мощность из списка приборов (лампа, чайник, обогреватель, плита), значения в инспекторе | done | claude | data/components.json, js/ui/{appliance,render_comp}.js, js/modules.js, tests/appliances.test.mjs | S01 |
| S03 | Расчёт жил: ток, мощность и допустимый ток по сечению в подсказке и инспекторе кабеля | done | claude | js/sim/{ampacity,rules_breaker}.js, js/ui/{calc,cable,render}.js, js/modules.js, css/theme.css, tests/ampacity.test.mjs | S01 |
| W01 | Отдельные жилы (одиночные провода) с изгибами: прокладка от клеммы к клемме с точками изгиба, перетаскивание и удаление изгибов; нужны для щитка | done | claude | js/ui/{wiring,wire_bend,wire_geo,render,flow,menu,gestures,mobile}.js, js/modules.js, css/scene.css, tests/wires.test.mjs | S01, E06 |
| E11 | Анимация тока: бегущие точки, скорость = ток, густота и яркость = напряжение | done | claude | js/sim/{flow,engine,graph}.js, js/ui/{flow,render}.js, js/modules.js, css/scene.css, tests/flow.test.mjs | E10, U03 |
| F05 | Текст LAMP_OK подходит и для схем без выключателя | done | claude | data/issues.json | E05 |
| E12 | Шины N и PE для щитка, уровни 8–9 с ними | done | claude | data/{components,levels,levels_panel}.json | E05 |
| F06 | Уровни 10–11 засчитываются только с кабелем | done | claude | js/sim/levelcheck.js, js/ui/console.js, data/levels_3ph.json, tests/levels.test.mjs | E08 |
| R01 | Разделить модули длиннее 60 строк: wiring, menu, cable_drag, cable_lay, gestures, levels | done | claude | js/ui/{wiring,menu,cable_drag,cable_lay,gestures,levels}.js, js/ui/{wire_make,wire_remove,pointer,menu_items,hit_target,progress,cable_move}.js, js/modules.js | W01, E06 |
| R02 | Браузерный smoke-тест: уровни открываются и проходятся, консоль без ошибок | done | claude | tests/ui_smoke.py | R01 |
| B01 | Лишние срабатывания автоматов при КЗ на ветках с общей шиной | done | claude | js/sim/{shortpath,engine}.js, tests/engine.test.mjs | T07 |
| W02 | Перенос конца одиночной жилы на другую клемму: кольцо на конце выбранной жилы, тянуть к клемме, отмена одним шагом | done | claude | js/ui/{wire_move,wire_end,wire_aim}.js, js/modules.js, css/scene.css, tests/wires.test.mjs, tests/ui_smoke.py | W01 |

### 5.1 Открытые задачи (брать отсюда, сверху вниз)
| ID | что сделать | готово, когда | файлы | кто может |
|---|---|---|---|---|
| Q01 | Пройти уровни 8–12 мышью и с телефона | найденные баги записаны новыми задачами | только PROJECT.md | человек |
| X01 | Экспертная проверка текстов, уровней и таблицы токов по ПУЭ / IEC 60364 | замечания оформлены задачами с указанием пункта нормы | data/*, js/sim/ampacity.js | электрик |
| S04 | Сохранить схему в JSON-файл и загрузить обратно (задел под «смета-планировку») | сохранённая схема загружается без потерь, чужой JSON не ломает страницу | js/ui/file.js, js/modules.js | ИИ, разраб |
| P01 | Длина кабеля и падение напряжения | сначала отдельная задача на контракт, затем расчёт с тестами | отложено до связки с планировкой | — |
| P02 | Ток КЗ, времятоковые кривые, селективность, типы УЗО | сначала X01 и задача на контракт | отложено | — |

## 6. Ограничения и известные баги
- Медь, постоянные значения мощности; нагрузки симметричны, перекос фаз и ток в N не считаются; 4P-автомата нет.
- Касание: человек стоит на земле и касается одного проводника или корпуса; сопротивление тела и пола не учитывается, заземлённый корпус считается безопасным.
- Обрыв общего нуля в 3 фазах не считает перекос напряжений; кнопка «Обрыв нуля» в блоке сети по-прежнему просто подаёт 380 В.
- Нет учёта длины кабеля и падения напряжения.
- Срабатывание автомата упрощено (по номиналу и B/C, без времятоковой кривой; при КЗ по положению на пути тока).
- УЗО только 30 мА, без типов и селективности.
- На узком экране схема после «вся схема» мелкая: перед соединением клемм увеличьте двумя пальцами.
- История отмены живёт до перезагрузки страницы (до 100 шагов на уровень); напряжение сети в неё не входит.
- При КЗ срабатывают все автоматы на пути тока (вводной и линейный вместе: селективности по токам и времени нет, это P02); автоматы соседних веток общей шины не срабатывают (B01).
- Кабели (E06) и одиночные жилы (W01): изгибы жилы не двигаются вместе с компонентом; изгиб ставится только на пустом месте поля (не поверх компонента или кабеля). Перенос конца (W02): только у одиночной жилы (у жилы кабеля перетаскивается кончик, E06); цвет жилы при переносе не меняется (сменить в инспекторе); нельзя перенести на клемму второго конца или туда, где уже есть такая же жила. Одно сечение на весь кабель. Кабели не огибают компоненты и не считают длину (падения напряжения нет). Жилы, у которых не подключены оба конца, движок не видит.
- Расчёт жил (S03): допустимый ток — ориентир для меди при скрытой проводке и двух нагруженных жилах (1.5 → 19 А, 2.5 → 27 А, 4 → 38 А, 6 → 46 А); температура, пучки кабелей, способ прокладки и длина не учитываются. Токи показываются только после «Проверить», при сработавшей защите они нулевые. Процент выше 100 подсвечивается красным.
- Приборы (S02): мощность постоянная, cos φ = 1, пусковых токов нет (двигатели, холодильник, лампы накаливания в момент включения); список приборов типовой, без разброса по моделям.
- Песочница (S01): схема сохраняется в localStorage как у остальных уровней; «Сброс» очищает поле. Новые компоненты автоматически в палитру не попадают: добавляйте их id в `palette` песочницы (тест `levels` напомнит).
- DIN-рейка (E04): только для модульных аппаратов (`din: true`); посадка по сетке 10 и без нахлёста, если места нет, аппарат остаётся там, где его отпустили. Корпуса щитка нет; шины N и PE (E12) на рейку не садятся. Удаление рейки аппараты не трогает.
- Ток по проводам (E11) считается суперпозицией по кратчайшему пути: для сетей-деревьев (бытовая разводка) точно, для петель и параллельных проводов между одними клеммами приближённо. Направление условное (L → N), реальный переменный ток меняет знак. При КЗ и утечке на корпус ток по проводам не анимируется. Падения напряжения на проводах нет: «напор» на всей фазе одинаков, на N и PE равен 0.
- Анимация проверена тестами движка; в браузере смотреть вручную (чек-лист, раздел 7).
- Smoke-тест (R02): решения уровней подставляются в состояние, а не собираются мышью (мышью собирается только уровень 1); у уровней 10–11 жилы помечаются как кабельные искусственно; масштаб двумя пальцами, вкладки панелей телефона, перенос изгибов и анимация тока не проверяются; перенос конца жилы проверяется мышью (касанием только вручную).


## 7. Чек-лист готовности
- [ ] `git apply --check --stat change.diff` проходит
- [ ] сервер стартует, консоль браузера без ошибок (`python tests/ui_smoke.py`)
- [ ] затронутые сценарии уровней проходят вручную
- [ ] PROJECT.md обновлён (доска, карта модулей, журнал)

## 8. Журнал контрактов
версия | дата | задача | изменение
--- | --- | --- | ---
v1 | 2026-12-17 | init | первичные контракты 3.1–3.6
v2 | 2026-12-17 | C01 | 3.3: поля role, size, earth, groups, defaults, options (необязательные)
v3 | 2026-12-17 | C02 | 3.4/3.6: run(state, defs); wires[].currentA убран (только label)
v4 | 2026-12-17 | C03 | 3.7 формат Level; 3.1 реестр js/modules.js
v5 | 2026-12-17 | C04 | 3.2 wires cable/core; 3.3 source-метки, ratedV, pairs; 3.4 voltageV, WRONG_VOLTAGE; 3.6 обобщение меток
v6 | 2026-12-17 | C05 | 3.8 SVG-слой: слои, DOM-атрибуты, canvas:click, palette:pick
v7 | 2026-12-17 | E01 | rcd, props.fault, 4 кода УЗО (обратно совместимо)
v8 | 2026-12-17 | E02 | state.mains, реле напряжения, 5 кодов (обратно совместимо)
v9 | 2026-12-17 | E03 | changeover, short, 2 кода (обратно совместимо)
v10 | 2026-12-17 | U01 | 3.5: события history:begin / history:end (обратно совместимо)
v11 | 2026-12-17 | U02 | 3.5: menu:open, component:remove, wire:cancel, erase:mode; component:toggle работает и вне симуляции
v12 | 2026-12-17 | E10 | wires[].broken, run(..., {touch}), 5 кодов (обратно совместимо)
v13 | 2026-12-17 | U03 | 3.5: pinch:start, view:zoom, view:set, panel:open (обратно совместимо)
v14 | 2026-12-17 | E11 | 3.4: wires[].currentA, dir, voltageV (обратно совместимо; currentA возвращён после v3)
v15 | 2026-12-17 | E06 | 3.2: cables[] (концы, изгибы, link жил к клеммам), sync -> wires; 3.5: cable:pick, cable:laid, cable:remove, menu:items, menu:open с part; 3.8: слои кабелей (обратно совместимо)
v16 | 2026-12-17 | E04 | 3.3: компонент `din` (role rail, behavior none, stretch), `din: true` у модульных аппаратов; 3.8: порядок слоёв и din.js (обратно совместимо)
v17 | 2026-12-17 | S01 | 3.7: уровень `sandbox: true` без pass/solution, check возвращает «не пройден» без причин (обратно совместимо)
v18 | 2026-12-17 | S02 | 3.3: load.appliances, props.appliance (обратно совместимо)
v19 | 2026-12-17 | W01 | wires[].pts, событие wire:mode, wire:remove с part=bend, menu:items для провода (обратно совместимо)
v20 | 2026-12-17 | E05 | 3.6: проверка кабеля не идёт сквозь нижестоящие автоматы; уровни также из levels_panel.json
v21 | 2026-12-17 | F06 | 3.7: pass.cableOnly, reason CABLE (обратно совместимо)
v22 | 2026-12-18 | B01 | 3.6 шаг 3: при КЗ срабатывают только автоматы на пути тока, не соседние ветки общей шины; формат report не менялся (обратно совместимо)
v23 | 2026-12-18 | W02 | 3.8: слой `g#layer-wire-ui` и кольца `circle.wend`; 3.2: перенос конца жилы меняет только `from`/`to` (обратно совместимо)

## 9. Журнал изменений
версия | дата | агент | задача | что сделано
--- | --- | --- | --- | ---
0.0 | 2026-12-17 | claude | init | создан PROJECT.md: архитектура, контракты, доска T01–T16, E01–E05
0.0 | 2026-12-17 | claude | C01 | контракт 3.3 v2, обратно совместимо
0.0 | 2026-12-17 | claude | T01 | EventBus, store с migrate(v), loader
0.0 | 2026-12-17 | claude | T03 | 7 компонентов MVP в data/components.json
0.0 | 2026-12-17 | claude | T04 | 8 кодов issues с текстами
0.0 | 2026-12-17 | claude | C02 | контракт движка: run(state, defs)
0.0 | 2026-12-17 | claude | T06 | граф клемм, BFS, метки L/N/PE (state/wiring/direct)
0.0 | 2026-12-17 | claude | T07 | движок run(state, defs), правила, 11 тестов
0.0 | 2026-12-17 | claude | C03 | контракт: формат уровня и реестр модулей
0.0 | 2026-12-17 | claude | T05 | 3 уровня, levelcheck.js, тест уровней
0.0 | 2026-12-17 | claude | T02 | каркас страницы, тёмная тема, main.js, modules.js
0.0 | 2026-12-17 | claude | C04 | контракт v5: кабель, 2/3 фазы, ratedV, WRONG_VOLTAGE; задачи E06-E08
0.0 | 2026-12-17 | claude | E07 | метки источника, 2/3 фазы, WRONG_VOLTAGE, 3P-автомат, 5 компонентов
0.0 | 2026-12-17 | claude | C05 | контракт 3.8: SVG-слой
0.0 | 2026-12-17 | claude | T08 | канвас: зум, панорама, слои; place; svg-хелперы
0.0 | 2026-12-17 | claude | T09 | render: компоненты, клеммы, провода, подсветка по report
0.0 | 2026-12-17 | claude | T10 | провод по двум клеммам, превью, ПКМ удаляет провод/компонент, Esc отменяет
0.0 | 2026-12-17 | claude | T11 | палитра по level.palette, выбор и отмена
0.0 | 2026-12-17 | claude | T12 | список уровней, цель и подсказка, загрузка старта; сам обрабатывает level:load и reset
0.0 | 2026-12-17 | claude | T13 | инспектор: номинал, характеристика, мощность, сечение и цвет провода; выбор провода кликом
0.0 | 2026-12-17 | claude | T14 | итог уровня и объяснения по issues
0.0 | 2026-12-17 | claude | T15 | кнопки «Проверить» и «Сброс», simrun; отчёт снимается при изменении схемы
0.0 | 2026-12-17 | claude | T16 | режим симуляции, переключение выключателей и автоматов с пересчётом
0.0 | 2026-12-17 | claude | F01 | название над коробкой, id под клеммами
0.0 | 2026-12-17 | claude | F02 | drag за корпус, привязка к сетке 12
0.0 | 2026-12-17 | claude | F03 | схема каждого уровня и отметка «пройден»; «Сброс» возвращает старт
0.0 | 2026-12-17 | claude | F04 | N синий и PE жёлто-зелёный и через коробку
0.0 | 2026-12-17 | claude | E01 | УЗО, дифавтомат, пробой на корпус, уровень 4
0.0 | 2026-12-17 | claude | E02 | реле напряжения, напряжение сети, уровень 5
0.0 | 2026-12-17 | claude | E09 | скачки, просадка, обрыв нуля, отключение питания, пробой на корпус
0.0 | 2026-12-17 | claude | E03 | проходной и перекрёстный, уровни 6 и 7; в доске задачи U01-U03, E10
0.0 | 2026-12-17 | claude | U01 | отмена и повтор: кнопки, Ctrl+Z / Ctrl+Y / Ctrl+Shift+Z; перетаскивание одним шагом; «Сброс» тоже отменяется
0.0 | 2026-12-17 | claude | U02 | колёсико удаляет; ПКМ и долгое нажатие открывают меню; двойной клик/тап переключает; режим «Удаление»; порог сдвига в drag
0.0 | 2026-12-17 | claude | E10 | из меню: пробой на корпус, обрыв провода и нуля, касание корпуса и провода
0.0 | 2026-12-17 | claude | U03 | мобильная раскладка с вкладками, масштаб двумя пальцами, «вся схема», крупнее зоны клемм
0.0 | 2026-12-17 | claude | E11 | токи по проводам в движке; бегущие точки по проводам: скорость = ток, густота и яркость = напряжение, красные при аварии; кнопка «Анимация»; ток в подсказке провода
0.0 | 2026-12-17 | claude | E06 | кабели вместо проводов: тип и сечение, трасса с изгибами (клики при прокладке, ПКМ «Добавить изгиб»), веер жил на концах, жилы к клеммам по одной и по несколько в один узел, гильза, перетаскивание кабеля/концов/изгибов, обрыв и касание жилы, анимация тока по жилам
0.0 | 2026-12-17 | claude | E04 | DIN-рейка (длина 4–16 мест): автомат/УЗО/реле садятся на неё при размещении и перетаскивании, встают вплотную без нахлёста, рейка при перетаскивании везёт аппараты; в палитре рейка появляется рядом с автоматом; в доске S01–S03 (песочница), E05/E08 отложены
0.0 | 2026-12-17 | claude | S01 | уровень «Песочница»: первый в списке и по умолчанию, все 19 компонентов в палитре, пустое поле, без оценки; схема сохраняется
0.0 | 2026-12-17 | claude | S02 | приборы в инспекторе: 5 ламп, 11 приборов для розетки, 4 для 3P-розетки, 4 для нагревателя 400 В; мощность подставляется, прибор подписывает деталь; шире списки мощностей
0.0 | 2026-12-17 | claude | S03 | в инспекторе кабеля и провода блок «Расчёт»: допустимый ток и макс. автомат по сечению, ток, мощность и % от допустимого по каждой жиле; процент в подсказках жил; таблица макс. автомата вынесена в sim/ampacity.js; в доске задача W01 (отдельные жилы с изгибами)
0.0 | 2026-12-17 | claude | W01 | одиночные жилы с изгибами: кнопка «Одиночная жила», клемма → точки → клемма; ручки изгибов, ПКМ «Добавить/Убрать изгиб»; в доске E06 отмечена done
0.0 | 2026-12-17 | claude | E05 | уровни щитка 8 (вводной и две линии) и 9 (реле и дифавтомат) на DIN-рейке; вводной 25 А больше не ругается на тонкие линии за своими автоматами
0.0 | 2026-12-17 | claude | E08 | уровни 10 (розеточная линия кабелем), 11 (силовая розетка 3P+N+PE), 12 (нагреватель 400 В)
0.0 | 2026-12-17 | claude | F05 | объяснение LAMP_OK не утверждает, что в схеме есть выключатель
0.0 | 2026-12-17 | claude | E12 | компоненты «Шина N» и «Шина PE» (6 клемм, bus), они в уровнях 8–9 и в песочнице
0.0 | 2026-12-17 | claude | F06 | на уровнях 10–11 одиночные жилы не засчитываются
0.0 | 2026-12-17 | claude | D01 | PROJECT.md сверен с кодом: правила под патчи, карта файлов, ограничения; открытые задачи в 5.1; добавлен README.md
0.0 | 2026-12-18 | claude | R01 | шесть модулей длиннее 60 строк разделены: хелперы pointer, wire_make, menu_items, cable_move, progress, hit_target и модуль wire_remove; поведение не менялось; починена строка F04 в доске и убран мусор от W01
0.0 | 2026-12-18 | claude | R02 | tests/ui_smoke.py: один файл, сервер и Chromium поднимает сам; 12 уровней и песочница, уровень 1 мышью, меню по ПКМ, кабель и отмена, телефон с долгим нажатием, консоль без ошибок; проверен намеренными поломками (ошибка в консоли, сломанное решение, незарегистрированный модуль)
0.0 | 2026-12-18 | claude | B01 | КЗ на ветке общей шины больше не отключает исправные соседние автоматы: срабатывают только автоматы на простом пути источник–КЗ–источник; 6 новых тестов в engine.test.mjs (соседняя ветка, вводной, два КЗ, выключенный автомат, КЗ без автомата, 2P)
0.0 | 2026-12-18 | claude | W02 | конец одиночной жилы переносится на другую клемму: у выбранной жилы на концах кольца, тянуть к клемме (подсветка допустимой, пунктир); отпустил мимо или на недопустимую — без изменений; отмена одним шагом; изгибы и цвет сохраняются; правила в `wire_end.moveEnd` (тесты), кольца скрыты в симуляции и в режимах жилы, удаления, кабеля; в smoke-тест добавлено 6 проверок
