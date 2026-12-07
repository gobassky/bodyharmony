"""Browser checks (Playwright). Usage: python tests/e2e.py http://127.0.0.1:8772  -> exit 1 on failure."""
import sys, json
from playwright.sync_api import sync_playwright
BASE = sys.argv[1] if len(sys.argv) > 1 else 'http://127.0.0.1:8772'
fails = []
def check(name, cond, extra=''):
    print(('PASS ' if cond else 'FAIL ') + name + (' ' + str(extra) if extra and not cond else ''))
    if not cond: fails.append(name)
def txt(pg, sel): return pg.inner_text(sel)
def noscroll(pg, tag):
    m = pg.evaluate('({sw:document.documentElement.scrollWidth,cw:document.documentElement.clientWidth,bw:document.body.scrollWidth})')
    check(f'no horizontal scroll [{tag}]', m['sw'] <= m['cw'] and m['bw'] <= m['cw'], m)
def fill_sample(pg, imperial=False):
    pg.click('#MenuButton'); pg.click('#loadSample'); pg.wait_for_timeout(100)

with sync_playwright() as p:
    br = p.chromium.launch()
    for (w, h) in [(375, 667), (390, 844), (430, 932), (768, 1024)]:
        ctx = br.new_context(viewport={'width': w, 'height': h}, device_scale_factor=2, has_touch=True, is_mobile=(w < 700))
        pg = ctx.new_page(); errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.goto(BASE + '/index.html', wait_until='networkidle')
        tag = f'{w}x{h}'
        check(f'home empty prompt [{tag}]', 'Add your measurements' in txt(pg, '#homeChip'))
        noscroll(pg, tag + ' home')
        for v in ['summary', 'silhouette', 'sizing']:
            pg.goto(BASE + f'/index.html#{v}'); pg.wait_for_timeout(60)
            check(f'{v} empty state [{tag}]', pg.is_visible(f'#view-{v} .empty'))
        # sample
        pg.goto(BASE + '/index.html#home'); fill_sample(pg)
        pg.goto(BASE + '/index.html#summary'); pg.wait_for_timeout(60)
        s = txt(pg, '#view-summary')
        for needle in ['Pear', '21.1', '1239', '41.0', '0.72', '0.43', '1.32', '0.76', '83', 'WHO Normal', 'Asian Healthy']:
            check(f'summary has {needle} [{tag}]', needle in s)
        noscroll(pg, tag + ' summary')
        pg.goto(BASE + '/index.html#sizing'); pg.wait_for_timeout(60)
        z = txt(pg, '#view-sizing')
        for needle in ['11R / M', '160/84A', '32C', '70C', '23.5', '235', '6.5']:
            check(f'sizing has {needle} [{tag}]', needle in z)
        noscroll(pg, tag + ' sizing')
        pg.goto(BASE + '/index.html#silhouette'); pg.wait_for_timeout(60)
        check(f'two silhouettes [{tag}]', pg.locator('#view-silhouette svg path').count() == 2)
        bb = pg.locator('#view-silhouette .fig svg').first.bounding_box()
        check(f'silhouette big enough [{tag}]', bb['height'] > 250 and bb['width'] > 100, bb)
        noscroll(pg, tag + ' silhouette')
        pg.goto(BASE + '/index.html#profile'); pg.wait_for_timeout(60); noscroll(pg, tag + ' profile')
        # header sticky and below the (simulated) inset
        check(f'header sticky [{tag}]', pg.evaluate("getComputedStyle(document.getElementById('actionbar')).position") == 'sticky')
        check(f'no js errors [{tag}]', not errs, errs)
        ctx.close()

    # detailed behaviour at 390x844
    ctx = br.new_context(viewport={'width': 390, 'height': 844}, device_scale_factor=2, has_touch=True, is_mobile=True)
    pg = ctx.new_page(); pg.goto(BASE + '/index.html#profile', wait_until='networkidle')
    # validation
    pg.fill('#in-height', 'abc'); check('non-numeric rejected', pg.is_visible('#e-height') and 'number' in txt(pg, '#e-height'))
    pg.fill('#in-height', '300'); check('out-of-range rejected', 'should be' in txt(pg, '#e-height'))
    pg.fill('#in-height', '160'); check('valid clears error', not pg.is_visible('#e-height'))
    pg.fill('#in-height', '160'); pg.fill('#in-age', '28'); pg.fill('#in-weight', '54'); pg.fill('#in-bust', '86')
    pg.fill('#in-waist', '68'); pg.fill('#in-hip', '94'); pg.fill('#in-underbust', '90')
    check('bust<=underbust cross error', pg.is_visible('#e-bust'))
    pg.fill('#in-underbust', '70'); pg.fill('#in-foot', '23,5')
    pg.wait_for_timeout(50); check('cross error cleared', not pg.is_visible('#e-bust'))
    st = pg.evaluate("JSON.parse(localStorage.getItem('bodyharmony.v1'))")
    check('canonical metric stored', st['profile']['height'] == 160 and st['profile']['foot'] == 23.5 and st['units'] == 'metric', st)
    pg.click('#saveBtn'); pg.wait_for_timeout(100)
    check('save returns home', pg.evaluate('location.hash') == '#home')
    # persistence
    pg.reload(wait_until='networkidle'); pg.goto(BASE + '/index.html#summary'); pg.wait_for_timeout(80)
    check('persists after reload', '21.1' in txt(pg, '#view-summary'))
    # tanner shows add-measurements when missing
    check('tanner asks to add measurements', 'Add shoulder and bi-iliac' in txt(pg, '#view-summary'))
    # imperial toggle
    pg.click('#MenuButton'); pg.click('#unitImperial'); pg.wait_for_timeout(80); pg.click('#menuScrim', position={'x': 10, 'y': 700}) if pg.is_visible('#menuScrim') else None
    pg.goto(BASE + '/index.html#profile'); pg.wait_for_timeout(80)
    vals = {k: pg.input_value('#in-' + k) for k in ['height', 'weight', 'bust', 'foot', 'age']}
    check('imperial display', vals == {'height': '63', 'weight': '119', 'bust': '33.9', 'foot': '9.25', 'age': '28'}, vals)
    check('feet-inches hint', "5\u20323\u2033" in txt(pg, '#h-height'))
    check('imperial unit labels', txt(pg, '#u-height') == 'in' and txt(pg, '#u-weight') == 'lb')
    st = pg.evaluate("JSON.parse(localStorage.getItem('bodyharmony.v1'))")
    check('toggle does not rewrite metric values', st['profile']['height'] == 160 and st['profile']['bust'] == 86 and st['units'] == 'imperial', st)
    pg.fill('#in-height', '64'); st = pg.evaluate("JSON.parse(localStorage.getItem('bodyharmony.v1'))")
    check('imperial entry stored as metric', abs(st['profile']['height'] - 162.56) < 1e-6, st['profile']['height'])
    pg.fill('#in-height', '30'); check('imperial range error uses inches', 'in' in txt(pg, '#e-height'))
    pg.fill('#in-height', '63')
    pg.goto(BASE + '/index.html#sizing'); pg.wait_for_timeout(80)
    z = txt(pg, '#view-sizing'); check('sizing in imperial still 32C / 235', '32C' in z and '235' in z and '9.25 in' in z, z[:300])
    pg.goto(BASE + '/index.html#summary'); pg.wait_for_timeout(80)
    check('lean mass in lb', '90.4' in txt(pg, '#view-summary') or 'lb' in txt(pg, '#view-summary'))
    # clear data
    pg.once('dialog', lambda d: d.accept())
    pg.click('#MenuButton'); pg.click('#clearData'); pg.wait_for_timeout(100)
    st = pg.evaluate("JSON.parse(localStorage.getItem('bodyharmony.v1'))")
    check('clear data empties profile', st['profile'] == {}, st)
    ctx.close()

    # service worker + manifest (https-like localhost)
    ctx = br.new_context(viewport={'width': 390, 'height': 844})
    pg = ctx.new_page(); pg.goto(BASE + '/index.html', wait_until='networkidle'); pg.wait_for_timeout(1200)
    keys = pg.evaluate("caches.keys()")
    check('service worker cache bodyharmony-v2', 'bodyharmony-v2' in keys, keys)
    n = pg.evaluate("caches.open('bodyharmony-v2').then(c=>c.keys()).then(k=>k.length)")
    check('cache populated', n >= 12, n)
    mf = pg.evaluate("fetch('manifest.json').then(r=>r.json())")
    check('manifest ok', mf['display'] == 'standalone' and len(mf['icons']) == 3)
    check('status bar meta', pg.evaluate("document.querySelector('meta[name=apple-mobile-web-app-status-bar-style]').content") == 'black-translucent')
    check('viewport-fit=cover', 'viewport-fit=cover' in pg.evaluate("document.querySelector('meta[name=viewport]').content"))
    check('footer text', 'Body Harmony (c) 2025 Lynn Inc' in txt(pg, '#copyright') and 'personal reference and visualization tool' in txt(pg, '#disclaimerText'))
    ctx.close(); br.close()
print('\nFAILED: %d' % len(fails) if fails else '\nALL E2E CHECKS PASSED')
sys.exit(1 if fails else 0)
