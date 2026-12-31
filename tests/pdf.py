# Les dix outils PDF, fonction par fonction, sur le site construit et servi par Nginx. Usage : python3 tests/pdf.py http://localhost/ [outil,outil]
# Chaque résultat est rouvert avec un autre logiciel (qpdf, Poppler, LibreOffice, python-docx, openpyxl), pas avec ceux du site.
import io,os,re,subprocess,sys,zipfile
import docx,openpyxl,pdfplumber
from docx.shared import Cm
from PIL import Image,ImageDraw
from pypdf import PdfReader,PdfWriter
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from reportlab.platypus import Table
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost/'; D='/tmp/pdf/'; os.makedirs(D,exist_ok=True); mal=[]; quoi=sys.argv[2].split(',') if len(sys.argv)>2 else None
def ok(n,v,d=''): print('ok ' if v else 'NON',n,d); v or mal.append(n)
# --- les fichiers d'essai
def photo(n,w,h,q=95):
    i=Image.effect_noise((w//8,h//8),60).resize((w,h)).convert('RGB'); d=ImageDraw.Draw(i); d.rectangle((0,0,w//3,h//3),fill='#c0392b'); d.rectangle((w//3,h//3,w,h//2),fill='#2471a3'); i.save(D+n,quality=q)
photo('photo.jpg',3000,2250); photo('haute.jpg',900,1600); photo('petite.jpg',400,300)
def pages(n,k,nom='Page',t=A4):
    c=canvas.Canvas(D+n,pagesize=t)
    for i in range(1,k+1): c.setFont('Helvetica-Bold',30); c.drawString(70,t[1]-120,f'{nom} {i}'); c.setFont('Helvetica',12); c.drawString(70,t[1]-160,f'Ligne normale de la feuille {i}, avec des accents : é è ç œ.'); c.showPage()
    c.save()
pages('cinq.pdf',5); pages('deux.pdf',2,'Annexe'); pages('paysage.pdf',1,'Large',(A4[1],A4[0]))
c=canvas.Canvas(D+'riche.pdf',pagesize=A4); c.setFont('Helvetica-Bold',20); c.drawString(60,770,'Rapport de livraison'); c.setFont('Helvetica',11)
for i,s in enumerate(('Les cartons sont arrivés mardi matin au dépôt de Thiès.','Le chauffeur a signé le bon numéro 482.','Une palette reste à contrôler.')): c.drawString(60,735-i*16,s)
T=Table([['Article','Quantité','Prix'],['Ramettes','36','2 500'],['Stylos','120','150']],colWidths=[180,90,90]); T.setStyle([('GRID',(0,0),(-1,-1),.7,colors.black)]); T.wrapOn(c,400,200); T.drawOn(c,60,600); c.drawImage(D+'petite.jpg',60,420,200,150); c.showPage(); c.setFont('Helvetica',11); c.drawString(60,770,'Seconde page du rapport.'); c.save()
c=canvas.Canvas(D+'photos.pdf',pagesize=A4)
for i in range(4): photo(f'p{i}.jpg',2600,1950,97); c.drawImage(D+f'p{i}.jpg',40,300,515,386); c.setFont('Helvetica',12); c.drawString(60,250,f'Photo {i+1}'); c.showPage()
c.save(); c=canvas.Canvas(D+'scan.pdf',pagesize=A4); c.drawImage(D+'haute.jpg',0,0,*A4); c.save()
w=PdfWriter(clone_from=D+'cinq.pdf'); w.encrypt('secret'); w.write(D+'protege.pdf'); open(D+'faux.pdf','wb').write(b'ceci n est pas un pdf'); open(D+'vieux.doc','wb').write(b'\xd0\xcf\x11\xe0')
c=canvas.Canvas(D+'formulaire.pdf',pagesize=A4); c.setFont('Helvetica',12); c.drawString(60,770,'Nom :'); c.acroForm.textfield(name='nom',value='Reponse Remplie',x=120,y=760,width=200,height=22); c.save()
w=PdfWriter(clone_from=D+'cinq.pdf'); [p.rotate(90) for p in w.pages]; w.write(D+'tournees.pdf')
x=docx.Document(); x.add_heading('Note de service',1); x.add_paragraph('Ce texte passe de Word à PDF. ').add_run('En gras.').bold=True; t=x.add_table(2,2); t.style='Table Grid'; t.cell(0,0).text='Service'; t.cell(0,1).text='Effectif'; t.cell(1,0).text='Logistique'; t.cell(1,1).text='14'; x.add_picture(D+'petite.jpg',width=Cm(6)); x.add_page_break(); x.add_paragraph('Deuxième page du document.'); x.save(D+'note.docx')
b=openpyxl.Workbook(); s=b.active; s.title='Budget'; s.append(['Poste','Montant']); s.append(['Transport',150000]); s['B3']='=SUM(B2:B2)'; b.create_sheet('Suite')['A1']='x'; b.save(D+'budget.xlsx')
# --- lire les résultats
textes=lambda f:[(p.extract_text() or '') for p in PdfReader(f).pages]; ordre=lambda f:[(re.search(r'(Page|Annexe|Large) (\d)',t) or ['-'])[0] for t in textes(f)]
def sain(f): r=subprocess.run(['qpdf','--check',f],capture_output=True,text=True); return r.returncode==0
def rendu(f,p=1,dpi=50): subprocess.run(['pdftoppm','-r',str(dpi),'-f',str(p),'-l',str(p),'-png','-singlefile',f,D+'rendu'],check=True); return Image.open(D+'rendu.png').convert('RGB')
def office(f,vers='pdf'): subprocess.run(['soffice','--headless','--convert-to',vers,'--outdir',D+'lo',f],capture_output=True,timeout=120); return D+'lo/'+os.path.splitext(os.path.basename(f))[0]+'.'+vers
with sync_playwright() as p:
    nav=p.chromium.launch(); err=[]; envois=[]
    ctx=nav.new_context(viewport={'width':1280,'height':900},accept_downloads=True); g=ctx.new_page(); g.on('pageerror',lambda e:err.append(str(e)[:200])); g.on('console',lambda m:err.append(m.text[:200]) if m.type=='error' else None); g.on('request',lambda r:envois.append(r.method+' '+r.url[:80]) if not r.url.startswith('blob:') and (r.method!='GET' and not r.url.endswith(('/api/ouvertures','/api/presence','/api/documents')) or not r.url.startswith((U,'data:'))) else None)
    def ouvre(i): g.goto('about:blank'); g.goto(U+'#'+i); g.wait_for_selector('.atelier[open] .depot'); g.wait_for_timeout(300)
    F=lambda *n:g.locator('.atelier[open] .depot input[type=file]').first.set_input_files([D+x for x in n]); clic=lambda n,e=True:g.locator('.atelier[open]').get_by_role('button',name=n,exact=e).first.click(); champ=lambda n:g.locator('.atelier[open] .champ',has_text=n)
    def prends(n,i=0,t=90000):
        a=g.locator('.atelier[open] .resultat a'); a.nth(i).wait_for(timeout=t)
        with g.expect_download() as d: a.nth(i).click()
        d.value.save_as(D+n); return D+n,d.value.suggested_filename
    erreur=lambda:(g.locator('.atelier[open] .erreur').first.wait_for(timeout=20000),g.locator('.atelier[open] .erreur').first.inner_text())[1]
    def fusion():
        F('cinq.pdf','deux.pdf','paysage.pdf'); g.get_by_label('Monter deux.pdf').click(); g.get_by_label('Retirer paysage.pdf').click(); F('paysage.pdf'); clic('Fusionner 3 fichiers'); f,_=prends('r-fusion.pdf'); ok('fusion : ordre, retrait, ajout',ordre(f)==['Annexe 1','Annexe 2']+[f'Page {i}' for i in range(1,6)]+['Large 1'] and sain(f),ordre(f))
        ouvre('fusion'); F('formulaire.pdf','deux.pdf'); clic('Fusionner 2 fichiers'); f,_=prends('r-fusion-form.pdf'); a=rendu(D+'formulaire.pdf',1,80); z=rendu(f,1,80); k=(125,85,350,115); n=lambda i:sum(1 for q in i.crop(k).convert('L').tobytes() if q<110); ok('fusion : un formulaire rempli garde ses réponses',n(z)>n(a)*.6,(n(a),n(z)))
        ouvre('fusion'); F('cinq.pdf','protege.pdf'); clic('Fusionner 2 fichiers'); ok('fusion : PDF protégé refusé',len(erreur())>20,erreur())
    def images():
        for nom,m in(('Aucune',0),('Fine',24),('Large',54)):
            ouvre('images-pdf'); F('photo.jpg','haute.jpg'); champ('Marge').locator('select').select_option(label=nom); clic('Créer le PDF, 2 pages'); f,_=prends(f'r-images{m}.pdf'); P=pdfplumber.open(f).pages; i=P[0].images[0]; ok(f'images en PDF : marge {nom.lower()}, A4 couché puis debout',len(P)==2 and round(P[0].width)==842 and round(P[1].width)==595 and abs(min(i['x0'],i['top'])-m)<1.5 and sain(f),(round(i['x0']),round(i['top'])))
    def extraire():
        F('cinq.pdf'); g.wait_for_timeout(500); I=champ('Pages à garder').locator('input'); I.fill('5, 1-3'); clic('Extraire'); f,_=prends('r-extrait.pdf'); ok('extraire : « 5, 1-3 » dans cet ordre',ordre(f)==['Page 5','Page 1','Page 2','Page 3'] and sain(f)); I.fill('4-2'); clic('Extraire'); f,_=prends('r-extrait2.pdf'); ok('extraire : à rebours « 4-2 »',ordre(f)==['Page 4','Page 3','Page 2']); I.fill('9'); clic('Extraire'); ok('extraire : page absente expliquée','entre 1 et 5' in erreur(),erreur())
    def numeroter():
        F('cinq.pdf'); champ('Texte du filigrane').locator('input').fill('Confidentiel'); g.get_by_label('Numéroter les pages').check(); clic('Appliquer'); f,_=prends('r-num.pdf'); T=textes(f); ok('numéroter : numéros et mention',all(f'{i+1} / 5' in t and 'Confidentiel' in t for i,t in enumerate(T)) and sain(f)); g.get_by_label('Numéroter les pages').uncheck(); clic('Appliquer'); f,_=prends('r-num2.pdf'); ok('numéroter : mention seule','1 / 5' not in textes(f)[0] and 'Confidentiel' in textes(f)[0])
        for a in(90,180,270):
            w=PdfWriter(clone_from=D+'cinq.pdf'); [q.rotate(a) for q in w.pages]; w.write(D+f'tournees{a}.pdf'); ouvre('numeroter'); F(f'tournees{a}.pdf'); champ('Texte du filigrane').locator('input').fill('Copie'); g.get_by_label('Numéroter les pages').check(); clic('Appliquer'); f,_=prends(f'r-num{a}.pdf'); z=rendu(f,1,72); W,H=z.size; q=z.crop((W//2-25,H-34,W//2+25,H-16)).convert('L'); X=[i%50 for i,v in enumerate(q.tobytes()) if v<150]; ok(f'numéroter : page tournée de {a}, numéro en bas et droit',X and max(X)-min(X)>14,X and max(X)-min(X))
    def mots():
        F('note.docx'); f,n=prends('r-note.pdf'); T=textes(f); ok('Word vers PDF : texte, tableau, pages',n=='note.pdf' and len(T)==2 and 'Note de service' in T[0] and 'Logistique' in T[0] and 'Deuxième page' in T[1] and sain(f)); ok('Word vers PDF : image',len(pdfplumber.open(f).pages[0].images)==1)
        F('riche.pdf'); clic('Convertir en Word'); g.wait_for_timeout(300); g.wait_for_function("()=>document.querySelector('.atelier[open] .resultat a')?.download.endsWith('riche.docx')",timeout=60000); f,n=prends('r-riche.docx'); x=docx.Document(f); t=' '.join(q.text for q in x.paragraphs); ok('PDF vers Word : texte modifiable',all(s in t for s in('Rapport de livraison','dépôt de Thiès','Seconde page'))); ok('PDF vers Word : vrai tableau',len(x.tables)==1 and [c.text.strip() for c in x.tables[0].rows[1].cells]==['Ramettes','36','2 500'],len(x.tables)); ok('PDF vers Word : image',len(x.inline_shapes)==1 or 'media/' in str(zipfile.ZipFile(f).namelist())); ok('PDF vers Word : LibreOffice l\'ouvre',len(PdfReader(office(f)).pages)>=2)
        for n,m in(('vieux.doc','.docx'),('scan.pdf','Image en texte'),('protege.pdf','mot de passe'),('faux.pdf','lu')): ouvre('pdf-word'); F(n); n.endswith('.pdf') and clic('Convertir en Word'); e=erreur(); ok(f'PDF et Word : {n} refusé avec une explication',m in e,e)
    def alleger():
        t0=os.path.getsize(D+'photos.pdf'); R={}
        for but in('0','2','o5','o2','o1'):
            ouvre('compresser-pdf'); F('photos.pdf'); champ('Résultat voulu').locator('select').select_option(but)
            if but=='o1' and g.locator('.atelier[open] .coche input').count(): g.locator('.atelier[open] .coche input').check()
            clic('Alléger ce PDF'); f,_=prends(f'r-leger-{but}.pdf',t=180000); n=os.path.getsize(f); R[but]=n; lim={'o5':5e6,'o2':2e6,'o1':1e6}.get(but,t0); ok(f'alléger : {but}, {t0//1000} Ko vers {n//1000} Ko',n<=lim and n<t0 and len(PdfReader(f).pages)==4 and sain(f),g.locator('.atelier[open] .info b').nth(1).inner_text())
        ok('alléger : petit fichier plus petit que bonne qualité',R['2']<R['0']); ok('alléger : le texte reste sélectionnable','Photo 1' in textes(D+'r-leger-0.pdf')[0]); ouvre('compresser-pdf'); F('cinq.pdf'); clic('Alléger ce PDF'); g.locator('.atelier[open] .avance').wait_for(state='detached'); g.wait_for_timeout(800); t=' | '.join(g.locator('.atelier[open] .atelier-corps .info').all_inner_texts()); ok('alléger : PDF de texte, réponse claire','déjà léger' in t or 'plus léger' in t,t[:160]); ouvre('compresser-pdf'); F('protege.pdf'); clic('Alléger ce PDF'); ok('alléger : protégé expliqué','mot de passe' in erreur())
    def enimages():
        for f0,ext,larg in(('JPG, léger','JPEG',1080),('PNG, très net','PNG',1600),('JPG, léger','JPEG',2480)):
            ouvre('pdf-images'); F('cinq.pdf'); g.wait_for_timeout(600); champ('Format').locator('select').select_option(label=f0); champ('Taille').locator('select').select_option(str(larg)); clic('Créer les images'); f,n=prends('r-img.zip'); z=zipfile.ZipFile(f); I=[Image.open(io.BytesIO(z.read(q))) for q in z.namelist()]; ok(f'PDF en images : {ext} {larg}',len(I)==5 and all(i.format==ext and larg in i.size for i in I),I[0].size)
        ouvre('pdf-images'); F('cinq.pdf'); g.wait_for_timeout(600); champ('Pages, toutes').locator('input').fill('2,4'); clic('Créer les images'); g.locator('.vignettes a').nth(1).wait_for()
        with g.expect_download() as d: g.locator('.vignettes a').nth(1).click()
        ok('PDF en images : page par page',g.locator('.vignettes a').count()==2 and '4' in d.value.suggested_filename,d.value.suggested_filename)
    def modifier():
        F('riche.pdf'); Z=g.locator('.planche-zone.texte'); Z.first.wait_for(timeout=30000); g.wait_for_timeout(600); zone=lambda s:g.locator(f'.planche-zone.texte[aria-label*="{s}"]').first
        zone('Rapport de livraison').click(); g.locator('.retouche-choix textarea').fill('Rapport corrigé à Ñoŋ'); clic('Fini'); zone('Une palette').click(); clic('Supprimer'); zone('Le chauffeur').click(); clic('Supprimer'); clic('Annuler la dernière suppression')
        zone('cartons').click(); q=g.locator('.planche-objet.texte.choisi'); g.wait_for_timeout(500); q.evaluate("e=>e.scrollIntoView({block:'center'})"); g.wait_for_timeout(200); r=q.bounding_box(); g.mouse.move(r['x']+30,r['y']+6); g.mouse.down(); g.mouse.move(r['x']+30,r['y']+200,steps=8); g.wait_for_timeout(100); g.mouse.up(); clic('Fini')
        g.locator('.planche-zone.image').first.click(); clic('Supprimer'); clic('Texte'); g.locator('.retouche-choix textarea').fill('AJOUT DU JOUR'); clic('Fini'); g.locator('.retouche-barre input[type=file]').set_input_files(D+'petite.jpg'); g.wait_for_timeout(500); clic('Fini'); clic('Surligner'); clic('Fini'); g.locator('.atelier[open] .bouton.plein').last.click(); f,n=prends('r-modifie.pdf'); T=textes(f)[0]; P=pdfplumber.open(f).pages[0]
        ok('modifier : texte changé, vraiment remplacé','Rapport corrigé à Ñoŋ' in T and 'Rapport de livraison' not in T,n); ok('modifier : ligne supprimée du fichier','Une palette' not in T); ok('modifier : suppression annulée','Le chauffeur' in T); ok('modifier : texte ajouté','AJOUT DU JOUR' in T); m=[w for w in P.extract_words() if w['text']=='cartons']; ok('modifier : ligne déplacée',m and m[0]['top']>200,m and round(m[0]['top'])); ok('modifier : image retirée, autre ajoutée',len(P.images)==1 and P.images[0]['top']<120,[round(i['top']) for i in P.images]); ok('modifier : la page suivante est intacte','Seconde page' in textes(f)[1] and sain(f))
        ouvre('modifier'); F('protege.pdf'); ok('modifier : protégé expliqué','mot de passe' in erreur())
    def organiser():
        F('cinq.pdf'); g.locator('.pages-pdf li').nth(4).wait_for(); g.wait_for_timeout(700); P=g.locator('.vignette-page'); a=P.nth(0).bounding_box(); z=P.nth(2).bounding_box(); g.mouse.move(a['x']+60,a['y']+60); g.mouse.down(); g.mouse.move(a['x']+90,a['y']+66,steps=3); g.mouse.move(z['x']+z['width']-6,z['y']+60,steps=8); g.wait_for_timeout(100); g.mouse.up(); g.wait_for_timeout(500)
        while g.locator('.choisie').count(): g.locator('.choisie .vignette-page').first.click(); g.wait_for_timeout(80)
        P.nth(3).click(); clic('Tourner'); clic('Dupliquer'); g.wait_for_timeout(300)
        while g.locator('.choisie').count(): g.locator('.choisie .vignette-page').first.click(); g.wait_for_timeout(80)
        P.nth(5).click(); clic('Supprimer'); g.wait_for_timeout(300); g.locator('.vignette-croix').first.click(); g.wait_for_timeout(300); clic('Annuler'); g.wait_for_timeout(300); clic('Page blanche'); g.wait_for_timeout(300); g.locator('.atelier-corps > input[type=file]').set_input_files([D+'deux.pdf',D+'photo.jpg']); g.wait_for_timeout(1500); n=P.count(); clic(f'Enregistrer le PDF, {n} pages'); f,_=prends('r-organise.pdf'); O=ordre(f); R=[q.rotation for q in PdfReader(f).pages]
        ok('organiser : glisser, tourner, dupliquer, supprimer, annuler, blanche, PDF et photo',O[:5]==['Page 2','Page 3','Page 1','Page 4','Page 4'] and 'Page 5' not in O and O.count('-')==2 and O.count('Annexe 1')==1 and R.count(90)==2 and n==9 and sain(f),(O,R))
        clic('Tout sélectionner'); g.wait_for_timeout(200); ok('organiser : tout sélectionner',g.locator('.choisie').count()==n); clic('Tout désélectionner'); P.nth(0).click(); P.nth(2).click(); clic('Garder seulement ces 2 pages'); g.wait_for_function("()=>document.querySelector('.resultat a')?.download.includes('extrait')"); f,_=prends('r-garde.pdf'); ok('organiser : garder la sélection',ordre(f)==['Page 2','Page 1'])
        ouvre('organiser'); F('formulaire.pdf'); g.locator('.pages-pdf li').first.wait_for(); clic('Enregistrer le PDF, 1 page'); f,_=prends('r-form.pdf'); ok('organiser : formulaire rempli gardé','Reponse' in ' '.join(textes(f)))
    def entete():
        att=lambda:(g.wait_for_timeout(900),g.wait_for_selector('.papier-pdf[aria-busy=false]',timeout=60000),g.wait_for_timeout(300))
        def doc(n):
            if g.get_by_role('button',name='Autre document').count(): clic('Autre document')
            g.locator('input[type=file][accept*=docx]').set_input_files(D+n); att()
        clic('Voir un exemple'); att(); f,_=prends('r-vierge.pdf'); T=textes(f)[0]; ok('en-tête : papier vierge','Société Fictive' in T and 'Zone industrielle' in T,len(PdfReader(f).pages))
        doc('cinq.pdf'); g.get_by_label('Numéros de page').check(); att(); f,_=prends('r-entete.pdf'); T=textes(f); ok('en-tête : PDF, toutes les pages, numéros',all('Société Fictive' in t for t in T) and '3 / 5' in T[2] and 'Page 3' in T[2] and sain(f)); champ('Pages').locator('select').first.select_option('premiere'); att(); f,_=prends('r-entete1.pdf'); T=textes(f); ok('en-tête : première page seulement','Société Fictive' in T[0] and 'Société Fictive' not in T[1]); champ('Pages').locator('select').first.select_option('toutes')
        doc('note.docx'); g.wait_for_timeout(1200); att(); f,_=prends('r-note-e.docx',1); x=docx.Document(f); h=' '.join(q.text for s in x.sections for q in list(s.header.paragraphs)+[c.paragraphs[0] for t in s.header.tables for r in t.rows for c in r.cells]); ok('en-tête : Word, vrai en-tête modifiable','Société Fictive' in h and 'Note de service' in x.paragraphs[0].text); T=textes(office(f)); ok('en-tête : LibreOffice le montre sur chaque page',all('Société Fictive' in t for t in T),len(T)); f,_=prends('r-note-e.pdf'); ok('en-tête : le Word aussi en PDF','Société Fictive' in textes(f)[0])
        doc('budget.xlsx'); f,_=prends('r-budget.xlsx'); b=openpyxl.load_workbook(f); s=b['Budget']; ok('en-tête : Excel, en-têtes d\'impression, cellules intactes','Société Fictive' in str(s.oddHeader.left.text)+str(s.oddHeader.center.text)+str(s.oddHeader.right.text) and s['B2'].value==150000 and s['B3'].value=='=SUM(B2:B2)' and b.sheetnames==['Budget','Suite'])
        g.locator('.bande').nth(0).get_by_role('button',name='Image').click(); g.locator('.bande').nth(0).locator('input[type=file]').set_input_files(D+'petite.jpg'); g.locator('.bande').nth(1).get_by_role('button',name='Aucun').click(); doc('cinq.pdf'); f,_=prends('r-image-e.pdf'); ok('en-tête : image en haut, rien en bas',all(len(q.images)==1 for q in pdfplumber.open(f).pages) and 'Zone industrielle' not in textes(f)[0])
    def barres():
        for w,h in((1280,900),(390,844),(320,700)):
            g.set_viewport_size({'width':w,'height':h})
            for o in('modifier','organiser'):
                ouvre(o); F('cinq.pdf'); g.wait_for_timeout(1200); g.evaluate("document.querySelector('.atelier[open]').scrollTop=600"); g.wait_for_timeout(200); d=g.evaluate("()=>{const f=s=>document.querySelector(s).getBoundingClientRect();return [f('.retouche-barre').top-f('.atelier[open] .atelier-tete').bottom,document.querySelector('.atelier[open]').scrollWidth-document.querySelector('.atelier[open]').clientWidth]}"); ok(f'{o} : la barre reste visible sous l\'en-tête, {w} pixels',d[0]>=0 and d[1]<=0,d)
        g.set_viewport_size({'width':1280,'height':900})
    L={'pdf-word':mots,'modifier':modifier,'organiser':organiser,'entete':entete,'compresser-pdf':alleger,'fusion':fusion,'images-pdf':images,'extraire':extraire,'pdf-images':enimages,'numeroter':numeroter,'fusion-barres':barres}
    for i,f in L.items():
        if quoi and i not in quoi: continue
        try: (None if 'barres' in i else ouvre(i) if i!='entete' else (g.goto('about:blank'),g.goto(U+'#entete'),g.wait_for_selector('.papier-pdf canvas'),g.wait_for_timeout(1200))); f()
        except Exception as x: ok(i+' : essai interrompu',False,str(x)[:300].replace('\n',' '))
    ok('aucun document envoyé',not envois,envois[:3]); print('erreurs',sorted(set(err))); nav.close()
print('ÉCHECS',mal)
