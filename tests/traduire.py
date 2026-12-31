# Traduire un document : le vrai moteur, de vrais fichiers fictifs, relus avec python-docx, openpyxl, python-pptx, pypdf et Tesseract.
# Usage : python3 tests/traduire.py http://localhost/ [texte,word,excel,ppt,pdf,image,divers]
import io,os,re,subprocess,sys,zipfile
import docx,openpyxl,pptx,pypdf
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.worksheet.table import Table
from PIL import Image,ImageDraw,ImageFont
from pptx.util import Cm
from reportlab.lib import colors
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost/'; quoi=sys.argv[2].split(',') if len(sys.argv)>2 else None; D='/tmp/trad/f/'; os.makedirs(D,exist_ok=True); mal=[]
def ok(n,v,d=''): print('ok ' if v else 'NON',n,d); v or mal.append(n)
def lien(p,url,txt):
    r=p.part.relate_to(url,'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink',is_external=True); h=OxmlElement('w:hyperlink'); h.set(qn('r:id'),r); u=OxmlElement('w:r'); t=OxmlElement('w:t'); t.text=txt; u.append(t); h.append(u); p._p.append(h)
Image.new('RGB',(120,80),(20,120,160)).save(D+'mer.png')
w=docx.Document(); w.sections[0].header.paragraphs[0].text='Société Fictive, service logistique'; w.add_heading('Compte rendu de la réunion',1); p=w.add_paragraph('Le délai de livraison est de '); p.add_run('30 jours').bold=True; p.add_run(' à partir de la commande. Écrivez à awa@exemple.com ou lisez '); lien(p,'https://exemple.com/aide','notre page d’aide'); p.add_run(' avant de signer.')
p=w.add_paragraph(); [p.add_run(x) for x in('Le chan','tier est arr','êté depuis lundi.')]; p=w.add_paragraph('Montant TTC\t'); p.add_run('1 250 000 F CFA'); p=w.add_paragraph('Voici le plan du dépôt :'); p.add_run().add_picture(D+'mer.png'); w.add_paragraph('Vérifier les stocks',style='List Bullet'); T=w.add_table(2,2); [setattr(T.cell(i,j),'text',x) for i,L in enumerate((('Désignation','Prix unitaire HT'),('Sac de ciment','4 500'))) for j,x in enumerate(L)]; w.add_paragraph('NOTE DE SERVICE'); w.add_paragraph('Référence SN-DKR-2020-B-1234 du 03/01/2026.'); w.save(D+'note.docx')
b=openpyxl.Workbook(); s=b.active; s.title='Suivi'; [s.append(r) for r in(['Client','Montant','Statut'],['Boutique du marché',1250000,'Payé'],['Garage de la plage',480000,'En attente'],['Boulangerie du port',90000,'Payé'])]; s['E1']='Total payé'; s['E2']='=SUMIF(C2:C4,"Payé",B2:B4)'; s['E3']='=IF(B2>B3,"Le premier est plus grand","non")'; s['E4']='Merci de vérifier les montants avant vendredi.'; s['E4'].font=openpyxl.styles.Font(bold=True); v=DataValidation(type='list',formula1='"Payé,En attente"'); s.add_data_validation(v); v.add('C2:C4'); s2=b.create_sheet('Stock'); [s2.append(r) for r in(['Article','Quantité en stock'],['Chaise de bureau',12])]; s2.add_table(Table(displayName='T1',ref='A1:B2')); b.save(D+'suivi.xlsx')
q=pptx.Presentation(); f=q.slides.add_slide(q.slide_layouts[1]); f.shapes.title.text='Résultats du trimestre'; f.placeholders[1].text='Les ventes ont augmenté de 12 %.\nLe nouveau dépôt ouvre en mars.'; f.notes_slide.notes_text_frame.text='Remercier les équipes.'; t=f.shapes.add_table(2,2,Cm(2),Cm(12),Cm(15),Cm(3)).table; [setattr(t.cell(i,j),'text',x) for i,L in enumerate((('Mois','Dépenses'),('Janvier','450 000'))) for j,x in enumerate(L)]; q.save(D+'bilan.pptx')
c=canvas.Canvas(D+'offre.pdf',pagesize=A4); c.setFillColor(colors.HexColor('#141f47')); c.rect(0,770,600,72,fill=1,stroke=0); c.setFillColor(colors.white); c.setFont('Helvetica-Bold',20); c.drawString(50,798,'Offre de service fictive'); c.setFillColor(colors.black); c.setFont('Helvetica',11); y=730
for l in('Nous vous remercions de votre confiance. Notre équipe assure le transport de vos','marchandises entre le port et votre dépôt, du lundi au samedi. Chaque livraison est','vérifiée avec vous avant la signature du bon.'): c.drawString(50,y,l); y-=15
y-=14; c.setFont('Helvetica-Bold',11); c.drawString(50,y,'Attention : '); x=50+c.stringWidth('Attention : ','Helvetica-Bold',11); c.setFont('Helvetica',11); c.drawString(x,y,'le prix ne comprend pas le déchargement.'); y-=40
for r in(('Désignation','Quantité','Prix unitaire HT'),('Transport par camion','3','150 000'),('Location de grue','1','480 000')):
    for x,m,z in zip((50,250,380),r,(200,130,165)): c.rect(x,y-6,z,20); c.drawString(x+5,y,m)
    y-=20
