# Comparer deux PDF, remplir et créer des formulaires. Les formulaires obtenus sont relus par pypdf et affichés par Poppler.
# Usage : python3 tests/pdf_lot3.py http://localhost/ [comparer,remplir,creer]
import os,re,subprocess,sys
import numpy as np,pypdf
from PIL import Image,ImageDraw
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost/'; D='/tmp/lot3/'; os.makedirs(D,exist_ok=True); mal=[]; quoi=sys.argv[2].split(',') if len(sys.argv)>2 else None
def ok(n,v,d=''): print('ok ' if v else 'NON',n,d); v or mal.append(n)
def image(f,p=1,r=72): subprocess.run(['pdftoppm','-r',str(r),'-f',str(p),'-l',str(p),'-png','-singlefile',f,D+'vue']); return Image.open(D+'vue.png').convert('RGB')
Image.new('RGB',(200,120),(0,150,90)).save(D+'vert.png'); Image.new('RGB',(200,120),(200,60,40)).save(D+'rouge.png')
MOTS='le client reçoit la livraison au dépôt fictif chaque semaine et signe le bon avant de repartir avec son double pour le classer dans son dossier annuel'.split()
def contrat(n,change=False,photo='vert.png'):
    c=canvas.Canvas(D+n,pagesize=A4); y=780; c.setFont('Helvetica-Bold',18); c.drawString(60,y,'Contrat de livraison fictif'); y-=40; t=[]
    for a in range(1,31):
        s=f'Article {a}. '+' '.join(MOTS[(a*3+i)%len(MOTS)] for i in range(34)); s=s.replace('semaine','semaine',1)
        if a==2: s+=' Le délai est de 30 jours.' if not change else ' Le délai est de 45 jours.'
        if a==3 and change: s+=' Cette phrase entière est nouvelle.'
        if a==5 and not change: s+=' Phrase qui va disparaître.'
        if a==9: s+=' Montant : 1 250 000 F CFA.' if not change else ' Montant : 1 350 000 F CFA.'
        t.append(s)
    c.setFont('Helvetica',11)
    for s in t:
        L=['']
        for w in s.split():
            if c.stringWidth(L[-1]+' '+w,'Helvetica',11)>470: L.append(w)
            else: L[-1]=(L[-1]+' '+w).strip()
        for q in L:
            if y<60: c.showPage(); c.setFont('Helvetica',11); y=780
            c.drawString(60,y,q); y-=16
        y-=8
    c.showPage(); c.setFont('Helvetica',11); c.drawString(60,780,'Annexe avec photo'); c.drawImage(D+photo,100,500,200,120); c.showPage(); c.save()
contrat('v1.pdf'); contrat('v2.pdf',True,'rouge.png')
w=pypdf.PdfWriter(); r=pypdf.PdfReader(D+'v1.pdf'); c=canvas.Canvas(D+'plus.pdf',pagesize=A4); c.setFont('Helvetica',12); [c.drawString(60,700-i*20,f'Page glissée au milieu, ligne {i}') for i in range(8)]; c.save(); w.add_page(r.pages[0]); w.add_page(pypdf.PdfReader(D+'plus.pdf').pages[0]); [w.add_page(q) for q in r.pages[1:]]; w.write(D+'page_en_plus.pdf')
for n,an,t in(('titre1.pdf',2025,(1,2,3)),('titre2.pdf',2026,(1,2,7))):
    c=canvas.Canvas(D+n,pagesize=A4)
    for k in range(3): c.setFont('Helvetica',9); c.drawString(60,815,f'Exercice {an}'); c.drawString(300,30,f'Page {k+1}'); c.setFont('Helvetica-Bold',18); c.drawString(60,765,f'Partie {t[k]} du document'); c.setFont('Helvetica',11); [c.drawString(60,700-i*18,' '.join(MOTS[(k*5+i*2+j)%len(MOTS)] for j in range(12))) for i in range(25)]; c.showPage()
    c.save()
