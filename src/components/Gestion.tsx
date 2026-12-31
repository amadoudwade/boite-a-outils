"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { l, type L } from "@/data/langue";
import { outils, type IdOutil } from "@/data/outils";
import { essai } from "@/data/pages";
import { etats, publics, type Etat, type Suggestion } from "@/data/suggestions";
import { demanderCode, entrer, etatsGestion, panne, presence, Refus, regler, sortir, supprimer, tableau, type Reglage, type Tableau } from "@/lib/magasin";
import Etoiles from "./Etoiles";
import Icone from "./Icones";
import { useReglages } from "./Reglages";
import { Auteur, Badge, Objet } from "./Suggestions";

/** L'entrée : une adresse autorisée, puis le code reçu par mail. */
function Entree({ ouvrir, repos }: { ouvrir: () => void; repos: boolean }) {
  const { t } = useReglages(), [mail, setMail] = useState(""), [demande, setDemande] = useState(""), [code, setCode] = useState(""), [enc, setEnc] = useState(false), [rate, setRate] = useState<L | null>(null);
  const faire = async (f: () => Promise<void>, non: L) => { if (enc) return; setEnc(true); setRate(null); try { await f(); } catch (e) { setRate(e instanceof Refus && (e.code === 403 || e.code === 400) ? non : panne(e)); } finally { setEnc(false); } };
  return (
    <div className="idees entree"><h1>{t(l("Gestion des suggestions", "Managing suggestions"))}</h1>
      {repos && !demande && <p role="status"><b>{t(l("Vous avez été déconnecté après 8 heures sans activité.", "You were signed out after 8 hours without activity."))}</b></p>}
      {!demande ? (
        <form onSubmit={(e) => { e.preventDefault(); faire(async () => setDemande(await demanderCode(mail)), l("Écrivez une adresse e-mail.", "Write an email address.")); }}>
          <p>{t(l("Page réservée aux administrateurs. Un code de connexion arrive par mail.", "For administrators only. A sign-in code arrives by email."))}</p>
          <label className="champ"><span>{t(l("Adresse e-mail", "Email address"))}</span><input type="email" required maxLength={200} autoComplete="email" value={mail} onChange={(e) => setMail(e.target.value)} /></label>
          <button type="submit" className="bouton plein" aria-disabled={enc}>{t(l("Recevoir un code", "Get a code"))}</button>
        </form>
      ) : (
        <form onSubmit={(e) => { e.preventDefault(); faire(async () => { await entrer(demande, code); ouvrir(); }, l("Ce code n'est pas le bon, ou il n'est plus valable.", "This code is wrong or no longer valid.")); }}>
          <p>{t(l(`Si ${mail.trim()} est autorisée, un code de 8 chiffres vient de partir. Il est valable 10 minutes.`, `If ${mail.trim()} is authorised, an 8-digit code has just been sent. It is valid for 10 minutes.`))}</p>
          <label className="champ"><span>{t(l("Code reçu", "Code received"))}</span><input autoFocus required inputMode="numeric" autoComplete="one-time-code" maxLength={12} value={code} onChange={(e) => setCode(e.target.value)} /></label>
          <div className="actions"><button type="submit" className="bouton plein" aria-disabled={enc}>{t(l("Entrer", "Sign in"))}</button><button type="button" className="bouton" onClick={() => { setDemande(""); setCode(""); setRate(null); }}>{t(l("Demander un autre code", "Get another code"))}</button></div>
        </form>
      )}
      <p className="erreur" role="alert">{rate && t(rate)}</p>
    </div>
  );
}