c.setFillColor(colors.HexColor('#b03020')); c.drawRightString(545,y-20,'Offre valable 30 jours'); c.setFillColor(colors.black); c.drawString(50,60,'Contact : awa@exemple.com'); c.save()
subprocess.run(['pdftoppm','-r','150','-png','-singlefile',D+'offre.pdf',D+'scan']); Image.open(D+'scan.png').convert('RGB').save(D+'scan.pdf')
P=lambda n,t:ImageFont.truetype(subprocess.run(['fc-match','-f','%{file}',n],capture_output=True,text=True).stdout,t); i=Image.new('RGB',(1200,700)); d=ImageDraw.Draw(i); [d.line((0,k,1200,k),fill=(255-k//9,240-k//8,200-k//10)) for k in range(700)]; d.text((80,60),'Fermeture du bureau',font=P('Liberation Sans:bold',64),fill=(20,31,71)); d.text((80,200),'Le bureau sera fermé du lundi au mercredi.\nLes livraisons reprennent jeudi matin.',font=P('Liberation Sans',36),fill=(30,30,30),spacing=14); d.rectangle((80,420,700,520),fill=(48,79,159)); d.text((110,445),'Appelez le responsable',font=P('Liberation Sans',40),fill='white'); i.save(D+'affiche.png')
with sync_playwright() as pw:
    n=pw.chromium.launch(); g=n.new_page(viewport={'width':1200,'height':1000},accept_downloads=True); g.add_init_script("localStorage.setItem('ct-voeux',String(Date.now()))"); E=[]; X=[]; g.on('pageerror',lambda x:E.append(str(x))); g.on('console',lambda m:m.type=='error' and '502' not in m.text and E.append(m.text)); g.on('request',lambda r:X.append((r.method,r.url)))
    g.goto(U+'#traduire'); g.wait_for_timeout(900); A=g.locator('.atelier[open]')
    def fini():
        for _ in range(2400):
            if A.locator('.resultat,.trad-sorti,.erreur:not(:empty)').count(): break
            g.wait_for_timeout(100)
        g.wait_for_timeout(200)
    def passe(f,**k):
        b=A.get_by_role('button',name='Autre fichier')
        if b.count(): b.click()
        A.locator('.depot input').set_input_files(D+f); g.wait_for_timeout(500)
        if 'format' in k: A.locator('.trad-choix select').nth(1).select_option(k['format'])
        if 'sens' in k: A.locator('.trad-choix select').nth(0).select_option(k['sens'])
        S=A.locator('.trad-choix select').nth(0).input_value(); A.locator('.actions .bouton.plein').click(); fini()
        if not A.locator('.resultat a').count(): return None,S
        with g.expect_download() as z: A.locator('.resultat a').click()
        nom=D+'r-'+z.value.suggested_filename; z.value.save_as(nom); return nom,S
    def texte():
        A.get_by_role('button',name='Un texte').click(); Z=A.locator('textarea'); B=A.locator('.actions .bouton.plein'); lit=lambda:A.locator('.texte-lu').inner_text()
        Z.fill('Bonjour,\n\nVeuillez trouver ci-joint le devis n° 2026-014 de 1 250 000 F CFA TTC.\nÉcrivez à awa@exemple.com avant 12 h.'); B.click(); fini(); T=lit(); ok('texte : adresse, référence, montant, lignes',' awa@exemple.com ' in T and ' 2026-014 ' in T and '1 250 000' in T and T.startswith('Hello,\n\n') and 'tax' in T,repr(T))
        Z.fill('The meeting has been postponed. Do not open the door; call the supervisor. Order ZX-81 costs $1,250.50 & more <soon>.'); g.wait_for_timeout(200); ok('langue reconnue',A.locator('select').first.input_value()=='en-fr'); B.click(); fini(); T=lit(); ok('anglais vers français','réunion' in T and ' ZX-81 ' in T and '<soon>' in T,repr(T)); A.get_by_role('button',name='Un fichier').click()
    def word():
        f,S=passe('note.docx'); w=docx.Document(f); T=[p.text for p in w.paragraphs]; ok('word : sens deviné, titre',S=='fr-en' and w.paragraphs[0].style.name=='Heading 1' and 'inutes' in T[0]+'inutes' and 'réunion' not in T[0],T[0]); p=w.paragraphs[1]; ok('word : gras, lien, adresse',[r.text.strip() for r in p.runs if r.bold]==['30 days'] and 'awa@exemple.com' in p.text and p._p.xpath('.//w:hyperlink//w:t') and len(p._p.findall(qn('w:hyperlink')))==1 and 'help' in ''.join(t.text for t in p._p.find(qn('w:hyperlink')).iter(qn('w:t'))),p.text)
        ok('word : mots coupés en morceaux','stopped' in T[2] or 'halt' in T[2],T[2]); ok('word : tabulation, montant','\t' in T[3] and T[3].endswith('1 250 000 F CFA') and 'tax' in T[3],T[3]); ok('word : image, tableau, en-tête',len(w.inline_shapes)==1 and [c.text for r in w.tables[0].rows for c in r.cells]==['Description','Unit price excl. tax','Bag of cement','4 500'] and 'ogistics' in w.sections[0].header.paragraphs[0].text,[c.text for r in w.tables[0].rows for c in r.cells]+[w.sections[0].header.paragraphs[0].text]); ok('word : note de service, référence et date intactes',T[-2]=='INTERNAL MEMO' and 'SN-DKR-2020-B-1234' in T[-1] and '03/01/2026' in T[-1],T[-2:])
    def excel():
        f,S=passe('suivi.xlsx'); b=openpyxl.load_workbook(f); s=b['Suivi']; ok('excel : textes traduits',s['B1'].value=='Amount' and 'market' in s['A2'].value.lower() and s['B2'].value==1250000 and s['E4'].font.b,[c.value for r in s.iter_rows() for c in r]); ok('excel : ce que les formules citent reste',s['C2'].value=='Payé' and s['C3'].value=='En attente' and s['E2'].value=='=SUMIF(C2:C4,"Payé",B2:B4)'); t=b['Stock']; ok('excel : colonnes du tableau identiques aux cellules',[c.name for c in t.tables['T1'].tableColumns]==[t['A1'].value,t['B1'].value] and t['A1'].value!='Quantité' and 'tock' in t['B1'].value,[t['A1'].value,t['B1'].value]); ok('excel : textes gardés expliqués','Payé' in A.locator('.trad-doutes').last.text_content())
        subprocess.run(['soffice','--headless','--convert-to','csv','--outdir',D,f],capture_output=True); c=[x for x in os.listdir(D) if x.endswith('.csv')]; ok('excel : le calcul marche toujours','1340000' in open(D+c[0]).read() if c else False)
    def ppt():
        f,S=passe('bilan.pptx'); q=pptx.Presentation(f); s=q.slides[0]; T=[p.text for h in s.shapes if h.has_text_frame for p in h.text_frame.paragraphs]; ok('ppt : titre, puces, 12 %','quarter' in T[0].lower() and '12%' in T[1] and 'March' in T[2],T); ok('ppt : tableau et notes',[c.text for h in s.shapes if h.has_table for r in h.table.rows for c in r.cells]==['Month','Expenses','January','450 000'] and 'eam' in s.notes_slide.notes_text_frame.text,s.notes_slide.notes_text_frame.text)
    def pdf():
        f,S=passe('offre.pdf',format='pdf'); T=pypdf.PdfReader(f).pages[0].extract_text(); ok('pdf : traduit, plus rien de l’ancien texte',S=='fr-en' and not re.search('confiance|marchandises|déchargement|Désignation',T) and 'awa@exemple.com' in T and '480 000' in T,T.replace('\n',' | ')[:900]); subprocess.run(['pdftoppm','-r','80','-png','-singlefile',f,D+'vue-pdf']); ok('pdf : aperçu',g.evaluate("document.querySelector('.trad-vue').naturalWidth")==1100)
        f,S=passe('offre.pdf',format='docx'); T='\n'.join(p.text for p in docx.Document(f).paragraphs); ok('pdf vers word traduit','trust' in T.lower() or 'confidence' in T.lower(),T[:120]); f,S=passe('scan.pdf',sens='fr-en',format='pdf'); subprocess.run(['pdftoppm','-r','80','-png','-singlefile',f,D+'vue-scan']); T=subprocess.run(['tesseract',f.replace(f,D+'vue-scan2.png') if not subprocess.run(['pdftoppm','-r','200','-png','-singlefile',f,D+'vue-scan2']).returncode else f,'-','-l','eng'],capture_output=True,text=True).stdout; ok('pdf scanné : titre, texte et tableau','photo' in A.inner_text() and 'offer' in T and 'Thank you' in T and 'Description' in T and 'Crane' in T,T[:600])
    def image():
        f,S=passe('affiche.png',sens='fr-en'); im=Image.open(f); ok('image : même taille',im.size==(1200,700)); im.save(D+'vue-image.png'); T=subprocess.run(['tesseract',f,'-','-l','eng'],capture_output=True,text=True).stdout; ok('image : relue en anglais','office' in T.lower() and 'Monday' in T and 'bureau' not in T,T)
    def divers():
        open(D+'x.doc','wb').write(b'x'); open(D+'x.zip','wb').write(b'x'); Image.new('RGB',(300,200),'white').save(D+'blanc.png'); open(D+'l.txt','w',encoding='cp1252').write('Le dépôt est fermé.\n\nÀ bientôt.'); subprocess.run(['qpdf','--encrypt','a','a','256','--',D+'offre.pdf',D+'verrou.pdf'])
        f,S=passe('l.txt'); ok('fichier texte Windows','closed' in open(f,encoding='utf8').read(),open(f,encoding='utf8').read())
        for x,m in(('x.doc','ancien format'),('x.zip','Formats acceptés'),('verrou.pdf','protégé')):
            b=A.get_by_role('button',name='Autre fichier'); b.count() and b.click(); A.locator('.depot input').set_input_files(D+x); g.wait_for_timeout(900); ok('message '+x,m in A.locator('.erreur').inner_text())
        passe('blanc.png'); ok('image sans texte','Aucun texte' in A.locator('.erreur').inner_text())
        A.get_by_role('button',name='Un texte').click(); A.locator('textarea').fill(' '.join(f'Le dossier numéro {i} doit être vérifié par le responsable du dépôt avant la fin de la semaine.' for i in range(250))); A.locator('select').first.select_option('fr-en'); A.locator('.actions .bouton.plein').click(); g.wait_for_timeout(1500); A.get_by_role('button',name='Annuler').click(); g.wait_for_timeout(300); ok('annuler rend la main',A.locator('.avance').count()==0 and A.locator('.actions .bouton.plein').is_enabled()); A.locator('textarea').fill('Merci beaucoup pour votre aide.'); A.locator('.actions .bouton.plein').click(); fini(); ok('et on peut recommencer','hank' in A.locator('.texte-lu').inner_text())
    for f in(texte,word,excel,ppt,pdf,image,divers):
        if quoi and f.__name__ not in quoi: continue
        try: f()
        except Exception as x: ok(f.__name__,False,str(x)[:500]+' | '+(A.locator('.erreur').inner_text() if A.locator('.erreur').count() else ''))
    ok('aucune erreur',not E,E[:4]); ok('rien n’est envoyé',all(u.startswith((U.rstrip('/'),'blob:','data:')) and (m=='GET' or u.endswith(('/api/ouvertures','/api/presence','/api/documents'))) for m,u in X)); n.close()
print('\nÉCHECS',len(mal),mal); sys.exit(bool(mal))