image(D+'v1.pdf',1,100).save(D+'scan1.pdf'); i=image(D+'v1.pdf',1,100); ImageDraw.Draw(i).ellipse((500,900,700,1050),fill=(20,20,120)); i.save(D+'scan2.pdf')
# un formulaire existant, puis un document ordinaire à remplir, et le même, tourné
c=canvas.Canvas(D+'form.pdf',pagesize=A4); f=c.acroForm; c.setFont('Helvetica',12)
for k,(n,y) in enumerate((('nom',700),('ville',660))): c.drawString(60,y+6,n.capitalize()); f.textfield(name=n,tooltip=n.capitalize(),x=150,y=y,width=220,height=22,value='Thiès' if n=='ville' else '',fieldFlags='required' if n=='nom' else '')
f.textfield(name='remarque',tooltip='Remarque',x=150,y=560,width=300,height=70,fieldFlags='multiline'); f.checkbox(name='accord',tooltip='Accord',x=150,y=520,size=16); [f.radio(name='transport',tooltip='Transport',value=v,x=150+j*60,y=480,size=16) for j,v in enumerate(('route','mer'))]; f.choice(name='region',tooltip='Région',x=150,y=430,width=150,height=22,options=[('Dakar','DK'),('Thiès','TH'),('Kaolack','KL')],value='DK'); c.save()
c=canvas.Canvas(D+'plat.pdf',pagesize=A4); c.setFont('Helvetica-Bold',16); c.drawString(60,790,'Demande fictive de matériel'); c.setFont('Helvetica',11); c.drawString(60,740,'Nom et prénom :'); c.line(150,738,420,738); c.drawString(60,700,'Service : ..................................................'); c.drawString(60,660,'Motif ______________________________'); c.drawString(60,620,'Adresse :')
for j,s in enumerate(('Ordinateur','Imprimante','Téléphone')): c.rect(60,560-j*26,12,12); c.drawString(80,562-j*26,s)
X=[60,220,320,440]; Y=[470,446,422,398]; [c.line(X[0],y,X[-1],y) for y in Y]; [c.line(x,Y[0],x,Y[-1]) for x in X]; [c.drawString(X[j]+5,454,s) for j,s in enumerate(('Article','Quantité','Observations'))]; c.drawString(65,430,'Clavier'); c.drawString(65,406,'Souris'); c.rect(60,250,380,90); c.drawString(66,326,'Commentaire :'); c.drawString(60,200,'Une phrase ordinaire, qui ne demande rien, reste sans champ.'); c.save(); w=pypdf.PdfWriter(clone_from=D+'plat.pdf'); w.pages[0].rotate(90); w.pages[0].transfer_rotation_to_content(); w.pages[0].rotate(270); w.write(D+'plat_tourne.pdf'); image(D+'plat.pdf',1,150).save(D+'plat_scan.pdf',resolution=150)
import docx
def note(n,change):
    x=docx.Document(); x.sections[0].header.paragraphs[0].text='Société Fictive, contrat '+('B' if change=='entete' else 'A'); x.sections[0].footer.paragraphs[0].text='Document fictif'; x.add_heading('Contrat fictif',1)
    for a in range(1,26):
        t=f'Article {a}. '+' '.join(MOTS[(a*5+i)%len(MOTS)] for i in range(45))+'.'
        if a==1 and change=='long': t+=' '+'Une longue phrase ajoutée au début fait glisser toutes les pages suivantes. '*6
        if a==12: t+=' Pénalité de 5 % par jour.' if change!='long' else ' Pénalité de 8 % par jour.'
        x.add_paragraph(t)
    q=x.add_table(2,2); q.style='Table Grid'; q.cell(0,0).text='Article'; q.cell(0,1).text='Prix'; q.cell(1,0).text='Ramette'; q.cell(1,1).text='2 500' if change!='long' else '2 750'; x.save(D+n)
def suivi(n):
    from docx.oxml import parse_xml
    x=docx.Document(); q=x.add_paragraph('Le délai est de '); W='xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" w:id="{}" w:author="Exemple" w:date="2026-12-30T10:00:00Z"'; q._p.append(parse_xml('<w:del '+W.format(1)+'><w:r><w:delText>trente</w:delText></w:r></w:del>')); q._p.append(parse_xml('<w:ins '+W.format(2)+'><w:r><w:t>quarante</w:t></w:r></w:ins>')); q.add_run(' jours.'); x.save(D+n)
