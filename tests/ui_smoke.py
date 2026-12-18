"""Браузерный smoke-тест (R02). Запуск из корня репозитория: python tests/ui_smoke.py

Нужны Python 3.9+ и Playwright (только для этого теста, проект сам без зависимостей):
    pip install playwright
    playwright install chromium

Сервер поднимается сам на свободном порту. Проверяется в настоящем Chromium:
  1. страница грузится, в консоли браузера нет ошибок;
  2. каждый уровень открывается; на старте не пройден; после решения из data/*.json проходит;
  3. песочница открывается без оценки;
  4. мышью: уровень 1 собирается режимом «Одиночная жила», меню по ПКМ, перенос конца жилы, кабель, отмена;
  5. телефонный экран с касанием: страница и уровни открываются.
Код выхода 0 = всё прошло, 1 = есть провал, 2 = нет Playwright.
"""
import functools
import http.server
import sys
import threading
from pathlib import Path

try:
    from playwright.sync_api import sync_playwright
except ImportError:
    print('Нет Playwright: pip install playwright && playwright install chromium')
    sys.exit(2)

ROOT = Path(__file__).resolve().parent.parent
fails = []


def check(name, cond, extra=''):
    print(('ok   ' if cond else 'FAIL ') + name + (f'  [{extra}]' if extra and not cond else ''))
    if not cond:
        fails.append(name)


