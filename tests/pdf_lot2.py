# Conversions Excel et PowerPoint, dans les deux sens, et numérisation. Les résultats sont relus par openpyxl, python-pptx et pdfplumber.
# Usage : python3 tests/pdf_lot2.py http://localhost/ [excelpdf,pptpdf,pdfexcel,pdfppt,refus,scan]. Les documents fictifs viennent de pdf_lot2_modeles.py.
import datetime,os,re,subprocess,sys
import numpy as np,openpyxl,pdfplumber
from PIL import Image
from pptx import Presentation
from skimage import data
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost/'; D='/tmp/lot2/'; os.makedirs(D,exist_ok=True); mal=[]; quoi=sys.argv[2].split(',') if len(sys.argv)>2 else None
subprocess.run([sys.executable,'-W','ignore',os.path.join(os.path.dirname(__file__),'pdf_lot2_modeles.py'),D],check=True)
Image.fromarray(data.astronaut()).save(D+'photo1.jpg'); Image.fromarray(data.coffee()).save(D+'photo2.jpg'); w=openpyxl.Workbook(); w.save(D+'vide.xlsx'); open(D+'vieux.xls','wb').write(b'x'); open(D+'faux.pptx','wb').write(b'pas une archive'); subprocess.run(['qpdf','--encrypt','secret','secret','256','--',D+'tableau.pdf',D+'protege.pdf']); Image.open(D+'papier.png').convert('RGB').save(D+'scan.pdf')
def ok(n,v,d=''): print('ok ' if v else 'NON',n,d); v or mal.append(n)
def image(f,p=1,r=72): subprocess.run(['pdftoppm','-r',str(r),'-f',str(p),'-l',str(p),'-png','-singlefile',f,D+'vue']); return Image.open(D+'vue.png').convert('RGB')
lisse=lambda s:re.sub(r'[\u00a0\u202f ]+',' ',s or '')
with sync_playwright() as p:
    nav=p.chromium.launch(); err=[]; envois=[]; g=nav.new_context(viewport={'width':1280,'height':1400},accept_downloads=True).new_page()
    g.on('pageerror',lambda e:err.append(str(e)[:200])); g.on('console',lambda m:err.append(m.text[:200]) if m.type=='error' and '502' not in m.text else None); g.on('request',lambda r:envois.append(r.url[:90]) if r.method!='GET' and not r.url.endswith(('/api/ouvertures','/api/presence','/api/documents')) else None)
    A=lambda s:g.locator('.atelier[open] '+s); B=lambda n,e=True:g.locator('.atelier[open]').get_by_role('button',name=n,exact=e)
    def ouvre(i,l=''): g.goto('about:blank'); g.goto(U+l+'#'+i); A('.atelier-corps > *').first.wait_for(); g.wait_for_timeout(300)
    F=lambda *n:A('.depot input').first.set_input_files([D+x for x in n])
    def prends(n):
        a=A('.resultat a').last; a.wait_for(timeout=90000)
        with g.expect_download() as q: a.click()
        q.value.save_as(D+n); return D+n,q.value.suggested_filename
    def conv(f,s,vers=None,l=''):
        ouvre('pdf-word',l); F(f)
        if vers: B(vers).click(); B(('Convert to ' if l else 'Convertir en ')+vers).click()
        return prends(s)
    dit=lambda:A('.resultat + .info').inner_text()
    def excelpdf():
        f,n=conv('classeur.xlsx','x.pdf'); P=pdfplumber.open(f).pages; T=[lisse(q.extract_text()) for q in P]; ok('Excel en PDF : trois pages, paysage pour la feuille large',len(P)==3 and P[0].width<P[0].height and P[2].width>P[2].height,n); ok('Excel en PDF : formats de nombre en français',all(s in T[0] for s in('01/12/2026','12 500,50','37 502 F CFA','0,5 %')),T[0][90:180].replace('\n',' | ')); ok('Excel en PDF : toutes les lignes, une seule fois',all(''.join(T).count(f'numéro {i} ')==1 for i in range(1,61))); ok('Excel en PDF : colonne et feuille masquées absentes','Note' not in ''.join(T) and 'INVISIBLE' not in ''.join(T)); ok('Excel en PDF : textes longs, vrai, négatif','s\'étale sur les voisines' in T[2] and 'trop long' not in T[2] and 'VRAI' in T[2] and '-1 234,50' in T[2])
        a=np.array(image(f,3)).astype(int); vert=((a[...,1]>120)&(a[...,0]<40)&(a[...,2]<130)); bleu=(a[...,2]-a[...,0]>80); ok('Excel en PDF : image et graphique dessinés',vert.sum()>2500 and bleu.sum()>1500 and 'non repris' not in dit(),(int(vert.sum()),int(bleu.sum()))); z=[c for c in P[0].chars if c['text']=='V' and c['size']>10][0]; ok('Excel en PDF : titre bleu',z['non_stroking_color'][2]>.55); f,_=conv('classeur.xlsx','xe.pdf',l='en/'); ok('Excel en PDF : nombres à l\'anglaise sur la page anglaise','12,500.50' in lisse(pdfplumber.open(f).pages[0].extract_text()))
    def pptpdf():
        f,n=conv('diapos.pptx','d.pdf'); P=pdfplumber.open(f).pages; T=[lisse(q.extract_text()) for q in P]; ok('PowerPoint en PDF : trois pages au format de la présentation',len(P)==3 and abs(P[0].width-960)<1 and abs(P[0].height-540)<1,n); ok('PowerPoint en PDF : textes hérités du masque','Réunion du dépôt fictif' in T[0] and 'Premier point, avec des accents : été, çà' in T[1] and 'Sous-point' in T[1]); C=[c for c in P[1].chars if c['text']=='S' and c['size']>20]; ok('PowerPoint en PDF : couleur et gras',any(c['non_stroking_color'][0]>.7 and 'Gras' in c['fontname'] for c in C)); B0=[c for c in P[2].chars if c['text']=='B'][0]; ok('PowerPoint en PDF : texte blanc sur la forme bleue',min(B0['non_stroking_color'])>.95); ok('PowerPoint en PDF : tableau','10 000' in T[2] and 'Écart' in T[2])
        a=np.array(image(f,3)).astype(int); px=lambda x,y:tuple(a[int(y*28.35),int(x*28.35)]); ok('PowerPoint en PDF : formes, image, forme penchée, graphique',abs(px(9,3)[2]-159)<12 and abs(px(14.5,2.5)[0]-220)<12 and px(21,3.5)[1]>100 and px(4,9)[1]>130 and px(29,4)[0]>150 and (a[230:390,700:910,2]-a[230:390,700:910,0]>80).sum()>1500 and 'non repris' not in dit(),(px(9,3),px(29,4)))
    def pdfexcel():
        f,n=conv('tableau.pdf','t.xlsx','Excel'); w=openpyxl.load_workbook(f); s=w.worksheets[0]; ok('PDF en Excel : une feuille par page',w.sheetnames==['Page 1','Page 2'],n); R=[[c.value for c in r] for r in s.iter_rows()]; ok('PDF en Excel : colonnes et en-têtes',R[1]==['Date','Désignation','Quantité','Montant','Part'] and s['A2'].font.b); ok('PDF en Excel : dates, nombres, pourcentages',R[2]==[datetime.datetime(2026,12,1),'Cartons de type A',1,12500.5,0.015],R[2]); ok('PDF en Excel : total négatif entre parenthèses',R[17][1:4]==['Total',345,-1250000],R[17]); ok('PDF en Excel : le téléphone reste un texte',R[18][0]=='Téléphone du dépôt : 77 000 00 00'); ok('PDF en Excel : somme juste',abs(sum(r[3] for r in R[2:17])-sum((i+1)*12000+500+i+.5 for i in range(15)))<.01)
        ouvre('pdf-word'); F('tableau.pdf'); B('Excel').click(); g.get_by_label('Mettre toutes les pages').check(); B('Convertir en Excel').click(); f,_=prends('t1.xlsx'); w=openpyxl.load_workbook(f); ok('PDF en Excel : tout sur une feuille',len(w.sheetnames)==1 and w.worksheets[0].max_row==38,w.worksheets[0].max_row); subprocess.run(['soffice','--headless','--convert-to','csv','--outdir',D,f],capture_output=True); ok('PDF en Excel : ouvert par LibreOffice','Cartons de type A' in open(D+'t1.csv',encoding='utf-8',errors='ignore').read())
    def pdfppt():
        f,n=conv('presentation.pdf','p.pptx','PowerPoint'); P=Presentation(f); ok('PDF en PowerPoint : deux diapositives au bon format',len(P.slides)==2 and abs(P.slide_width/12700-842)<1,n); s=list(P.slides[0].shapes); T={x.text_frame.text:x for x in s if x.has_text_frame}; t=T.get('Titre blanc sur bleu'); r=t and t.text_frame.paragraphs[0].runs[0]; ok('PDF en PowerPoint : titre blanc, gras, bonne taille',bool(r) and str(r.font.color.rgb)=='FFFFFF' and r.font.bold and abs(r.font.size.pt-34)<.6); ok('PDF en PowerPoint : trois lignes, un seul paragraphe',any(k.startswith('Ce paragraphe') and k.endswith('au milieu.') and len(v.text_frame.paragraphs)==1 for k,v in T.items())); ok('PDF en PowerPoint : couleur du point',any('Point rouge' in k and str(v.text_frame.paragraphs[0].runs[0].font.color.rgb)[:2]=='B0' for k,v in T.items())); ok('PDF en PowerPoint : dessin en fond, photo à part',[x.shape_type for x in s].count(13)==1 and s[0].name=='Fond' and [x.name for x in P.slides[1].shapes if x.shape_type==13]==['Image']); fo=Image.open(__import__('io').BytesIO(s[0].image.blob)).convert('RGB'); k=fo.width/842; b=np.array(fo.crop((int(40*k),int(30*k),int(500*k),int(90*k)))); ok('PDF en PowerPoint : le texte n\'est plus dans le fond',b.std(axis=(0,1)).max()<6)
        f,_=conv('tableau.pdf','w.docx','Word'); ok('PDF en Word : toujours là',b'word/document.xml' in open(f,'rb').read())
    def refus():
        def non(f,mot,vers=None):
            ouvre('pdf-word'); F(f); 
            if vers: B(vers).click(); B('Convertir en '+vers).click()
            A('.erreur').first.wait_for(timeout=60000); t=A('.erreur').first.inner_text(); ok(f'refus expliqué : {f}',mot in t,t[:90])
        non('vieux.xls','.xlsx'); non('vide.xlsx','rien à convertir'); non('faux.pptx','abîmé'); non('protege.pdf','Protéger ou déverrouiller','Excel'); non('scan.pdf','Image en texte','Excel'); non('img.png','Choisissez')
    def scan():
        ouvre('images-pdf'); F('biais.jpg','droit.jpg','tourne.jpg','photo1.jpg','photo2.jpg'); A('.feuilles li').nth(4).wait_for(timeout=90000); vrais=[[(260,240),(1210,330),(1330,1760),(140,1640)],[(200,250),(1300,250),(1300,1806),(200,1806)],[(420,180),(1330,520),(840,1800),(60,1470)]]
        for i,V in enumerate(vrais):
            if A('.feuille-vue').nth(i).get_attribute('aria-pressed')=='false': A('.feuille-vue').nth(i).click()
            g.wait_for_timeout(200); C=[tuple(float(x) for x in re.findall(r'([\d.]+)%',b.get_attribute('style'))) for b in A('.coins button').all()]; e=max(min(np.hypot(c[0]*15-v[0],c[1]*20-v[1]) for c in C) for v in V); ok(f'numériser : feuille {i+1} repérée',e<45 and 'Feuille repérée' in A('.numeriser .info').inner_text(),f'{e:.0f} pixels d\'écart au plus sur 2000')
        for i in(3,4): A('.feuille-vue').nth(i).click(); g.wait_for_timeout(200); ok(f'numériser : photo {i-2} laissée entière','image entière' in A('.numeriser .info').inner_text())
        A('.feuille-vue').nth(0).click(); g.wait_for_timeout(300); b=A('.coins button').nth(0); b.focus(); g.keyboard.press('Shift+ArrowRight'); g.wait_for_timeout(100); ok('numériser : coin déplacé au clavier','à la main' in A('.numeriser .info').inner_text()); B('Feuille repérée').click(); B('Créer le PDF',False).click(); f,n=prends('n.pdf'); P=pdfplumber.open(f).pages; ok('numériser : cinq pages A4',len(P)==5 and all(round(min(q.width,q.height))==595 for q in P),(n,os.path.getsize(f)//1024))
        a=np.array(image(f,1,100)).astype(int); H,W=a.shape[:2]; c=a[int(H*.05):int(H*.95),int(W*.06):int(W*.94)]; ok('numériser : papier blanchi malgré l\'ombre',np.percentile(c.min(2),40)>247 and c[-40:,-40:].min()>235,int(np.percentile(c.min(2),40))); subprocess.run(['pdftoppm','-r','200','-f','1','-l','1','-png','-singlefile',f,D+'ocr']); t=subprocess.run(['tesseract',D+'ocr.png','-'],capture_output=True,text=True).stdout if subprocess.run(['which','tesseract'],capture_output=True).returncode==0 else None; t is None or ok('numériser : lisible par un logiciel de lecture','LIVRAISON 482' in t and 'quarante cartons' in t)
        A('.feuille-vue').nth(0).click(); g.wait_for_timeout(200) if A('.numeriser').count() else (A('.feuille-vue').nth(0).click()); A('.numeriser select').select_option('noir'); B('Tourner').click(); g.wait_for_timeout(300); B('Créer le PDF',False).click(); f,_=prends('n2.pdf'); z=np.array(image(f,1)); ok('numériser : noir et blanc, tourné',pdfplumber.open(f).pages[0].width>800 and np.abs(z[...,0].astype(int)-z[...,2]).max()<6)
    for i,f in {'excelpdf':excelpdf,'pptpdf':pptpdf,'pdfexcel':pdfexcel,'pdfppt':pdfppt,'refus':refus,'scan':scan}.items():
        if quoi and i not in quoi: continue
        try: f()
        except Exception as x: ok(i+' : essai interrompu',False,str(x)[:400].replace('\n',' ')); g.screenshot(path=D+i+'-arret.png')
    ok('aucun document envoyé',not envois,envois[:3]); print('erreurs',sorted(set(err))); nav.close()
print('ÉCHECS',mal)
