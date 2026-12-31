# La page « En direct » en vrai, service et base compris. Sur une base d'essai seulement : il y écrit et efface des comptes.
# Usage : python3 tests/statistiques.py http://localhost
import json,subprocess,sys,time,urllib.request,urllib.error,uuid
from reportlab.pdfgen import canvas
from playwright.sync_api import sync_playwright
U=sys.argv[1] if len(sys.argv)>1 else 'http://localhost'; mal=[]
def ok(n,v,d=''): print('ok ' if v else 'NON',n,d); v or mal.append(n)
def api(c,x=None,o=U):
    r=urllib.request.Request(f'{U}/api/{c}',data=None if x is None else json.dumps(x).encode(),headers={**({'Origin':o} if o else {}),**({'Content-Type':'application/json'} if x is not None else {})})
    try:
        with urllib.request.urlopen(r) as s: return s.status,json.loads(s.read())
    except urllib.error.HTTPError as e: return e.code,None
sql=lambda q:subprocess.run(['sudo','-u','boite_a_outils','psql','-XtAq','boite_a_outils','-c',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
sql("truncate suggestions, votes, ouvertures, documents restart identity cascade"); time.sleep(2.2); s,d=api('statistiques'); ok('base vide : la page répond',s==200 and d['usages']==[] and len(d['jours'])==30 and d['depuis'] is None)
sql("insert into ouvertures values (current_date-3,'fusion',40),(current_date-20,'qr',60),(current_date-40,'texte',900)"); sql("insert into suggestions (numero,genre,titre,texte,publier,anonyme,etat) values ('CT-A','creer','Idée publiée fictive','Un texte assez long pour passer.',true,true,'vote'),('CT-B','creer','Idée privée fictive','Un texte assez long pour passer.',false,true,'relire')")
ok('présence refusée depuis un autre site ou sans numéro',api('presence',{'id':str(uuid.uuid4())},o='https://exemple.com')[0]==403 and api('presence',{'id':'moi'})[0]==400); ok('outil inconnu refusé',api('documents',{'outil':'inconnu'})[0]==400)
a,b=str(uuid.uuid4()),str(uuid.uuid4()); n0=api('presence',{'id':a})[1]['enligne']; api('presence',{'id':a}); ok('le même appareil ne compte qu\'une fois, un autre s\'ajoute',api('presence',{'id':a})[1]['enligne']==n0 and api('presence',{'id':b})[1]['enligne']==n0+1)
time.sleep(2.2); d=api('statistiques')[1]; u={x['outil']:x for x in d['usages']}; ok('périodes',u['fusion']['semaine']==40 and u['fusion']['jour']==0 and u['qr']['semaine']==0 and u['qr']['mois']==60 and 'texte' not in u,u); ok('seules les idées publiées sont comptées',d['idees']==1); ok('rien de personnel dans la réponse',a not in json.dumps(d) and 'fictive' not in json.dumps(d) and set(d)=={'usages','jours','documents','idees','votes','livrees','depuis','enligne','heure','recents','maintenant'},sorted(d))
c=canvas.Canvas('/tmp/st-a.pdf'); c.drawString(50,700,'fictif'); c.save()
with sync_playwright() as p:
    n=p.chromium.launch(); g=n.new_page(viewport={'width':1280,'height':900}); E=[]; g.on('pageerror',lambda e:E.append(str(e))); g.on('console',lambda m:m.type=='error' and E.append(m.text)); g.goto(U+'/en-direct'); g.wait_for_timeout(2500); T=g.inner_text('main'); ok('page : classement sur 30 jours',g.locator('.palmares ol .nom').all_inner_texts()==['Créateur de QR code','Fusionner des PDF']); g.get_by_role('button',name='7 jours').click(); g.wait_for_timeout(900); ok('page : classement sur 7 jours',g.locator('.palmares ol .nom').all_inner_texts()==['Fusionner des PDF']); g.get_by_role('button',name="Aujourd'hui").click(); g.wait_for_timeout(700); ok("page : aujourd'hui vide, expliqué",'Aucun outil ouvert' in g.inner_text('.palmares')); ok('page : points en ligne',g.locator('.astre').count()==api('statistiques')[1]['enligne'],g.locator('.astre').count())
    h=n.new_context().new_page(); h.goto(U+'/#extraire'); h.locator('.atelier[open] .depot input').set_input_files('/tmp/st-a.pdf'); h.wait_for_timeout(700); h.locator('.atelier[open] .champ input').first.fill('1'); h.locator('.atelier[open] .bouton.plein').last.click(); r=h.locator('.atelier[open] .resultat a'); r.wait_for()
    X=[]; h.on('request',lambda q:q.method=='POST' and X.append((q.url,q.post_data)))
    with h.expect_download(): r.click()
    with h.expect_download(): r.click()
    h.wait_for_timeout(500); ok('document compté une fois, sans rien d\'autre que l\'outil',sql("select outil||n from documents")=='extraire1' and [q for q in X if 'documents' in q[0]]==[(U+'/api/documents','{"outil":"extraire"}')],X)
    g.wait_for_timeout(8000); ok('en direct : l\'ouverture et le deuxième appareil apparaissent sans recharger','Extraire des pages' in g.inner_text('.fil-direct') and 'Extraire des pages' in g.inner_text('.legende'),g.inner_text('.en-ligne').replace('\n',' '))
    v1=h.evaluate("localStorage.getItem('ct-direct')"); h.reload(); h.wait_for_timeout(500); ok('numéro gardé pour la journée',h.evaluate("localStorage.getItem('ct-direct')")==v1); h.evaluate("localStorage.setItem('ct-direct',JSON.stringify({j:'2020-01-01',id:'vieux'}))"); h.reload(); h.wait_for_timeout(500); ok('numéro changé chaque jour','vieux' not in h.evaluate("localStorage.getItem('ct-direct')"))
    ok('aucune erreur',not E,E[:3])
    g.route('**/api/statistiques',lambda r:r.abort()); g.wait_for_timeout(6500); ok('coupure expliquée, chiffres gardés','Connexion interrompue' in g.inner_text('main') and g.locator('.barres').count()==1); n.close()
if '--long' in sys.argv: time.sleep(75); ok('oublié après 70 secondes',api('statistiques')[1]['enligne']==0,api('statistiques')[1]['enligne'])
print('\nÉCHECS',len(mal),mal); sys.exit(bool(mal))