suivi('s1.docx'); x=docx.Document(); x.add_paragraph('Le délai est de quarante jours.'); x.save(D+'s2.docx')
note('w1.docx',None); note('w2.docx','long'); note('w3.docx','entete')
with sync_playwright() as p:
    nav=p.chromium.launch(); err=[]; envois=[]; g=nav.new_context(viewport={'width':1280,'height':1300},accept_downloads=True).new_page()
    g.on('pageerror',lambda e:err.append(str(e)[:200])); g.on('console',lambda m:err.append(m.text[:200]) if m.type=='error' and '502' not in m.text else None); g.on('request',lambda r:envois.append(r.url[:90]) if r.method!='GET' and not r.url.endswith(('/api/ouvertures','/api/presence','/api/documents')) else None)
    A=lambda s:g.locator('.atelier[open] '+s); B=lambda n,e=True:g.locator('.atelier[open]').get_by_role('button',name=n,exact=e)
    def ouvre(i): g.goto('about:blank'); g.goto(U+'#'+i); A('.atelier-corps > *').first.wait_for(); g.wait_for_timeout(300)
    def prends(n):
        a=A('.resultat a').last; a.wait_for(timeout=60000)
        with g.expect_download() as q: a.click()
        q.value.save_as(D+n); return D+n,q.value.suggested_filename
    def comparer():
        def va(a,b): ouvre('comparer'); I=A('.depot input'); I.nth(0).set_input_files(D+a); I.nth(1).set_input_files(D+b); B('Comparer').click(); A('.compare-bilan').wait_for(timeout=90000); return A('.compare-bilan').inner_text(),[x.inner_text().replace('\n',' | ') for x in A('.compare-liste button').all()]
        T,L=va('v1.pdf','v2.pdf'); ok('comparer : cinq écarts, malgré le texte décalé',len(L)==6 or len(L)==5,(T,L)); ok('comparer : 30 devient 45',any('30' in x and '45' in x and len(x)<60 for x in L)); ok('comparer : montant changé',any('1 250 000' in x and '1 350 000' in x for x in L)); ok('comparer : phrase ajoutée, phrase retirée',any(x.startswith('Ajouté') and 'Cette phrase entière est nouvelle.' in x for x in L) and any(x.startswith('Retiré') and 'Phrase qui va disparaître.' in x for x in L)); ok('comparer : la photo a changé',sum(x.startswith('Image') for x in L)==1)
        A('.compare-liste button').nth(0).click(); g.wait_for_timeout(1500); ok('comparer : l\'écart est marqué des deux côtés',A('.compare-page .retire.vu').count()==1 and A('.compare-page .ajoute.vu').count()==1); b=A('.compare-page .retire.vu').first.bounding_box(); q=A('.compare-page').first.bounding_box(); x=[z for z in __import__('pdfplumber').open(D+'v1.pdf').pages[0].extract_words() if z['text']=='30'][0]; e=abs((b['x']-q['x'])/q['width']*595.28-x['x0']); ok('comparer : la marque est au bon endroit',e<4,round(e,1))
        B('Créer le rapport en PDF').click(); f,n=prends('rap.pdf'); r=pypdf.PdfReader(f); a=np.array(image(f,1,72)).astype(int); ok('comparer : rapport côte à côte, en couleur',float(r.pages[0].mediabox.width)>800 and 'v1.pdf' in r.pages[0].extract_text() and ((a[...,0]-a[...,1])>30).sum()>20 and ((a[...,1]-a[...,0])>30).sum()>20,(n,len(r.pages)))
        T,L=va('v1.pdf','v1.pdf'); ok('comparer : deux fois le même, aucune différence','Aucune différence' in T and not L,T); T,L=va('v1.pdf','page_en_plus.pdf'); ok('comparer : une page glissée au milieu, un seul écart',len(L)==1 and L[0].startswith('Ajouté, page 2'),L); g.wait_for_timeout(500); ok('comparer : page absente expliquée',A('.compare-absente').count()==1); T,L=va('titre1.pdf','titre2.pdf'); ok('comparer : année d\'en-tête et grand titre de page changés, vus chacun une fois',len(L)==2 and any('2026' in x for x in L),L); T,L=va('w1.docx','w2.docx'); ok('comparer deux Word : trois écarts, malgré les pages décalées et les en-têtes',len(L)==3 and L[0].startswith('Ajouté') and 'glisser' in L[0] and any('5' in x and '8' in x and len(x)<50 for x in L) and any('2 500' in x and '2 750' in x for x in L),(T,[x[:60] for x in L])); T,L=va('w1.docx','w3.docx'); ok('comparer deux Word : en-tête changé, compté une seule fois',len(L)==1 and 'contrat A' in L[0] and 'contrat B' in L[0],L); T,L=va('w1.docx','w1.docx'); ok('comparer deux Word : le même, aucune différence',not L,T); T,L=va('s1.docx','s2.docx'); ok('comparer : un Word au suivi des modifications est lu comme si tout était accepté',not L,(T,L)); subprocess.run(['soffice','--headless','--convert-to','pdf','--outdir',D,D+'w1.docx'],capture_output=True); T,L=va('w1.docx','w1.pdf'); ok('comparer un Word et son PDF : même texte',not [x for x in L if not x.startswith('Image')],(T,[x[:70] for x in L])); open(D+'v.doc','wb').write(b'x'); ouvre('comparer'); A('.depot input').nth(0).set_input_files(D+'v.doc'); ok('comparer : vieux .doc expliqué','.docx' in A('.erreur').first.inner_text()); T,L=va('scan1.pdf','scan2.pdf'); ok('comparer : deux scans, tampon trouvé et limite dite',len(L)==1 and 'scan' in T,L)
    def remplir():
        ouvre('formulaire'); A('.depot input').first.set_input_files(D+'form.pdf'); A('.champ-pdf').first.wait_for(timeout=20000); ok('remplir : tous les champs sont là',A('.champ-pdf').count()==7,A('.champ-pdf').count()); ok('remplir : réponse déjà écrite reprise',g.get_by_label('Ville').input_value()=='Thiès'); ok('remplir : champ obligatoire signalé','3 champs obligatoires' in A('.atelier-corps').inner_text()); g.get_by_label('Nom',exact=True).fill('Société Fictive, œuvre n° 5'); g.get_by_label('Remarque').fill('Première ligne\nSeconde ligne'); g.get_by_label('Accord').check(); A('input[type=radio]').nth(1).check(); g.get_by_label('Région').select_option(label='Thiès'); B('Enregistrer le formulaire rempli').click(); f,n=prends('rempli.pdf'); r=pypdf.PdfReader(f); V={k:v.get('/V') for k,v in r.get_fields().items()}; ok('remplir : réponses enregistrées',V['nom']=='Société Fictive, œuvre n° 5' and V['ville']=='Thiès' and 'Seconde' in V['remarque'] and V['accord'] not in(None,'/Off') and V['transport']=='/mer' and V['region']=='TH',(n,V)); t=subprocess.run(['pdftotext','-layout',f,'-'],capture_output=True,text=True).stdout; a=np.array(image(f)).astype(int); ok('remplir : visibles dans un autre lecteur','Société Fictive' in t and 'Seconde ligne' in t and 'Thiès' in t); z=lambda x,y:(a[842-y-16:842-y,x:x+16].min(2)<110).sum(); ok('remplir : case et bon choix cochés',z(150,520)>z(150,480)+4 and z(210,480)>z(150,480)+4,(int(z(150,520)),int(z(150,480)),int(z(210,480))))
        ouvre('formulaire'); A('.depot input').first.set_input_files(D+'rempli.pdf'); A('.champ-pdf').first.wait_for(timeout=20000); ok('remplir : rouvert, tout est là',g.get_by_label('Nom',exact=True).input_value().startswith('Société') and g.get_by_label('Accord').is_checked() and A('input[type=radio]').nth(1).is_checked() and g.get_by_label('Région').input_value()=='TH'); g.get_by_label('Nom',exact=True).fill('Ndiaye ŋ Ω'); g.get_by_label('Ville').fill('日本'); B('Enregistrer le formulaire rempli').click(); A('.erreur').first.wait_for(); ok('remplir : signe impossible expliqué','日' in A('.erreur').first.inner_text()); g.get_by_label('Ville').fill('Mbour'); g.get_by_label('Figer les réponses').check(); B('Enregistrer le formulaire rempli').click(); f,_=prends('fige.pdf'); r=pypdf.PdfReader(f); ok('remplir : figé, sans champ, texte et signes rares gardés',not r.get_fields() and 'Ndiaye ŋ Ω' in subprocess.run(['pdftotext',f,'-'],capture_output=True,text=True).stdout and 'Seconde ligne' in r.pages[0].extract_text(),r.pages[0].extract_text()[:80].replace('\n',' | '))
    def creer():
        ouvre('formulaire'); A('.depot input').first.set_input_files(D+'plat.pdf'); A('.champ-neuf').first.wait_for(timeout=40000); N=[x.get_attribute('aria-label') for x in A('.champ-neuf').all()]; ok('créer : champs repérés',len(N)==12,N); ok('créer : noms pris dans le document',all(any(k in n for n in N) for k in('Nom et prénom','Service','Motif','Adresse','Clavier, Quantité','Souris, Observations','Commentaire')) and [n for n in N if n.startswith('Case')]==['Case à cocher, Ordinateur','Case à cocher, Imprimante','Case à cocher, Téléphone']); ok('créer : la phrase ordinaire reste sans champ',not any('phrase' in n for n in N))
        A('.champ-neuf').filter(has_text='Motif').first.click(); g.wait_for_timeout(150); A('.retouche-choix select').first.select_option('liste'); A('.retouche-choix textarea').fill('Panne\nNouveau poste'); g.get_by_label('Obligatoire').check(); B('Fini').click(); B('Choix unique').click(); g.wait_for_timeout(100); B('Choix unique').click(); g.wait_for_timeout(100); ok('créer : deux boutons, une seule question',A('.champ-neuf.choix').count()==2 and len({x.get_attribute('title') for x in A('.champ-neuf.choix').all()})==1); a=A('.champ-neuf.choix').nth(0).bounding_box(); c=A('.champ-neuf.choix').nth(0); c.scroll_into_view_if_needed(); a=c.bounding_box(); g.mouse.move(a['x']+a['width']/2,a['y']+a['height']/2); g.mouse.down(); g.mouse.move(a['x']+300,a['y']+200,steps=6); g.mouse.up(); b=A('.champ-neuf.choix').nth(0).bounding_box(); ok('créer : champ déplacé à la souris',b['x']-a['x']>250 and b['y']-a['y']>150); B('Créer le formulaire',False).click(); f,n=prends('cree.pdf'); r=pypdf.PdfReader(f); K=r.get_fields(); ok('créer : vrais champs, relus par un autre logiciel',len(K)==13 and K['Motif']['/FT']=='/Ch' and K['Commentaire'].get('/Ff',0)&4096 and K['Motif']['/Ff']&2,(n,list(K))); R={(a.get_object().get('/T') or a.get_object()['/Parent'].get_object()['/T']):a.get_object()['/Rect'] for a in r.pages[0]['/Annots']}; q=[float(x) for x in R['Nom et prénom']]; S=[float(x) for x in R['Service']]; ok('créer : les pointillés, sans mordre sur le mot',S[0]>104,round(S[0])); ok('créer : posé sur la ligne',abs(q[0]-150)<5 and abs(q[2]-420)<5 and 736<q[1]<744 and q[3]<758,[round(x) for x in q])
        B('Le remplir maintenant').click(); A('.champ-pdf').first.wait_for(timeout=20000); g.get_by_label('Nom et prénom').fill('Awa Exemple'); g.get_by_label('Ordinateur').check(); g.get_by_label('Motif').select_option('Panne'); B('Enregistrer le formulaire rempli').click(); f,_=prends('cree-rempli.pdf'); t=subprocess.run(['pdftotext','-layout',f,'-'],capture_output=True,text=True).stdout; ok('créer : puis rempli dans la foulée','Awa Exemple' in t and 'Panne' in t)
        for n in('plat_tourne.pdf','plat_scan.pdf'):
            ouvre('formulaire'); A('.depot input').first.set_input_files(D+n); A('.champ-neuf').first.wait_for(timeout=40000); k=A('.champ-neuf').count(); B('Créer le formulaire',False).click(); f,_=prends('c-'+n); K=pypdf.PdfReader(f).get_fields(); ok(f'créer : {n}',(k==12 if 'tourne' in n else k>=8) and len(K)==k,k)
        ouvre('formulaire'); A('.depot input').first.set_input_files(D+'c-plat_tourne.pdf'); A('.champ-pdf').first.wait_for(timeout=20000); g.get_by_label('Nom et prénom').fill('TEXTE DROIT'); B('Enregistrer le formulaire rempli').click(); f,_=prends('ct.pdf'); im=image(f,1,100); im.save(D+'ct.png'); t=subprocess.run(['pdftotext','-bbox',f,'-'],capture_output=True,text=True).stdout; ok('créer : page tournée, réponse droite et sur sa ligne',im.height>im.width and 'DROIT' in t and np.array(im.crop((210,130,330,158))).min()<120)
    for i,f in {'comparer':comparer,'remplir':remplir,'creer':creer}.items():
        if quoi and i not in quoi: continue
        try: f()
        except Exception as x: ok(i+' : essai interrompu',False,str(x)[:500].replace('\n',' ')); g.screenshot(path=D+i+'-arret.png')
    ok('aucun document envoyé',not envois,envois[:3]); print('erreurs',sorted(set(err))); nav.close()
print('ÉCHECS',mal)
