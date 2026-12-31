import os,sys,re
from playwright.sync_api import sync_playwright
from PIL import Image,ImageDraw,ImageFont
from pypdf import PdfReader,PdfWriter
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost/'; D='/tmp/ess/'; os.makedirs(D,exist_ok=True)
for n,k in(('a',2),('b',5)):
    w=PdfWriter(); [w.add_blank_page(595,842) for _ in range(k)]; w.write(D+n+'.pdf')
Image.effect_noise((1600,1200),60).convert('RGB').save(D+'photo.jpg',quality=95)
i=Image.new('RGB',(1200,500),'white'); d=ImageDraw.Draw(i); F=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSans.ttf',52); d.text((50,60),'Bon de livraison numero 482',font=F,fill='black'); d.text((50,180),'Quantite recue : 36 cartons',font=F,fill='black'); i.save(D+'scan.png')
import docx; x=docx.Document(); x.add_heading('Note de service',1); x.add_paragraph('Ce texte passe de Word à PDF.'); x.save(D+'note.docx')
# Aucun document ne doit partir : on relève tout envoi autre qu'une lecture.
ids=re.findall(r'\{ id: "([a-z-]+)", f:',open(os.path.join(os.path.dirname(os.path.abspath(__file__)),'../src/data/outils.ts')).read())
with sync_playwright() as p:
    b=p.chromium.launch(args=['--use-fake-device-for-media-stream','--use-fake-ui-for-media-stream']); c=b.new_context(viewport={'width':1280,'height':900},accept_downloads=True); g=c.new_page(); err=[]; ext=set(); e404=[]; envois=[]
    g.on('request',lambda r:envois.append(r.method+' '+r.url[:90]) if r.method!='GET' and not r.url.startswith('blob:') else None); g.on('request',lambda r:None if r.url.startswith(('http://localhost','blob:','data:')) else ext.add(r.url.split('?')[0])); g.on('pageerror',lambda e:err.append(str(e)[:200])); g.on('console',lambda m:err.append(m.text[:300]) if m.type=='error' else None); g.on('response',lambda r:e404.append(r.url) if r.status>=400 else None)
    def ouvre(i): g.goto('about:blank'); g.goto(U+'#'+i); g.wait_for_selector('.atelier[open] .atelier-corps > *',timeout=15000); g.wait_for_timeout(350)
    def tele(n=0,t=60000):
        g.locator('.resultat a').nth(n).wait_for(timeout=t)
        with g.expect_download() as d: g.locator('.resultat a').nth(n).click()
        f=D+'r_'+d.value.suggested_filename; d.value.save_as(f); return f
    F=lambda *x:g.set_input_files('.depot input',[D+y for y in x]); clic=lambda s:g.locator(f'.atelier[open] button:has-text("{s}")').first.click(); R={}
    def essai(i,f):
        try: ouvre(i); R[i]=f() if f else ('ouvert' if len(g.inner_text('.atelier-corps'))>20 else 'VIDE')
        except Exception as x: R[i]='ÉCHEC '+str(x)[:160].replace('\n',' ')
        print(i,'→',R[i],flush=True)
    def fusion(): F('a.pdf','b.pdf'); clic('Fusionner 2'); return len(PdfReader(tele()).pages)
    def imgpdf(): F('photo.jpg'); clic('Créer le PDF'); return len(PdfReader(tele()).pages)
    def extraire(): F('b.pdf'); g.wait_for_timeout(600); g.fill('.atelier[open] .atelier-corps .champ input','5, 1-2'); clic('Extraire'); return len(PdfReader(tele()).pages)
    def numer(): F('b.pdf'); g.fill('.filigrane .champ input','Confidentiel'); clic('Appliquer'); return PdfReader(tele()).pages[2].extract_text()[:40]
    def comp(): F('photo.jpg'); f=tele(); return Image.open(f).size
    def recad(): F('photo.jpg'); g.wait_for_selector('.cadre'); clic("Préparer l'image"); return Image.open(tele()).size
    def word(): F('note.docx'); r=PdfReader(tele()); return r.pages[0].extract_text()[:60].replace('\n',' ')+' | '+str(r.metadata.producer)
    def allege(): F('a.pdf'); clic('Alléger ce PDF'); g.wait_for_timeout(2500); return g.inner_text('.atelier-corps')[-90:].replace('\n',' ')
    def pimg(): F('b.pdf'); clic('Créer les images'); return os.path.basename(tele())
    def modif(): F('../ess/r_note.pdf'); g.wait_for_selector('.planche-zone.texte'); g.locator('.planche-zone.texte').last.click(); g.wait_for_timeout(300); g.locator('.retouche-choix input, .retouche-choix textarea').first.fill('Texte corrigé ici.'); g.wait_for_timeout(300); clic('Enregistrer'); return PdfReader(tele()).pages[0].extract_text().replace('\n',' ')[:80]
    def orga(): F('b.pdf','a.pdf'); g.wait_for_timeout(1500); clic('Enregistrer le PDF'); return len(PdfReader(tele()).pages)
    def sign():
        clic('Écrite'); g.locator('.atelier-corps input:not([type=file]):not([type=range]):not([type=checkbox])').first.fill('Awa Exemple'); g.wait_for_timeout(1200); f=tele(); return Image.open(f).size
    def chif(): F('a.pdf'); g.fill('.atelier-corps .champ input','un long secret'); g.locator('.atelier-corps button:text-is("Chiffrer")').click(); f=tele(); ouvre('chiffrer'); g.set_input_files('.depot input',f); g.fill('.atelier-corps .champ input','un long secret'); clic('Déchiffrer'); return len(PdfReader(tele()).pages)
    def ocr(): F('scan.png'); g.wait_for_function("()=>[...document.querySelectorAll('.atelier-corps textarea')].some(t=>t.value.length>20)",timeout=90000); return g.locator('.atelier-corps textarea').first.input_value().replace('\n',' ')[:80]
    def detour(): F('photo.jpg'); g.wait_for_selector('.detoure canvas',timeout=120000); return 'canvas'
    def qr(): g.wait_for_selector('.apercu-qr svg'); return os.path.basename(tele())
    def conn(): clic('Lancer la mesure'); g.wait_for_selector('.mesures',timeout=20000); return g.inner_text('.mesures').replace('\n',' ')
    def cv(): clic('Voir un exemple'); g.wait_for_timeout(1500); f=tele(0,30000); r=PdfReader(f); return os.path.basename(f)+' '+str(len(r.pages))+' p. '+r.pages[0].extract_text()[:50].replace('\n',' ')
    T={'fusion':fusion,'images-pdf':imgpdf,'extraire':extraire,'numeroter':numer,'compresser':comp,'recadrer':recad,'pdf-word':word,'compresser-pdf':allege,'pdf-images':pimg,'modifier':modif,'organiser':orga,'signature':sign,'chiffrer':chif,'image-texte':ocr,'detourage':detour,'qr':qr,'connexion':conn,'cv':cv,'lettre':cv,'facture':cv}
    for i in sorted(ids,key=lambda i:i=='modifier') if len(sys.argv)<3 else sys.argv[2].split(','): essai(i,T.get(i))
    print(len(R),'outils, échecs :',[k for k,v in R.items() if 'ÉCHEC' in str(v) or v=='VIDE']); print('erreurs',err[:6],'404',e404[:6],'extérieur',ext,'envois',envois); b.close()
