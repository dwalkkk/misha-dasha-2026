"""Local-only Minecraft typography, /admin, and Pages browser regression; no owner data is changed."""
from pathlib import Path
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
import contextlib, functools, os, re, threading
from playwright.sync_api import sync_playwright
ROOT = Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self, *_):
        pass
    def handle(self):
        with contextlib.suppress(ConnectionResetError, ConnectionAbortedError, BrokenPipeError):
            super().handle()
def main():
    assert sorted(p.name for p in (ROOT / 'fonts').iterdir() if p.suffix.lower() in {'.woff', '.woff2', '.otf', '.ttf'}) == ['minecraft.ttf']
    handler = functools.partial(Quiet, directory=str(ROOT))
    server = ThreadingHTTPServer(('127.0.0.1', 0), handler)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    url = f'http://127.0.0.1:{server.server_port}'
    evidence = os.environ.get('FONT_QA_EVIDENCE')
    if evidence: Path(evidence).mkdir(parents=True, exist_ok=True)
    with sync_playwright() as pw:
        for engine in ('chromium', 'webkit'):
            browser = getattr(pw, engine).launch()
            for w,h in [(844,390), (390,844), (1280,800)]:
                mobile = w < 1000
                opts = dict(pw.devices['iPhone 13']) if mobile else {}
                opts.pop('default_browser_type', None)
                opts.update(viewport={'width': w, 'height': h}, device_scale_factor=3 if mobile else 1)
                ctx = browser.new_context(**opts)
                if mobile:
                    ctx.add_init_script('Object.defineProperty(navigator,"standalone",{configurable:true,get:()=>true});')
                for target,selector in [('/', '#title-left'), ('/admin/', 'h1')]:
                    pg=ctx.new_page(); bad=[]; errors=[]; remotes=[]; fonts=[]
                    pg.on('pageerror', lambda e: errors.append(str(e)))
                    def response(r):
                        if r.status>=400: bad.append((r.status,r.url.split('?')[0]))
                    def req(r):
                        if re.search(r'telegram\.org|tgcloud\.ai',r.url): remotes.append(r.url)
                        if r.resource_type == 'font': fonts.append(r.url)
                    pg.on('response',response); pg.on('request',req)
                    pg.goto(url+target,wait_until='load')
                    pg.wait_for_function('document.fonts && !!document.querySelector("h1")')
                    pg.evaluate('document.fonts.ready')
                    assert pg.locator(selector).evaluate('e=>getComputedStyle(e).fontFamily').split(',')[0].strip(' "') == 'MinecraftPixel'
                    assert pg.evaluate('() => [...document.fonts].filter(f=>f.status==="loaded").map(f=>f.family.replace(/"/g,""))') == ['MinecraftPixel'],(engine,w,target)
                    assert set(fonts)=={url+'/fonts/minecraft.ttf'},(engine,w,target,fonts)
                    if engine=='chromium':
                        cdp=ctx.new_cdp_session(pg);cdp.send('DOM.enable');cdp.send('CSS.enable')
                        node=cdp.send('DOM.querySelector',{'nodeId':cdp.send('DOM.getDocument')['root']['nodeId'],'selector':selector})['nodeId']
                        glyphs=cdp.send('CSS.getPlatformFontsForNode',{'nodeId':node})['fonts']
                        if glyphs:
                            assert all(g['isCustomFont'] and g['familyName']=='Minecraft Rus' for g in glyphs),glyphs
                        elif target=='/admin/': raise AssertionError('No rendered Cyrillic glyphs on admin heading')
                    if target=='/admin/':
                        geom=pg.evaluate('''() => ({doc:document.documentElement.scrollWidth,win:innerWidth,field:parseFloat(getComputedStyle(document.getElementById("search")).fontSize)})''')
                        assert geom['doc']<=geom['win']+1,geom
                        assert geom['field']>=16,geom
                    assert not (bad or errors or remotes),(engine,w,target,bad,errors,remotes)
                    if evidence and w==844:
                        pg.screenshot(path=str(Path(evidence)/('font-'+engine+('-admin' if target!="/" else '-title')+'.png')),scale='css')
                    print(f'{engine} {w}x{h} {target} OK', flush=True);pg.close()
                ctx.close()
            ctx=browser.new_context(**{k:v for k,v in pw.devices['iPhone 13'].items() if k!='default_browser_type'})
            page=ctx.new_page();page.goto(url+'/?ios=inapp');page.locator('#ios-install-gate').wait_for(state='visible')
            assert page.locator('#ios-step-1').inner_text().find('Safari')>=0
            print(f'{engine} iOS installation instructions OK',flush=True)
            ctx.close();browser.close()
    server.shutdown();server.server_close()
if __name__ == '__main__':
    main()
