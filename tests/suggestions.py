# L'espace Suggestions en vrai, service et base compris. Sur une base d'essai seulement : il y écrit et supprime des demandes.
# Usage : python3 tests/suggestions.py http://localhost /chemin/du/journal-du-service
import json,os,re,subprocess,sys,urllib.request,urllib.error
from playwright.sync_api import sync_playwright
U=sys.argv[1]; J=sys.argv[2]; AXE=open(os.environ.get('AXE','/tmp/outil/node_modules/axe-core/axe.min.js')).read(); mal=[]
def ok(n,v): print('ok ' if v else 'NON',n); v or mal.append(n)
def api(c,x=None,o=U,ct='application/json',k=None):
    r=urllib.request.Request(f'{U}/api/{c}',data=None if x is None else (x if isinstance(x,bytes) else json.dumps(x).encode()),headers={**({'Origin':o} if o else {}),**({'Content-Type':ct} if x is not None else {}),**({'Cookie':k} if k else {})})
    try:
        with urllib.request.urlopen(r) as s: return s.status,json.loads(s.read())
    except urllib.error.HTTPError as e: return e.code,None
sql=lambda q:subprocess.run(['sudo','-u','boite_a_outils','psql','-XtAq','boite_a_outils','-c',q],capture_output=True,text=True,cwd='/tmp').stdout.strip()
sql('truncate suggestions, votes, ouvertures, documents, codes, sessions restart identity cascade')
V='00000000-0000-4000-8000-00000000000%d'; D={'genre':'creer','outil':'','titre':'Demande par le service','texte':'Un texte assez long pour être accepté.','publier':True,'anonyme':True}
ok('autre site refusé',api('suggestions',D,o='https://exemple.com')[0]==403 and api('suggestions',D,o=None)[0]==403)
ok('format refusé',api('suggestions',D,ct='text/plain')[0]==403 and api('suggestions',b'{pas du json')[0]==400)
ok('champs refusés',all(api('suggestions',{**D,**x})[0]==400 for x in ({'titre':'abc'},{'texte':'court'},{'genre':'x'},{'genre':'ameliorer','outil':'inconnu'},{'titre':['a']},{'anonyme':False,'nom':''})))
ok('trop gros refusé',api('suggestions',{**D,'texte':'x'*14000})[0] in(400,413)); ok('gestion fermée',api('gestion')[0]==401 and api('gestion/regler',{'id':1,'etat':'vote'})[0]==401 and api('gestion/supprimer',{'id':1})[0]==401)
ok('vote injecté refusé',api('votes',{'id':"1; drop table votes",'sens':1,'votant':V%1})[0]==400)
api('suggestions',{**D,'nom':'NomSecret','service':'ServiceSecret'}); ok('nom ignoré si anonyme',sql("select count(*) from suggestions where nom <> '' or service <> ''")=='0')
ok('la base refuse un nom anonyme',subprocess.run(['sudo','-u','boite_a_outils','psql','-XtAq','boite_a_outils','-c',"update suggestions set nom='X'"],capture_output=True,cwd='/tmp').returncode!=0)
ok('robot ignoré',api('suggestions',{**D,'piege':'x'})[0]==200 and sql('select count(*) from suggestions')=='1'); ok('demande non relue invisible',api('suggestions')[1]['liste']==[] and api('votes',{'id':1,'sens':1,'votant':V%1})[0]==404)
sql('truncate suggestions restart identity cascade')
with sync_playwright() as p:
    b=p.chromium.launch(); err=[]
    def page(mode='light',w=1280):
        c=b.new_context(viewport={'width':w,'height':900},color_scheme=mode); g=c.new_page(); g.on('pageerror',lambda e:err.append(str(e)[:200])); return g
    def axe(g,n): g.wait_for_timeout(500); g.evaluate(AXE); r=g.evaluate("()=>axe.run(document,{runOnly:['wcag2a','wcag2aa','wcag21a','wcag21aa','wcag22aa','best-practice']})")['violations']; ok('axe '+n+' '+str([(x['id'],x['nodes'][0]['target']) for x in r]),not r); d=g.evaluate("()=>document.documentElement.scrollWidth-innerWidth"); ok('débordement '+n,d<=0)
    g=page(); g.goto(U+'/suggestions'); g.wait_for_selector('.rien'); ok('liste vide : '+g.inner_text('.rien'),'première' in g.inner_text('.rien'))
    def proposer(titre,texte,signe,publier=True):
        g.goto(U+'/suggestions'); g.click('.idees-tete .bouton'); g.check('.proposer input[value=creer]'); g.fill('.proposer .champ.large input',titre); g.fill('.proposer textarea',texte); g.check('.proposer input[value=nom]'); g.fill('.proposer .paire input >> nth=0','Awa Exemple'); g.fill('.proposer .paire input >> nth=1','Logistique')
        if signe=='anonyme': g.check('.proposer input[value=anonyme]')
        if not publier: g.uncheck('.proposer .coche input')
        with g.expect_request('**/api/suggestions') as r: g.click('.proposer form button[type=submit]')
        g.wait_for_selector('.numero'); return g.inner_text('.numero'),r.value.post_data
    n1,e1=proposer('Demande signée','Je signe cette demande avec mon nom.','nom'); n2,e2=proposer('Demande anonyme','Je préfère rester anonyme pour celle-ci.','anonyme'); n3,_=proposer('<img src=x onerror=alert(1)>','<script>alert(2)</script> ne doit pas partir publiquement','anonyme',False)
    ok('nom envoyé si signé','Awa' in e1); ok('nom absent de l\'envoi anonyme','Awa' not in e2 and 'Logistique' not in e2 and '"nom"' not in e2)
    ok('nom absent de la base',sql("select nom||service from suggestions where titre='Demande anonyme'")=='')
    g.goto(U+'/suggestions'); g.fill('aside input',n2.lower().replace('-',' ')); g.click('aside form button'); g.wait_for_selector('.suivi-vu'); ok('suivi : '+g.inner_text('.suivi-vu').replace('\n',' | '),'À relire' in g.inner_text('.suivi-vu')); g.fill('aside input','CT-0000-000'); g.click('aside form button'); g.wait_for_selector('aside .erreur'); ok('suivi inconnu',True)
    # gestion
    a=page('dark'); a.goto(U+'/admin'); a.wait_for_selector('.entree form'); axe(a,'entrée')
    a.fill('.entree input','quelquun@exemple.com'); a.click('.entree button'); a.wait_for_selector('.entree input[inputmode=numeric]'); ok('adresse inconnue : même réponse, aucun mail','quelquun' not in open(J).read()); a.get_by_role('button',name='Demander un autre code').click()
    a.fill('.entree input','Admin@exemple.sn'); a.click('.entree button'); a.wait_for_selector('.entree input[inputmode=numeric]'); a.wait_for_timeout(300); code=re.findall(r'(\d{4} \d{4}) : votre code',open(J).read())[-1]
    a.fill('.entree input','0000 0000'); a.click('.entree button[type=submit]'); a.wait_for_function("()=>document.querySelector('.entree > .erreur').textContent"); ok('mauvais code refusé',a.locator('.entree').count()==1); a.fill('.entree input',code); a.click('.entree button[type=submit]'); a.wait_for_selector('.groupe'); ok('entrée avec le code',True)
    k=[x for x in a.context.cookies() if x['name']=='ct_gestion'][0]; ok('cookie protégé',k['httpOnly'] and k['secure'] and k['sameSite']=='Strict' and a.evaluate('()=>document.cookie')==''); ok('jeton absent de la base',sql(f"select count(*) from sessions where empreinte='{k['value']}'")=='0')
    axe(a,'gestion'); ok('code injecté affiché comme du texte',a.locator('.carte img').count()==0 and a.locator('.carte h3',has_text='<img').count()==1)
    F=lambda x:a.locator('.carte',has_text=x); ok('non publiable',F('<img').get_by_role('button',name='Publier',exact=True).count()==0)
    for x in('Demande signée','Demande anonyme'): F(x).get_by_role('button',name='Publier',exact=True).click(); a.wait_for_timeout(300)
    F('<img').locator('textarea').fill('Merci, nous regardons.'); F('<img').get_by_role('button',name='Répondre').click(); a.wait_for_timeout(300); ok('compteurs '+str(a.locator('.groupe').all_inner_texts()),'0' in a.locator('.groupe').first.inner_text())
    ck=f"ct_gestion={k['value']}"; i3=sql("select id from suggestions where not publier"); ok('publication forcée refusée',api('gestion/regler',{'id':int(i3),'etat':'vote'},k=ck)[0]==409)
    F('Demande signée').get_by_role('button',name='Corriger le texte').click(); a.locator('.carte input:not([type])').first.fill('Demande signée, corrigée'); a.get_by_role('button',name='Garder la correction').click(); a.wait_for_timeout(300)
    # votes
    L=api('suggestions')[1]['liste']; ok('le numéro de suivi n\'est pas public',all('numero' not in s for s in L) and len(L)==2)
    v=page(); v.goto(U+'/suggestions'); K=v.locator('.idee',has_text='corrigée'); K.wait_for(); ok('mention du texte modifié',K.get_by_text("Texte modifié par l'administrateur").count()==1); H=K.locator('.pouce.haut'); B=K.locator('.pouce.bas')
    H.click(); v.wait_for_timeout(300); v.wait_for_timeout(500); s1=(H.inner_text(),B.inner_text()); B.click(); v.wait_for_timeout(300); v.wait_for_timeout(500); s2=(H.inner_text(),B.inner_text()); v.reload(); K.wait_for(); s3=(H.inner_text(),B.inner_text(),B.get_attribute('aria-pressed')); B.click(); v.wait_for_timeout(300); v.wait_for_timeout(500); s4=(H.inner_text(),B.inner_text()); ok(f'vote, changement, rechargement, retrait {s1,s2,s3,s4}',s1==('1','0') and s2==('0','1') and s3==('0','1','true') and s4==('0','0'))
    i1=int(sql("select id from suggestions where titre like '%corrigée'"))
    for q in range(1,9): api('votes',{'id':i1,'sens':1,'votant':V%q})
    api('votes',{'id':i1,'sens':1,'votant':V%1}); v.reload(); K.wait_for(); ok('8 votes, un seul par votant : '+K.locator('.etoiles-note').inner_text().replace('\n',' '),H.inner_text()=='8')
    axe(v,'suggestions'); t=page('dark',320); t.goto(U+'/en/suggestions'); t.wait_for_selector('.idee'); axe(t,'suggestions 320')
    F('corrigée').locator('select').select_option('livree'); a.wait_for_timeout(300); ok('vote fermé une fois livrée',api('votes',{'id':i1,'sens':-1,'votant':V%9})[0]==409); F('corrigée').get_by_role('button',name='Retirer le nom').click(); a.wait_for_timeout(300); ok('nom retiré',sql(f'select nom||service||anonyme from suggestions where id={i1}')=='true')
    # compteur, départ, panne
    v.goto(U+'/#fusion'); v.wait_for_timeout(500); ok('ouverture comptée',sql("select outil||n from ouvertures")=='fusion1'); F('Demande anonyme').get_by_role('button',name='Supprimer').click(); F('Demande anonyme').get_by_role('button',name='Oui, supprimer').click(); a.wait_for_timeout(300); ok('suppression',sql("select count(*) from suggestions")=='2')
    a.get_by_role('button',name='Se déconnecter').click(); a.wait_for_selector('.entree'); ok('déconnexion',api('gestion',k=ck)[0]==401)
    # huit heures sans activité
    reste=lambda:int(sql("select coalesce(max(extract(epoch from expire-now())),0)::int from sessions")); vieillir=lambda h:sql(f"update sessions set expire=expire-interval '{h} hours'"); HEURE="(()=>{const R=Date.now.bind(Date);window.PLUS=0;Date.now=()=>R()+PLUS})()"
    def rentrer(g):
        g.goto(U+'/admin'); g.fill('.entree input','admin@exemple.sn'); g.click('.entree button'); g.wait_for_selector('.entree input[inputmode=numeric]'); g.wait_for_timeout(400); g.fill('.entree input',re.findall(r'(\d{4} \d{4}) : votre code',open(J).read())[-1]); g.click('.entree button[type=submit]'); g.wait_for_selector('.groupe'); return 'ct_gestion='+[x for x in g.context.cookies() if x['name']=='ct_gestion'][0]['value']
    ok('adieu sans message de repos quand on sort soi-même','8 heures' not in a.inner_text('.entree')); a.add_init_script(HEURE); ck=rentrer(a); vieillir(7); r0=reste(); a.mouse.move(300,300); a.wait_for_timeout(500); ok('bouger la souris juste après : pas d\'appel inutile',reste()<=r0); a.evaluate('PLUS=7*3600e3'); a.mouse.move(320,340); a.wait_for_timeout(700); ok(f'après 7 h, un geste redonne 8 heures ({reste()} s)',reste()>28700 and a.locator('.groupe').count()>0)
    vieillir(7); r1=reste(); ok('regarder le temps restant ne le prolonge pas',api('gestion/presence',k=ck)[1]['reste']<=r1+1 and reste()<=r1); ok('présence refusée sans session ou depuis un autre site',api('gestion/presence')[0]==401 and api('gestion/presence',{},k=ck,o='https://exemple.com')[0]==403)
    api('gestion/regler',{'id':999,'etat':'vote'},k=ck); ok('une action prolonge aussi',reste()>28700)
    a.evaluate('PLUS=16*3600e3'); a.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); a.wait_for_timeout(700); ok('un autre onglet encore actif garde la session',a.locator('.groupe').count()>0)
    vieillir(9); a.evaluate('PLUS=40*3600e3'); a.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); a.wait_for_selector('.entree'); ok('8 h sans activité : déconnecté, et expliqué','8 heures sans activité' in a.inner_text('.entree') and api('gestion',k=ck)[0]==401 and a.locator('.quitter').count()==0)
    rentrer(a); vieillir(9); a.evaluate('PLUS=60*3600e3'); a.mouse.move(100,500); a.wait_for_selector('.entree'); ok('un geste après 8 h ne rouvre pas la session',reste()<0 or reste()==0); rentrer(a); ok('on peut se reconnecter','8 heures' not in a.inner_text('main'))
    v.route('**/api/**',lambda r:r.abort()); v.goto(U+'/suggestions'); v.wait_for_function("()=>document.querySelector('.rien')?.textContent.includes('ne répondent pas')"); v.goto(U+'/#texte'); v.wait_for_selector('.atelier[open] .atelier-corps > *'); ok('outils utilisables sans le service',True)
    R=[api('suggestions',D)[0] for _ in range(25)]; ok('frein : '+str(R.count(200))+' passent puis 429',R[-1]==429)
    log=open(J).read(); ok('journal sans nom ni texte','Awa' not in log and 'anonyme pour' not in log and '127.0.0.1' not in log); print('erreurs',err); b.close()
print('ÉCHECS',mal)