function Fiche({ s, changer, retirer }: { s: Suggestion; changer: (x: Reglage) => Promise<boolean>; retirer: () => Promise<boolean> }) {
  const { t } = useReglages(), [rep, setRep] = useState(s.reponse), [edite, setEdite] = useState(false), [titre, setTitre] = useState(s.titre), [texte, setTexte] = useState(s.texte), [sur, setSur] = useState(false), [fait, setFait] = useState("");
  const neuve = s.etat === "relire", choix = etatsGestion.filter((e) => s.publier || !publics.includes(e)), juste = titre.trim().length >= 5 && texte.trim().length >= 20;
  const dire = async (p: Promise<boolean>, x: L) => { if (!(await p)) return; setFait(t(x)); setTimeout(() => setFait(""), 2500); };
  return (
    <li className="carte">
      <div className="carte-haut"><Objet s={s} /><Badge e={s.etat} /></div>
      {edite ? <><label className="champ large"><span>{t(l("Titre", "Title"))}</span><input value={titre} maxLength={80} onChange={(e) => setTitre(e.target.value)} /></label><label className="champ large"><span>{t(l("Description", "Description"))}</span><textarea rows={4} value={texte} maxLength={1500} onChange={(e) => setTexte(e.target.value)} /></label><div className="actions"><button type="button" className="bouton petit plein" disabled={!juste} onClick={async () => { if ((titre === s.titre && texte === s.texte) || (await changer({ titre, texte }))) setEdite(false); }}>{t(l("Garder la correction", "Keep the correction"))}</button><button type="button" className="bouton petit" onClick={() => { setTitre(s.titre); setTexte(s.texte); setEdite(false); }}>{t(l("Annuler", "Cancel"))}</button></div></>
        : <><h3>{s.titre}</h3><p className="carte-texte">{s.texte}</p></>}
      <Auteur s={s} />{s.numero && <p className="info petit">{t(l("Suivi", "Tracking"))} {s.numero}</p>}{!s.publier && <p className="info petit">{t(l("L'auteur ne souhaite pas la publier.", "The author does not want it published."))}</p>}
      <label className="champ large"><span>{neuve ? t(l("Réponse à l'auteur, ou motif du refus", "Reply to the author, or reason for refusing")) : t(l("Réponse", "Reply"))}</span><textarea rows={2} value={rep} maxLength={600} onChange={(e) => setRep(e.target.value)} /></label>
      <div className="actions">
        {neuve ? <>
          {s.publier && <button type="button" className="bouton petit plein" onClick={() => changer({ etat: "vote", reponse: rep.trim() })}>{t(l("Publier", "Publish"))}</button>}
          <button type="button" className={`bouton petit ${s.publier ? "" : "plein"}`} disabled={!rep.trim()} onClick={() => changer({ etat: "privee", reponse: rep.trim() })}>{s.publier ? t(l("Ne pas publier", "Do not publish")) : t(l("Répondre", "Reply"))}</button>
        </> : <>
          <button type="button" className="bouton petit plein" disabled={rep.trim() === s.reponse} onClick={() => dire(changer({ reponse: rep.trim() }), l("Réponse enregistrée", "Reply saved"))}>{t(l("Enregistrer la réponse", "Save the reply"))}</button>
          <label className="champ etat-choix"><span className="masque">{t(l("État", "Status"))}</span><select value={s.etat} onChange={(e) => changer({ etat: e.target.value as Etat })}>{choix.map((e) => <option key={e} value={e}>{t(etats[e])}</option>)}</select></label>
        </>}
        {!edite && <button type="button" className="bouton petit" onClick={() => setEdite(true)}>{t(l("Corriger le texte", "Correct the text"))}</button>}
        {!s.anonyme && <button type="button" className="bouton petit" onClick={() => changer({ sansNom: true })}>{t(l("Retirer le nom", "Remove the name"))}</button>}
        {sur ? <><button type="button" className="bouton petit danger" onClick={retirer}>{t(l("Oui, supprimer", "Yes, delete"))}</button><button type="button" className="bouton petit" onClick={() => setSur(false)}>{t(l("Non", "No"))}</button></> : <button type="button" className="bouton petit" onClick={() => setSur(true)}>{t(l("Supprimer", "Delete"))}</button>}
        <span role="status" className="info petit">{fait}</span>
      </div>
      {!neuve && <Etoiles haut={s.haut} bas={s.bas} />}
    </li>
  );
}

/** « Se déconnecter » se range dans la barre du haut, avec la langue et le mode : il reste à portée même en bas de la liste. */
function Quitter({ sortie }: { sortie: () => void }) {
  const { t } = useReglages(), [ou, setOu] = useState<Element | null>(null); useEffect(() => setOu(document.querySelector(".reglages-page")), []);
  return ou && createPortal(<button type="button" className="quitter" onClick={async () => { try { await sortir(); } catch { /* déjà sorti */ } sortie(); }}><Icone n="sortie" /><span>{t(l("Se déconnecter", "Sign out"))}</span></button>, ou);
}

