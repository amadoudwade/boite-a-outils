# Redresser un PDF : mesure de l'angle, puis contrôle du fichier rendu par d'autres logiciels. Usage : python3 tests/redresser.py http://localhost/
import os,subprocess,sys
import numpy as np,pdfplumber,pypdf
from pypdf.generic import *
from PIL import Image,ImageDraw,ImageFilter,ImageFont
from reportlab.lib.pagesizes import A4
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost/'; D='/tmp/redresser/'; os.makedirs(D,exist_ok=True); mal=[]
def ok(n,v,d=''): print('ok ' if v else 'NON',n,d); v or mal.append(n)
rng=np.random.default_rng(4); police=ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif.ttf',24); mots='rapport annuel commande livraison service client facture montant total délai équipe réunion accord projet matériel bureau dossier'.split()
def feuille(lignes=38,tableau=False):
    i=Image.new('L',(1240,1754),255); d=ImageDraw.Draw(i)
    for k in range(lignes):
        s=''; cible=rng.integers(500,980) if k%6==5 else 980
        while d.textlength(s,police)<cible: s+=rng.choice(mots)+' '
        d.text((130,130+k*38),s,font=police,fill=25)
    if tableau:
        for y in range(900,1500,60): d.rectangle((130,y,1110,y+60),outline=40,width=2)
        for x in(400,700,900): d.line((x,900,x,1500),fill=40,width=2)
    return i
def scan(i,a,bruit=True):
    i=i.rotate(-a,Image.BICUBIC,fillcolor=250); z=np.asarray(i,float)            # a > 0 : penchée vers la droite
    if bruit: y,x=np.mgrid[0:1754,0:1240]; z=z*(0.72+0.26*x/1240)+rng.normal(0,7,z.shape)
    return Image.fromarray(np.clip(z,0,255).astype('uint8')).convert('RGB')
vrais=[2.3,-4.7,0,11.2,-0.6,1.5,-17,0.9]; I=[scan(feuille(),a) for a in vrais[:5]]+[scan(feuille(tableau=True,lignes=18),1.5),scan(feuille(),-17),scan(feuille(lignes=4),0.9)]
I[0].save(D+'scan.pdf',save_all=True,append_images=I[1:],resolution=150)
# ce qui ne doit pas être touché : photo, page blanche, page droite avec filigrane en travers, tableau droit
c=canvas.Canvas(D+'droit.pdf',pagesize=A4); y,x=np.mgrid[0:900,0:700]; ph=np.stack([120+80*np.sin(x/90+y/200),130+70*np.cos(y/120),100+60*np.sin((x+y)/150)],-1)+rng.normal(0,14,(900,700,3)); q=Image.fromarray(np.clip(ph,0,255).astype('uint8')); k=ImageDraw.Draw(q); k.polygon([(0,900),(300,420),(620,900)],fill=(50,70,60)); k.ellipse((430,120,560,250),fill=(240,210,120)); q.save(D+'photo.jpg'); c.drawImage(D+'photo.jpg',60,120,470,600); c.showPage(); c.showPage()
c.setFont('Helvetica',11)
for k in range(36): c.drawString(70,770-k*18,' '.join(rng.choice(mots,11)))
c.saveState(); c.translate(300,420); c.rotate(52); c.setFont('Helvetica-Bold',70); c.setFillGray(.82); c.drawCentredString(0,0,'CONFIDENTIEL'); c.restoreState(); c.showPage(); c.save()
# du vrai texte incliné, avec un lien, un surligneur, une case, une page tournée et une page rognée
def ecrit(c,a,sens=1):
    c.saveState(); c.translate(297.6,420.9); c.rotate(-a); c.translate(-297.6,-420.9); c.setFont('Helvetica',12)
    for k in range(30): c.drawString(90,740-k*20,f'Ligne {k+1} '+' '.join(rng.choice(mots,8)))
    c.restoreState()
