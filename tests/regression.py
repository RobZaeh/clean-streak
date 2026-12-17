"""Run from the repository root with Python and Playwright Chromium."""
import json
import shutil
import tempfile
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from threading import Thread
from playwright.sync_api import sync_playwright, expect


class Handler(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


with tempfile.TemporaryDirectory() as root, sync_playwright() as pw:
    for source in Path.cwd().iterdir():
        if source.is_file() and not source.name.startswith('.'):
            shutil.copy(source, root)
    server = ThreadingHTTPServer(('127.0.0.1', 0),
        lambda *args: Handler(*args, directory=root))
    Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}/'
    browser = pw.chromium.launch(executable_path=shutil.which("chromium"))
    ctx = browser.new_context(timezone_id="Europe/Berlin")
    errors = []
    ctx.on("weberror", lambda error: errors.append(str(error.error)))
    p = ctx.new_page()
    p.set_default_timeout(5000)
    ev = p.evaluate
    p.clock.install(time="2026-03-10T22:59:40Z")
    p.goto(url + 'manifest.webmanifest')
    ev("Promise.all(['clean-streak-v5','other'].map(k=>caches.open(k)))")
    p.goto(url)
    p.wait_for_function('!!navigator.serviceWorker.controller')
    assert 'other' in ev('caches.keys()') and 'clean-streak-v5' not in ev('caches.keys()')

    # Negative inputs must not pass the wizard.
    ev('''()=>{ui.wiz.what="Test";ui.wiz.step=STEPS.indexOf("cost");render()}''')
    for field in ['#wCost', '#wMin']:
        p.fill(field, '-1')
        p.click('[data-act=wnext]')
        expect(p.locator(field)).to_be_visible()
        p.fill(field, '1')
    p.click('[data-act=wnext]')
    p.click('[data-act=wnext]')
    expect(p.locator('.hero-name')).to_have_text("Test")
    ev('''()=>{cur().cost=-1;cur().minutes=-1;cur().start-=5000000;
        localStorage.setItem(KEY,JSON.stringify(state))}''')
    p.reload()
    p.wait_for_function('!!cur() && !saving && cur().cost===0 && cur().minutes===0')
    assert ev('JSON.parse(localStorage.getItem(KEY)).habits[0].cost===0')
    p.add_init_script('''window.writes=0;
        const write=Storage.prototype.setItem;
        Storage.prototype.setItem=function(...args){window.writes++;return write.apply(this,args)}''')
    p.reload()
    expect(p.locator('.hero-name')).to_be_visible()
    assert ev('window.writes') == 0
    p.click('[data-act=checkin]')
    expect(p.locator('.done')).to_be_visible()
    p.clock.fast_forward(25000)
    expect(p.locator('[data-act=checkin]')).to_be_visible()

    ev("void (window.writeBeforeError=Storage.prototype.setItem)")
    ev("void (Storage.prototype.setItem=()=>{throw Error()})")
    p.click('[data-act=checkin]')
    expect(p.locator('#storageWarning')).to_be_visible()
    assert ev('cur().checkins.length') == 1
    ev("void (Storage.prototype.setItem=window.writeBeforeError)")

    # An edit opened before another tab saves must not overwrite the check-in.
    q = ctx.new_page()
    q.goto(url)
    q.click('[data-act=edit]')
    q.fill('#eName', 'Neu')
    p.click('[data-act=checkin]')
    expect(p.locator('.done')).to_be_visible()
    expect(q.locator('#storageWarning')).to_be_visible()
    q.click('#editForm [type=submit]')
    expect(q.locator('#editForm')).to_have_count(0)
    assert q.evaluate('cur().checkins.length') == 2
    q.click('[data-act=edit]')
    q.fill('#eName', 'Neu')
    q.click('#editForm [type=submit]')
    expect(p.locator('.hero-name')).to_have_text('Neu')
    assert ev('cur().checkins.length') == 2
    q.close()

    # Invalid, cancelled and failed imports leave the previous data intact.
    original = ev('localStorage.getItem(KEY)')
    def restore(data, accept=True):
        p.once('dialog', lambda d: d.accept() if accept else d.dismiss())
        ev('data=>{backupText.value=btoa(JSON.stringify(data));importBtn.click()}', data)
        p.wait_for_function('!saving')

    ev('''()=>{backupText.value=btoa(JSON.stringify({habits:[{id:"x",name:"Test",start:0,resets:[null]}]}));importBtn.click()}''')
    expect(p.locator('#toast')).to_contain_text("ungültig")
    restore({'habits': []}, False)
    assert ev('localStorage.getItem(KEY)') == original
    ev('void (Storage.prototype.setItem=()=>{throw Error()})')
    restore({'habits': []})
    assert ev('localStorage.getItem(KEY)') == original
    expect(p.locator('#storageWarning')).to_be_visible()
    ev('Storage.prototype.removeItem.call(localStorage,KEY)')
    p.reload()
    ev('localStorage.setItem(KEY,"broken")')
    p.reload()
    assert ev('!storageWarning.hidden && localStorage.getItem(KEY)==="broken"')
    expect(p.locator('#importBtn')).to_be_visible()
    restore(json.loads(original), False)
    assert ev('localStorage.getItem(KEY)') == "broken"
    restore(json.loads(original))
    expect(p.locator('.hero-name')).to_have_text("Neu")

    # Install a new worker and verify its assets without network access.
    worker = Path(root, 'sw.js')
    worker.write_text(worker.read_text().replace('const CACHE = "', 'const CACHE = "next-'))
    with Path(root, 'index.html').open('a') as html:
        html.write('<div id="updated">Updated</div>')
    ev('navigator.serviceWorker.ready.then(r=>r.update()).then(()=>true)')
    expect(p.locator('#updateBtn')).to_be_visible(timeout=12000)
    ctx.set_offline(True)
    p.click('#updateBtn')
    expect(p.locator('#updated')).to_be_visible()
    expect(p.locator('.hero-name')).to_have_text("Neu")
    assert ev('cur().checkins.length') == 2
    assert not errors, errors
    browser.close()
    server.shutdown()
    print("PASS")