/** Huit heures sans activité : la page se ferme d'elle-même. Le service décide, ainsi un autre onglet encore actif garde la session ouverte. */
function useRepos(ouverte: boolean, fermer: () => void) {
  const f = useRef(fermer); f.current = fermer;
  useEffect(() => {
    if (!ouverte || essai) return; let actif = false, fin = Date.now() + 8 * 3600e3, dernier = Date.now(), enc = false;
    const voir = async () => { const passe = Date.now() >= fin; if (enc || (!actif && !passe)) return; enc = true; const a = actif && !passe; actif = false; try { fin = Date.now() + 1000 * (await presence(a)); dernier = Date.now(); } catch (e) { if (e instanceof Refus && e.code === 401) f.current(); else if (Date.now() >= fin) f.current(); else actif ||= a; } enc = false; };
    const geste = () => { actif = true; if (Date.now() - dernier > 5 * 60e3 || Date.now() >= fin) voir(); }, vu = () => { if (document.visibilityState === "visible") voir(); }, h = setInterval(() => { if (Date.now() - dernier > 60e3) voir(); }, 60e3), G = ["pointerdown", "pointermove", "keydown", "wheel", "touchmove"]; for (const g of G) addEventListener(g, geste, { passive: true }); document.addEventListener("visibilitychange", vu);
    return () => { clearInterval(h); for (const g of G) removeEventListener(g, geste); document.removeEventListener("visibilitychange", vu); };
  }, [ouverte]);
}

export default function Gestion() {
  const { t } = useReglages(), [T, setT] = useState<Tableau | null | "attente" | "panne">("attente"), [rate, setRate] = useState<L | null>(null), [repos, setRepos] = useState(false);
  const lire = useCallback(async () => { try { setT(await tableau()); } catch { setT("panne"); } }, []);
  useEffect(() => { lire(); }, [lire]);
  useRepos(typeof T === "object" && T !== null, () => { setRepos(true); setT(null); });
  if (T === null) return <Entree ouvrir={() => { setRepos(false); lire(); }} repos={repos} />;
  if (T === "attente" || T === "panne") return <div className="idees entree"><h1>{t(l("Gestion des suggestions", "Managing suggestions"))}</h1><p role="status">{T === "attente" ? t(l("Chargement…", "Loading…")) : <>{t(l("Le service des suggestions ne répond pas.", "The suggestions service is not responding."))} <button type="button" className="lien-bouton" onClick={lire}>{t(l("Réessayer", "Try again"))}</button></>}</p></div>;
  /** Vrai si le changement est enregistré. Si la connexion a expiré, on revient à l'entrée. */
  const tenter = async (f: () => Promise<Suggestion[]>) => { setRate(null); try { const liste = await f(); setT({ ...T, liste }); return true; } catch (e) { if (e instanceof Refus && e.code === 401) { setRepos(true); setT(null); } else setRate(panne(e)); return false; } };
  const neuves = T.liste.filter((s) => s.etat === "relire"), reste = T.liste.filter((s) => s.etat !== "relire"), usage = (Object.entries(T.ouvertures) as [IdOutil, number][]).filter(([id]) => outils.some((o) => o.id === id)).sort((a, b) => b[1] - a[1]).slice(0, 10), max = usage[0]?.[1] ?? 1;
  const fiche = (s: Suggestion) => <Fiche key={s.id} s={s} changer={(x) => tenter(async () => { const n = await regler(s.id, x); return T.liste.map((y) => (y.id === s.id ? n : y)); })} retirer={() => tenter(async () => { await supprimer(s.id); return T.liste.filter((y) => y.id !== s.id); })} />;
  return (
    <div className="idees">
      <div className="idees-tete"><h1>{t(l("Gestion des suggestions", "Managing suggestions"))}</h1>{!essai && <Quitter sortie={() => { setRepos(false); setT(null); }} />}</div>
      <p className="erreur" role="alert">{rate && t(rate)}</p>
      <div className="idees-corps">
        <div>
          <h2 className="groupe">{t(l(`À relire : ${neuves.length}`, `To review: ${neuves.length}`))}</h2>
          <ul className="cartes">{neuves.map(fiche)}{!neuves.length && <li className="rien">{t(l("Tout est relu.", "Everything is reviewed."))}</li>}</ul>
          <h2 className="groupe">{t(l(`Déjà relues : ${reste.length}`, `Already reviewed: ${reste.length}`))}</h2>
          <ul className="cartes">{reste.map(fiche)}</ul>
        </div>
        <aside><section><h2>{t(l("Outils les plus ouverts", "Most opened tools"))}</h2><p>{t(l("Ces 30 derniers jours. Aucun nom n'est compté.", "Over the last 30 days. No names are counted."))}</p>{usage.length ? <ul className="usage">{usage.map(([id, n]) => <li key={id}><span>{t(outils.find((o) => o.id === id)!.nom)}</span><b>{n}</b><i style={{ width: `${(n / max) * 100}%` }} /></li>)}</ul> : <p>{t(l("Aucune ouverture pour l'instant.", "Nothing opened yet."))}</p>}</section></aside>
      </div>
    </div>
  );
}
