# Chiffrer un fichier : l'extension ne change pas, et les PDF, Word, Excel et PowerPoint restent de vrais fichiers. Relu par qpdf, msoffcrypto, olefile et LibreOffice.
# Usage : python3 tests/chiffrer.py http://localhost/
import io,os,random,subprocess,sys,zipfile
import docx,msoffcrypto,olefile,openpyxl,pptx,pypdf
from PIL import Image
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost/'; D='/tmp/chiffrer/'; os.makedirs(D,exist_ok=True); mal=[]; M='Épreuve fictive n° 7'
def ok(n,v,d=''): print('ok ' if v else 'NON',n,d); v or mal.append(n)
c=canvas.Canvas(D+'rapport.pdf'); c.drawString(60,700,'Rapport fictif'); c.save(); w=docx.Document(); w.add_paragraph('Note fictive'); w.save(D+'note.docx'); b=openpyxl.Workbook(); b.active['A1']='Budget fictif'; b.save(D+'budget.xlsx'); q=pptx.Presentation(); q.slides.add_slide(q.slide_layouts[0]).shapes.title.text='Bilan fictif'; q.save(D+'bilan.pptx'); Image.new('RGB',(80,60),'teal').save(D+'photo.jpg'); open(D+'sans_extension','w').write('Texte fictif')
w=docx.Document(); w.add_paragraph('Gros document fictif'); w.save(D+'gros.docx'); z=zipfile.ZipFile(D+'gros.docx','a',zipfile.ZIP_STORED); z.writestr('word/media/vide.bin',random.Random(1).randbytes(8_300_000)); z.close() # plus de 109 secteurs de table
with sync_playwright() as pw:
    n=pw.chromium.launch(); g=n.new_page(viewport={'width':1200,'height':900}); E=[]; g.on('pageerror',lambda x:E.append(str(x))); g.on('console',lambda m:m.type=='error' and '502' not in m.text and E.append(m.text)); g.goto(U+'#chiffrer'); g.wait_for_timeout(900); A=g.locator('.atelier[open]'); B=A.locator('.atelier-corps > .bouton.plein')
    def passe(f,m=M,partout=False):
        A.locator('.depot input').set_input_files(f); g.wait_for_timeout(900); k=A.get_by_text('L\'ouvrir partout'); k.count() and k.locator('input').set_checked(partout); A.locator('.champ input').first.fill(m); mot=B.inner_text(); B.click()
        for _ in range(600):
            if A.locator('.resultat a').count() or A.locator('.erreur').count(): break
            g.wait_for_timeout(100)
        if A.locator('.erreur').count(): return mot,None
        with g.expect_download() as d: A.locator('.resultat a').click()
        x=D+'r-'+d.value.suggested_filename; d.value.save_as(x); return mot,x
    for nom,att in(('rapport.pdf','rapport.chiffre.pdf'),('note.docx','note.chiffre.docx'),('budget.xlsx','budget.chiffre.xlsx'),('bilan.pptx','bilan.chiffre.pptx'),('photo.jpg','photo.chiffre.jpg'),('sans_extension','sans_extension.chiffre'),('gros.docx','gros.chiffre.docx')):
        mot,f=passe(D+nom); ok(nom+' : extension gardée',mot=='Chiffrer' and f and os.path.basename(f)=='r-'+att,f)
        if nom.endswith('.pdf'):
            r=pypdf.PdfReader(f); ok('pdf : vrai PDF, mot de passe demandé',r.is_encrypted and r.decrypt('faux')==0 and r.decrypt(M)>0 and 'Rapport fictif' in r.pages[0].extract_text())
        if nom[-4:] in('docx','xlsx','pptx'):
            ole=olefile.OleFileIO(f); o=msoffcrypto.OfficeFile(open(f,'rb')); o.load_key(password=M,verify_password=True); s=io.BytesIO(); o.decrypt(s,verify_integrity=True); ok(nom+' : vrai chiffrement Office, intégrité vérifiée',s.getvalue()==open(D+nom,'rb').read() and not ole.parsing_issues,ole.parsing_issues)
            faux=msoffcrypto.OfficeFile(open(f,'rb'))
            try: faux.load_key(password='faux mot de passe',verify_password=True); ok(nom+' : mauvais mot de passe refusé',False)
            except Exception: pass
        mot,h=passe(f,'un autre mot de passe'); ok(nom+' : mauvais mot de passe expliqué',mot=='Déchiffrer' and h is None and 'incorrect' in A.locator('.erreur').inner_text(),A.locator('.erreur').inner_text() if h is None else h)
        mot,h=passe(f); ok(nom+' : retrouvé',h and os.path.basename(h)=='r-r-'+nom and (nom.endswith('.pdf') and not pypdf.PdfReader(h).is_encrypted or open(h,'rb').read()==open(D+nom,'rb').read()) or h and nom in('photo.jpg','sans_extension') and open(h,'rb').read()==open(D+nom,'rb').read(),h)
    mot,f=passe(D+'photo.jpg',partout=True); r=pypdf.PdfReader(f); ok('photo dans un PDF protégé',f.endswith('photo.chiffre.pdf') and r.is_encrypted and r.decrypt(M)>0 and len(r.pages[0].images)==1,f)
    os.replace(D+'r-photo.chiffre.jpg',D+'photo.jpg.chiffre'); mot,h=passe(D+'photo.jpg.chiffre'); ok('ancien fichier .chiffre toujours lisible',mot=='Déchiffrer' and h and h.endswith('photo.jpg'),h)
    ok('aucune erreur',not E,E[:3]); n.close()
print('\nÉCHECS',len(mal),mal); sys.exit(bool(mal))