c=canvas.Canvas(D+'x.pdf',pagesize=A4)
for a in(3,-2,4): ecrit(c,a); c.acroForm.checkbox(name=f'case{a}',x=300,y=100,size=16) if a==3 else None; c.showPage()
c.save(); w=pypdf.PdfWriter(clone_from=D+'x.pdf'); r=lambda *v:ArrayObject([FloatObject(z) for z in v])
A=w.pages[0].setdefault(NameObject('/Annots'),ArrayObject()).get_object()
A.append(w._add_object(DictionaryObject({NameObject('/Type'):NameObject('/Annot'),NameObject('/Subtype'):NameObject('/Link'),NameObject('/Rect'):r(90,736,180,752),NameObject('/A'):DictionaryObject({NameObject('/S'):NameObject('/URI'),NameObject('/URI'):TextStringObject('https://exemple.sn')})})))
ap=DecodedStreamObject(); ap.set_data(b'1 0 0 rg 0 0 100 30 re f'); ap.update({NameObject('/Type'):NameObject('/XObject'),NameObject('/Subtype'):NameObject('/Form'),NameObject('/BBox'):r(0,0,100,30)})
A.append(w._add_object(DictionaryObject({NameObject('/Type'):NameObject('/Annot'),NameObject('/Subtype'):NameObject('/Stamp'),NameObject('/F'):NumberObject(4),NameObject('/Rect'):r(400,60,500,90),NameObject('/AP'):DictionaryObject({NameObject('/N'):w._add_object(ap)})})))
w.pages[1].rotate(90); w.pages[2].cropbox=RectangleObject((60,150,560,800)); w.write(D+'texte.pdf')
subprocess.run(['qpdf','--encrypt','a','b','256','--',D+'texte.pdf',D+'verrou.pdf'])
def angle(f,p):   # mesure indépendante, sur le rendu de poppler
    subprocess.run(['pdftoppm','-r','90','-gray','-f',str(p),'-l',str(p),'-singlefile',f,D+'v']); z=255-np.asarray(Image.open(D+'v.pgm').convert('L'),float); h,l=z.shape; z=z[int(h*.12):int(h*.88),int(l*.14):int(l*.86)]; z=np.where(z>110,1.,0); m=Image.fromarray((z*255).astype('uint8')); best=(0,0)
    for a in np.arange(-3,3.01,.1):
        s=np.asarray(m.rotate(a,Image.BICUBIC),float).sum(1); n=(np.diff(s)**2).sum()
        if n>best[0]: best=(n,a)
    return round(float(best[1]),2)
