import sys,subprocess
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3220/'; R=sys.argv[2] if len(sys.argv)>2 else '#entete'; T='/tmp/ent/'
with sync_playwright() as p:
    b=p.chromium.launch(); err=[]; ext=set()
    def page(w=1280,h=900):
        g=b.new_page(viewport={'width':w,'height':h},accept_downloads=True); g.on('pageerror',lambda e:err.append(str(e)[:300])); g.on('console',lambda m:err.append(m.text[:300]) if m.type=='error' else None); g.on('request',lambda r: None if r.url.startswith((U,'data:','blob:')) else ext.add(r.url[:90])); g.goto(U+R); g.wait_for_selector('.papier-pdf canvas',timeout=20000); g.wait_for_timeout(1500); return g
    att=lambda g:(g.wait_for_timeout(700),g.wait_for_selector('.papier-pdf[aria-busy=false]',timeout=60000),g.wait_for_timeout(300))
    def prends(g,i,nom):
        with g.expect_download() as d: g.locator('.collant .resultat a').nth(i).click()
        d.value.save_as(T+nom); return d.value.suggested_filename
    doc=lambda g,n:(g.locator('input[type=file][accept*=docx]').set_input_files(T+n),att(g))
    g=page(); g.screenshot(path=T+'v0.png'); g.click('text=Voir un exemple'); g.locator('.photo-cv input[type=file]').set_input_files(T+'logo.png'); att(g); g.screenshot(path=T+'v1.png'); print('vierge',prends(g,0,'r-vierge.pdf'))
    doc(g,'plein.pdf'); g.get_by_label('Numéros de page').check(); att(g); g.screenshot(path=T+'v2.png'); print('plein',prends(g,0,'r-plein.pdf'))
    for a in (90,180,270): g.click('text=Autre document'); doc(g,f'tourne{a}.pdf'); prends(g,0,f'r-tourne{a}.pdf')
    g.click('text=Autre document'); doc(g,'court.pdf'); prends(g,0,'r-court.pdf')
    g.click('text=Autre document'); doc(g,'note.docx'); g.wait_for_timeout(1500); att(g); g.screenshot(path=T+'v3.png'); print('word',prends(g,0,'r-note.pdf'),prends(g,1,'r-note.docx'))
    g.locator('.bande').nth(0).get_by_role('button',name='Image').click(); g.locator('.bande').nth(0).locator('input[type=file]').set_input_files(T+'bandeau.jpg'); att(g); prends(g,1,'r-image.docx'); g.screenshot(path=T+'v4.png')
    g.click('text=Autre document'); doc(g,'plein.pdf'); g.locator('.bande').nth(1).get_by_role('button',name='Aucun').click(); g.locator('.champ',has_text='Pages').locator('select').first.select_option('premiere'); att(g); prends(g,0,'r-image.pdf')
    g.close(); g=page(390,844); g.click('text=Voir un exemple'); att(g); print('tél débord',g.evaluate("()=>{const d=document.querySelector('.atelier[open]')??document.documentElement;return d.scrollWidth-d.clientWidth}")); g.screenshot(path=T+'v5.png')
    print('erreurs',err,'extérieur',ext); b.close()
