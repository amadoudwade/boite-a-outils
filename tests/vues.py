# Les pages du site : débordement, accessibilité (axe), langue, mode, poids. Usage : python3 tests/vues.py http://localhost/ dossier-des-captures
import glob,os,sys
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost/'; S=sys.argv[2] if len(sys.argv)>2 else '/tmp/vues'; os.makedirs(S,exist_ok=True)
AXE=glob.glob(os.environ.get('AXE','/tmp/outil/node_modules/axe-core/axe.min.js'))[0]
P=['','suggestions','en-direct','confidentialite','admin','page-qui-n-existe-pas']; err=[]; mal=0
with sync_playwright() as p:
    b=p.chromium.launch()
    for lg in ('fr','en'):
        for mode in ('light','dark'):
            for w,h in ((320,700),(390,844),(768,1024),(1440,900),(1920,1080)):
                c=b.new_context(viewport={'width':w,'height':h},color_scheme=mode); g=c.new_page()
                g.on('pageerror',lambda e:err.append(str(e)[:200])); g.on('console',lambda m:err.append(m.text[:300]) if m.type=='error' and '404' not in m.text else None)
                for v in P:
                    g.goto(U+(v if lg=='fr' else ('en/'+{'en-direct':'live'}.get(v,v)).rstrip('/'))); g.wait_for_timeout(350)
                    d=g.evaluate("()=>document.documentElement.scrollWidth-innerWidth"); L=g.evaluate("()=>document.documentElement.lang"); m=g.evaluate("()=>document.documentElement.dataset.mode")
                    if d>0 or L!=lg or m!={'light':'clair','dark':'sombre'}[mode]: mal+=1; print('PROBLEME',lg,mode,w,v,'débord',d,L,m)
                    if w in (390,1440):
                        g.wait_for_timeout(3300); g.evaluate(open(AXE).read()); r=g.evaluate("()=>axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")
                        for x in r['violations']: mal+=1; print('AXE',lg,mode,w,v,x['id'],[n['target'][0][:70] for n in x['nodes'][:3]])
                        g.screenshot(path=f"{S}/{lg}-{mode}-{w}-{v[:5] or 'accueil'}.png")
                c.close()
    c=b.new_context(viewport={'width':1280,'height':900}); g=c.new_page(); T=[0]; s=c.new_cdp_session(g); s.send('Network.enable'); s.on('Network.loadingFinished',lambda e:T.__setitem__(0,T[0]+e['encodedDataLength'])); g.goto(U); g.wait_for_timeout(1500); print('accueil',round(T[0]/1000),'Ko')
    # langue retenue, retour au français, outil ouvert depuis chaque page
    g.click('.reglages-page a.rond'); g.wait_for_load_state(); print('anglais',g.url); g.goto(U+'confidentialite'); g.wait_for_timeout(500); print('retenu',g.url); g.click('.reglages-page a.rond'); g.wait_for_timeout(500); print('français',g.url)
    g.keyboard.press('/'); g.wait_for_timeout(200); g.keyboard.type('signer'); g.wait_for_timeout(200); g.keyboard.press('Enter'); g.wait_for_timeout(700); print('ouvert',g.url,g.inner_text('.atelier[open] h2')); g.keyboard.press('Escape'); g.wait_for_timeout(300); print('fermé',g.url,g.locator('.atelier[open]').count())
    g.click('.reglages-page button'); g.wait_for_timeout(600); g.reload(); print('mode gardé',g.evaluate("()=>document.documentElement.dataset.mode"),'| cookies',c.cookies(),'| stockage',g.evaluate("()=>Object.keys(localStorage)"))
    print('problèmes',mal,'erreurs',sorted(set(err))); b.close()