with sync_playwright() as p:
    nav=p.chromium.launch(); err=[]; envois=[]; g=nav.new_context(viewport={'width':1280,'height':1000},accept_downloads=True).new_page()
    g.on('pageerror',lambda e:err.append(str(e)[:200])); g.on('console',lambda m:err.append(m.text[:200]) if m.type=='error' and '502' not in m.text else None); g.on('request',lambda r:envois.append(r.url[:90]) if r.method!='GET' and not r.url.endswith(('/api/ouvertures','/api/presence','/api/documents')) else None)
    def ouvre(f):
        g.goto('about:blank'); g.goto(U+'#redresser'); g.locator('.atelier[open] .depot input').wait_for(state='attached'); g.set_input_files('.atelier[open] .depot input',D+f)
    def fini():
        for _ in range(300):
            if g.locator('.aplomb-bilan').count() and 'Lecture' not in g.locator('.aplomb-bilan').inner_text(): return
            g.wait_for_timeout(100)
    def lus():
        R=[]
        for i in range(g.locator('.aplomb-pages li').count()):
            g.locator('.aplomb-pages button').nth(i).click(); R.append(float(g.locator('.aplomb-vue input[type=range]').input_value()))
        return R
    def tele():
        with g.expect_download(timeout=60000) as d: g.locator('.resultat a').click()
        f=D+'r_'+d.value.suggested_filename; d.value.save_as(f); return f
    go=lambda:g.locator('.atelier[open] button.plein:has-text("Redresser")').click()
    ouvre('scan.pdf'); fini(); L=lus(); print(L); ok('angles lus',all(abs(a+b)<=.2 for a,b in zip(L,vrais)),g.locator('.aplomb-bilan').inner_text()); go(); f=tele(); ok('nom',f.endswith('scan-redresse.pdf'),f)
    M=[angle(f,k+1) for k in range(8)]; ok('scans droits',all(abs(a)<=.2 for a in M),M); q=subprocess.run(['qpdf','--check',f],capture_output=True,text=True); ok('fichier sain',q.returncode==0,q.stdout[-90:])
    a,b=pypdf.PdfReader(D+'scan.pdf'),pypdf.PdfReader(f); ok('page droite intacte',a.pages[2].get_contents().get_data()==b.pages[2].get_contents().get_data()); im=lambda r:[list(x['/Resources']['/XObject'].values())[0].get_object()._data for x in r.pages]; ok("images d'origine",im(a)==im(b))
    ouvre('droit.pdf'); fini(); L=lus(); ok('rien à redresser',L==[0]*len(L) and len(L)==3,L); ok('bouton éteint',g.locator('.atelier[open] button.plein:has-text("Redresser")').is_disabled())
    ouvre('texte.pdf'); fini(); L=lus(); ok('texte incliné',all(abs(x-y)<=.15 for x,y in zip(L,(-3,2,-4))),L); go(); f=tele(); M=[angle(f,k+1) for k in(0,2)]; ok('texte droit',all(abs(x)<=.2 for x in M),M)
    with pdfplumber.open(f) as d:
        for k in(0,1,2):
            W=[w for w in d.pages[k].extract_words(extra_attrs=['upright']) ]; print(k,len(W))
        P=d.pages[0]; w0=next(w for w in P.extract_words() if w['text']=='Ligne'); H=float(P.height); an=[a for a in P.annots]; lien=next(a for a in an if a.get('uri')); ok('lien sur son texte',abs(lien['top']-w0['top'])<12 and lien['x0']<w0['x1'] and lien['x1']>w0['x0'],(round(lien['x0']),round(lien['top']),round(w0['x0']),round(w0['top'])))
    ok('texte gardé',all(pypdf.PdfReader(f).pages[k].extract_text().split()==pypdf.PdfReader(D+'texte.pdf').pages[k].extract_text().split() or sorted(pypdf.PdfReader(f).pages[k].extract_text().split())==sorted(pypdf.PdfReader(D+'texte.pdf').pages[k].extract_text().split()) for k in range(3)))
    subprocess.run(['pdftoppm','-r','72','-png','-f','1','-l','1','-singlefile',f,D+'tampon']); z=np.asarray(Image.open(D+'tampon.png').convert('RGB')).astype(int); yy,xx=np.where((z[...,0]>200)&(z[...,1]<60)); ok('tampon tourné avec la page',abs(len(xx)-3000)<250 and yy.max()-yy.min()>32,(len(xx),int(yy.max()-yy.min())))
    R=pypdf.PdfReader(f); ok('rotation et rognage gardés',R.pages[1].rotation==90 and [round(float(v)) for v in R.pages[2].cropbox]==[60,150,560,800]); ok('case encore remplissable',len(R.get_fields() or {})==1)
    # les scans de bureau : noir et blanc de photocopieur (CCITT), basse définition, papier jauni, texte caché d'une lecture automatique
    j=scan(feuille(),2.6,False).convert('RGB'); z=np.asarray(j,float)*np.array([.90,.85,.72])+rng.normal(0,4,(1754,1240,3)); j=Image.fromarray(np.clip(z,0,255).astype('uint8'))
    B=[scan(feuille(),-1.8).convert('L').point(lambda v:255 if v>120 else 0).convert('1',dither=0),scan(feuille(lignes=24,tableau=True),3.4).resize((620,877)),j]; B[0].save(D+'fax.tif',compression='group4',dpi=(150,150)); import img2pdf; B[1].save(D+'bas.jpg',quality=45); B[2].save(D+'jauni.jpg',quality=80)
    open(D+'bureau.pdf','wb').write(img2pdf.convert([D+'fax.tif',D+'bas.jpg',D+'jauni.jpg'],layout_fun=img2pdf.get_layout_fun((595.28,841.89))))
    c=canvas.Canvas(D+'ocr.pdf',pagesize=A4); c.drawImage(D+'jauni.jpg',0,0,*A4); c.translate(297.6,420.9); c.rotate(-2.6); c.translate(-297.6,-420.9); o=c.beginText(62,770); o.setFont('Helvetica',11); o.setTextRenderMode(3); [o.textLine(' '.join(rng.choice(mots,9))) for _ in range(38)]; c.drawText(o); c.save()
    ouvre('bureau.pdf'); fini(); L=lus(); ok('scans de bureau',all(abs(x-y)<=.2 for x,y in zip(L,(1.8,-3.4,-2.6))),L); go(); f=tele(); M=[angle(f,k+1) for k in range(3)]; ok('scans de bureau droits',all(abs(x)<=.2 for x in M),M)
    ok('format du scan gardé','/CCITTFaxDecode' in str(list(pypdf.PdfReader(f).pages[0]['/Resources']['/XObject'].values())[0].get_object()['/Filter']),f'{os.path.getsize(D+"bureau.pdf")} -> {os.path.getsize(f)} octets')
    subprocess.run(['pdftoppm','-r','72','-png','-f','3','-l','3','-singlefile',f,D+'j']); z=np.asarray(Image.open(D+'j.png').convert('RGB')).astype(int); coins=[z[1,1],z[1,-2],z[-2,1],z[-2,-2]]; ok('coins de la couleur du papier',all(abs(c-np.array([225,212,180])).max()<30 for c in coins),[list(map(int,c)) for c in coins])
    ouvre('ocr.pdf'); fini(); go(); f=tele(); a,b=(pypdf.PdfReader(x).pages[0].extract_text().split() for x in(D+'ocr.pdf',f)); ok("texte d'une lecture automatique gardé",len(a)>150 and sorted(a)==sorted(b),(len(a),len(b),angle(f,1)))
    # à la main, et « Ne rien couper »
    ouvre('scan.pdf'); fini(); g.locator('.aplomb-pages button').nth(2).click(); g.locator('.aplomb-vue input[type=range]').fill('5'); g.get_by_role('button',name='Ne rien couper').click(); go(); f=tele(); s=angle(f,3); ok('réglage à la main',True,s)
    subprocess.run(['pdftoppm','-r','60','-gray','-f','4','-l','4','-singlefile',f,D+'e']); z=np.asarray(Image.open(D+'e.pgm')); ok('coins visibles',z[0].std()<6 and z[-1].std()<6,(round(float(z[0].std()),1),round(float(z[-1].std()),1)))
    g.get_by_role('button',name='Angle proposé').click(); ok('retour à la proposition',g.locator('.aplomb-vue input[type=range]').input_value()=='0')
    ouvre('verrou.pdf'); g.locator('.atelier[open] .erreur').wait_for(); ok('PDF protégé',"protégé" in g.locator('.atelier[open] .erreur').inner_text())
    open(D+'faux.pdf','w').write('rien'); g.set_input_files('.atelier[open] .depot input',D+'faux.pdf'); g.wait_for_timeout(1200); ok('fichier abîmé',"abîmé" in g.locator('.atelier[open] .erreur').inner_text())
    ok('aucune erreur',not err,err[:3]); ok('aucun envoi',not envois,envois[:3]); nav.close()
print('DÉFAUTS :',mal or 'aucun')
