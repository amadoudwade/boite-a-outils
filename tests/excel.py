import sys
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost:3220/'; T='/tmp/xl/'
with sync_playwright() as p:
    b=p.chromium.launch(); err=[]; g=b.new_page(viewport={'width':1280,'height':900},accept_downloads=True); g.on('pageerror',lambda e:err.append(str(e)[:300])); g.on('console',lambda m:err.append(m.text[:300]) if m.type=='error' else None)
    g.goto(U+'#entete'); g.wait_for_selector('.papier-pdf canvas',timeout=20000); g.wait_for_timeout(1200)
    att=lambda:(g.wait_for_timeout(900),g.wait_for_selector('.papier-pdf[aria-busy=false]',timeout=60000),g.wait_for_timeout(300))
    def prends(n):
        with g.expect_download() as d: g.locator('.collant .resultat a').first.click()
        d.value.save_as(T+n); return d.value.suggested_filename
    def doc(n):
        if g.locator('text=Autre document').count(): g.click('text=Autre document')
        g.locator('input[type=file][accept*=xlsx]').set_input_files(T+n); att()
    pages=g.locator('.champ',has_text='Pages').locator('select').first
    g.click('text=Voir un exemple'); g.locator('.photo-cv input[type=file]').set_input_files('/tmp/ent/logo.png'); att(); doc('budget.xlsx'); g.get_by_label('Numéros de page').check(); att(); g.screenshot(path=T+'v1.png'); print(prends('r-budget.xlsx'),g.locator('.collant .resultat').all_inner_texts())
    doc('py.xlsx'); prends('r-py.xlsx'); pages.select_option('premiere'); doc('ancien.xlsx'); prends('r-ancien-premiere.xlsx'); pages.select_option('toutes')
    g.locator('.bande').nth(1).get_by_role('button',name='Aucun').click(); att(); g.screenshot(path=T+'v2.png'); prends('r-ancien-haut.xlsx')
    g.locator('.bande').nth(0).get_by_role('button',name='Image').click(); g.locator('.bande').nth(0).locator('input[type=file]').set_input_files('/tmp/ent/bandeau.jpg'); att(); doc('budget.xlsx'); prends('r-image.xlsx'); g.screenshot(path=T+'v3.png')
    g.locator('.bande').nth(1).get_by_role('button',name='Informations').click(); g.get_by_label('Adresse').fill('Une adresse très longue '*5); g.get_by_label('Site web').fill('www.un-site-vraiment-long.exemple.sn/'+'page/'*14); g.get_by_label('E-mail').fill('adresse-interminable@'+'exemple'*8+'.sn'); att(); print('long :',g.locator('.collant .erreur').all_inner_texts(),g.locator('.collant .resultat').count())
    print('erreurs',err); b.close()