class Quiet(http.server.SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def serve():
    handler = functools.partial(Quiet, directory=str(ROOT))
    srv = http.server.ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv


# Решение уровня прямо в состоянии (как tests/levels.test.mjs): номиналы, правки сечений, провода.
SOLVE = """(id) => {
  const c = window.__ctx, l = c.data.levels.find((x) => x.id === id);
  const end = (x) => { const [k, t] = x.split('.'); return { c: k, t }; };
  c.state.patch((s) => {
    (l.solution.edit || []).forEach((e) => { s.wires.find((w) => w.id === e.wire).section = e.section; });
    (l.pass.props || []).forEach((p) => { s.components.find((x) => x.id === p.ref).props[p.prop] = p.eq; });
    (l.solution.add || []).forEach((w, i) => s.wires.push({ id: 's' + i, from: end(w.a), to: end(w.b),
      color: w.color, section: w.section, ...(l.pass.cableOnly && { cable: 'k' }) })); // «только кабель»: как в levels.test
  });
}"""
CENTER = """([c, t]) => { const e = document.querySelector(`#layer-comps .term[data-c="${c}"][data-t="${t}"]`);
  const r = e.getBoundingClientRect(); return [r.x + r.width / 2, r.y + r.height / 2]; }"""
ON_PATH = """([sel, f]) => { const e = document.querySelector(sel), q = e.getPointAtLength(e.getTotalLength() * f), m = e.getScreenCTM();
  return [m.a * q.x + m.c * q.y + m.e, m.b * q.x + m.d * q.y + m.f]; }"""


def open_page(browser, base, errors, **ctx):
    page = browser.new_context(**ctx).new_page()
    page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
    page.on('pageerror', lambda e: errors.append(str(e)))
    page.goto(base + '/index.html')
    page.wait_for_function('window.__ctx && window.__ctx.state.get().levelId')
    return page


def levels_check(page):
    levels = page.evaluate('window.__ctx.data.levels')
    for i, lv in enumerate(levels, 1):
        page.click(f'#levels button:nth-of-type({i})')
        page.wait_for_function('(id) => window.__ctx.state.get().levelId === id', arg=lv['id'])
        page.click('#toolbar button:has-text("Проверить")')
        passed = lambda: page.evaluate('(i) => document.querySelectorAll("#levels button")[i].classList.contains("passed")', i - 1)
        text = page.inner_text('#console')
        if lv.get('sandbox'):
            check(f"{lv['id']} песочница: без оценки", not passed() and 'Песочница' in text, text[:60])
            continue
        check(f"{lv['id']} старт не пройден", not passed())
        page.evaluate(SOLVE, lv['id'])
        page.click('#toolbar button:has-text("Проверить")')
        page.wait_for_timeout(100)
        check(f"{lv['id']} решение проходит", passed(), page.inner_text('#console')[:80])


def mouse_check(page):
    page.click('#levels button:nth-of-type(2)')  # уровень 1
    page.wait_for_function('window.__ctx.state.get().levelId === "lvl1"')
    lv = page.evaluate('window.__ctx.data.levels.find((l) => l.id === "lvl1")')
    page.click('#cables button:has-text("Одиночная жила")')
    for w in lv['solution']['add']:
        for end in (w['a'], w['b']):
            page.mouse.click(*page.evaluate(CENTER, end.split('.')))
    page.click('#cables button:has-text("Одиночная жила")')
    page.click('#toolbar button:has-text("Проверить")')
    check('мышью: уровень 1 собран и проходит',
          page.evaluate('document.querySelectorAll("#levels button")[1].classList.contains("passed")'), page.inner_text('#console')[:80])
    b = page.locator('g.comp[data-id="sw"]').first.bounding_box()
    page.mouse.click(b['x'] + b['width'] / 2, b['y'] + b['height'] / 2, button='right')
    items = page.locator('.menu button').all_inner_texts()
    check('ПКМ по выключателю открывает меню', 'Свойства' in items and 'Удалить' in items, str(items))
    page.keyboard.press('Escape')
    wid = page.evaluate('window.__ctx.state.get().wires[0].id')
    page.mouse.click(*page.evaluate(ON_PATH, [f'path.hit[data-id="{wid}"]', 0.5]), button='right')
    items = page.locator('.menu button').all_inner_texts()
    check('ПКМ по проводу: оборвать и удалить', 'Оборвать провод' in items and 'Удалить' in items, str(items))
    n = len(page.evaluate('window.__ctx.state.get().wires'))
    page.click('.menu button:has-text("Удалить")')
    check('удаление провода из меню', len(page.evaluate('window.__ctx.state.get().wires')) == n - 1)
    page.keyboard.press('Control+z')
    check('Ctrl+Z возвращает провод', len(page.evaluate('window.__ctx.state.get().wires')) == n)
    # перенос конца жилы (W02): выбрать жилу, потянуть кольцо на другую клемму, отмена одним шагом
    w0 = page.evaluate('window.__ctx.state.get().wires[0]')
    page.mouse.click(*page.evaluate(ON_PATH, [f'path.hit[data-id="{w0["id"]}"]', 0.5]))
    check('выбранная жила показывает кольца на концах', page.locator('#layer-wire-ui .wend').count() == 2)
    target = page.evaluate("""(w) => { const busy = [w.from, w.to].map((e) => e.c + '.' + e.t);
      const t = [...document.querySelectorAll('#layer-comps .term')].find((e) => !busy.includes(e.dataset.c + '.' + e.dataset.t));
      return [t.dataset.c, t.dataset.t]; }""", w0)
    ring = page.locator('#layer-wire-ui .wend[data-end="to"]').bounding_box()
    rx, ry = ring['x'] + ring['width'] / 2, ring['y'] + ring['height'] / 2
    page.mouse.move(rx, ry)
    page.mouse.down()
    tx, ty = page.evaluate(CENTER, target)
    page.mouse.move(tx, ty, steps=8)
    check('при переносе подсвечена клемма и виден пунктир', page.locator('#layer-wire-ui .term-hot').count() == 1 and page.locator('#layer-wire-ui .preview').count() == 1)
    page.mouse.up()
    now = page.evaluate('(id) => window.__ctx.state.get().wires.find((w) => w.id === id)', w0['id'])
    check('конец жилы перенесён на другую клемму', now['to'] == {'c': target[0], 't': target[1]} and now['from'] == w0['from'], str(now['to']))
    check('жила: изгибы и цвет остались', now['color'] == w0['color'] and now.get('pts') == w0.get('pts'))
    page.keyboard.press('Control+z')
    back = page.evaluate('(id) => window.__ctx.state.get().wires.find((w) => w.id === id)', w0['id'])
    check('Ctrl+Z возвращает конец жилы одним шагом', back['to'] == w0['to'] and back['from'] == w0['from'], str(back['to']))
    page.mouse.click(*page.evaluate(ON_PATH, [f'path.hit[data-id="{w0["id"]}"]', 0.5]))  # после отмены выбор сбрасывается
    ring = page.locator('#layer-wire-ui .wend[data-end="to"]').bounding_box()
    page.mouse.move(ring['x'] + ring['width'] / 2, ring['y'] + ring['height'] / 2)
    page.mouse.down()
    page.mouse.move(*page.evaluate(CENTER, [w0['from']['c'], w0['from']['t']]), steps=6)  # на клемму другого конца нельзя
    page.mouse.up()
    check('на клемму второго конца перенос не идёт', page.evaluate('(id) => window.__ctx.state.get().wires.find((w) => w.id === id)', w0['id'])['to'] == w0['to'])
    # кабель: прокладка кликами и перетаскивание одним шагом отмены
    page.locator('#cables button').nth(2).click()
    f = page.locator('#field').bounding_box()
    for dx, dy in [(200, 600), (400, 600), (400, 700)]:
        page.mouse.click(f['x'] + dx, f['y'] + dy)
    page.keyboard.press('Enter')
    cab = page.evaluate('window.__ctx.state.get().cables')
    check('кабель проложен', len(cab) == 1)
    sx, sy = page.evaluate(ON_PATH, ['.cable path.chit[data-part="body"]', 0.1])
    page.mouse.move(sx, sy)
    page.mouse.down()
    page.mouse.move(sx + 60, sy + 36, steps=6)
    page.mouse.up()
    moved = page.evaluate('window.__ctx.state.get().cables[0].a')
    check('кабель перетаскивается за тело', moved != cab[0]['a'], str(moved))  # масштаб схемы не 1: сдвиг не сверяем
    page.keyboard.press('Control+z')
    check('перетаскивание кабеля отменяется одним шагом', page.evaluate('window.__ctx.state.get().cables[0].a') == cab[0]['a'])


def touch_check(browser, base, errors):
    page = open_page(browser, base, errors, viewport={'width': 400, 'height': 800}, has_touch=True, is_mobile=True)
    size = page.evaluate('(() => { const r = document.querySelector("#field").getBoundingClientRect(); return [r.width, r.height]; })()')
    check('телефон: поле схемы видно', size[0] > 100 and size[1] > 100, str(size))
    page.evaluate('window.__ctx.bus.emit("level:load", { levelId: "lvl1" })')
    page.wait_for_timeout(200)
    cdp = page.context.new_cdp_session(page)
    b = page.locator('g.comp[data-id="sw"]').first.bounding_box()
    pt = {'x': b['x'] + b['width'] / 2, 'y': b['y'] + b['height'] / 2}
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [pt]})
    page.wait_for_timeout(700)
    check('телефон: долгое нажатие открывает меню', page.locator('.menu:not([hidden]) button').count() > 0)
    cdp.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})


def main():
    srv = serve()
    base = f'http://127.0.0.1:{srv.server_address[1]}'
    errors = []
    with sync_playwright() as p:
        browser = p.chromium.launch()
        page = open_page(browser, base, errors, viewport={'width': 1400, 'height': 900})
        check('страница загрузилась', page.locator('#field').count() == 1)
        levels_check(page)
        mouse_check(open_page(browser, base, errors, viewport={'width': 1400, 'height': 900}))
        touch_check(browser, base, errors)
        browser.close()
    srv.shutdown()
    check('консоль браузера без ошибок', not errors, '; '.join(errors[:3]))
    print('\nПровалов: %d' % len(fails))
    sys.exit(1 if fails else 0)


if __name__ == '__main__':
    main()
