"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useMemo, useState } from "react";
import { l } from "@/data/langue";
import { outils } from "@/data/outils";
import { etats, publics, valeur, votable, type Etat, type Suggestion } from "@/data/suggestions";
import { charger, panne, suivre, useBoite, voter, type Suivi } from "@/lib/magasin";
import Etoiles from "./Etoiles";
import Icone from "./Icones";
import { useGestes } from "./Plateforme";
import Pouces from "./Pouces";
import { useReglages } from "./Reglages";

export const quand = (j: string, langue: string) => new Intl.DateTimeFormat(langue === "fr" ? "fr-FR" : "en-GB", { day: "numeric", month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(j));

export function Objet({ s }: { s: Suggestion }) {
  const { t } = useReglages(), o = outils.find((x) => x.id === s.outil);
  return <p className="objet">{o ? <><Icone n={o.icone} taille={18} />{t(o.nom)}</> : <><Icone n="plus" taille={18} />{t(l("Nouvel outil", "New tool"))}</>}</p>;
}
export const Auteur = ({ s }: { s: Suggestion }) => { const { t, langue } = useReglages(); return <p className="auteur">{s.anonyme ? t(l("Anonyme", "Anonymous")) : `${s.nom}${s.service ? `, ${s.service}` : ""}`} <span>{quand(s.jour, langue)}</span></p>; };
const pas: Partial<Record<Etat, number>> = { vote: 1, retenue: 2, encours: 3, livree: 4 };
/** L'état, avec le chemin parcouru sur les quatre étapes. */
export const Badge = ({ e }: { e: Etat }) => { const { t } = useReglages(), n = pas[e]; return <span className={`etat ${e}`}>{n && <span className="chemin" aria-hidden="true">{[1, 2, 3, 4].map((i) => <i key={i} className={i <= n ? "oui" : ""} />)}</span>}{t(etats[e])}</span>; };

function Carte({ s, vote }: { s: Suggestion; vote: number }) {
  const { t } = useReglages(), peut = votable(s.etat), [rate, setRate] = useState("");
  const donner = (sens: 1 | -1) => { setRate(""); voter(s.id, sens).catch((x) => setRate(t(panne(x)))); };
  return (
    <m.li layout="position" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ layout: { type: "spring", stiffness: 260, damping: 32 }, duration: 0.25 }} className="idee">
      <Etoiles haut={s.haut} bas={s.bas} />
      <div className="idee-corps">
        <div className="idee-haut"><Objet s={s} /><Badge e={s.etat} /></div>
        <h2>{s.titre}</h2><p className="carte-texte">{s.texte}</p>
        <Auteur s={s} />{s.modifiee && <p className="info petit">{t(l("Texte modifié par l'administrateur", "Text edited by the administrator"))}</p>}
        {s.reponse && <p className="reponse"><b>{t(l("Réponse", "Reply"))}</b>{s.reponse}</p>}
        <p className="erreur" role="status">{rate}</p>
      </div>
      <Pouces haut={s.haut} bas={s.bas} vote={vote} peut={peut} donner={donner} />
    </m.li>
  );
}

type Tri = "note" | "date" | "votes";
export default function Suggestions() {
  const { t } = useReglages(), { proposer } = useGestes(), { liste, votes, etat: chargement } = useBoite(), [tri, setTri] = useState<Tri>("note"), [etat, setEtat] = useState<Etat | "">(""), [outil, setOutil] = useState(""), [suivi, setSuivi] = useState(""), [vu, setVu] = useState<Suivi | null | "rien">(null), [rate, setRate] = useState("");
  useEffect(() => { charger(); }, []);
  const chercher = async (e: React.FormEvent) => { e.preventDefault(); setRate(""); setVu(null); if (!suivi.trim()) return; try { setVu((await suivre(suivi)) ?? "rien"); } catch (x) { setRate(t(panne(x))); } };
  const vues = useMemo(() => liste.filter((s) => publics.includes(s.etat) && (!etat || s.etat === etat) && (!outil || (outil === "nouveau" ? s.genre === "creer" : s.outil === outil))).sort((a, b) => (tri === "note" && valeur(b.haut, b.bas) - valeur(a.haut, a.bas)) || (tri === "votes" && b.haut + b.bas - a.haut - a.bas) || b.jour.localeCompare(a.jour) || b.haut + b.bas - a.haut - a.bas), [liste, etat, outil, tri]);
  const choix: [Tri, string][] = [["note", t(l("Mieux notées", "Top rated"))], ["date", t(l("Récentes", "Newest"))], ["votes", t(l("Plus votées", "Most votes"))]];
  return (
    <div className="idees">
      <div className="idees-tete"><h1>{t(l("Vos idées pour la plateforme", "Your ideas for the platform"))}</h1><button type="button" className="bouton plein" onClick={() => proposer()}><Icone n="plus" />{t(l("Proposer une idée", "Suggest an idea"))}</button></div>
      <div className="tri">
        <div className="segments" role="group" aria-label={t(l("Trier", "Sort"))}>{choix.map(([k, n]) => <button key={k} type="button" aria-pressed={tri === k} onClick={() => setTri(k)}>{n}</button>)}</div>
        <label className="champ"><span className="masque">{t(l("État", "Status"))}</span><select value={etat} onChange={(e) => setEtat(e.target.value as Etat | "")}><option value="">{t(l("Tous les états", "All statuses"))}</option>{publics.map((e) => <option key={e} value={e}>{t(etats[e])}</option>)}</select></label>
        <label className="champ"><span className="masque">{t(l("Outil", "Tool"))}</span><select value={outil} onChange={(e) => setOutil(e.target.value)}><option value="">{t(l("Tous les outils", "All tools"))}</option><option value="nouveau">{t(l("Nouveaux outils", "New tools"))}</option>{outils.map((o) => <option key={o.id} value={o.id}>{t(o.nom)}</option>)}</select></label>
      </div>
      <div className="idees-corps">
        <ul className="idees-liste"><AnimatePresence initial={false}>{vues.map((s) => <Carte key={s.id} s={s} vote={votes[s.id] ?? 0} />)}</AnimatePresence>{!vues.length && <li className="rien">{chargement === "attente" ? t(l("Chargement…", "Loading…")) : chargement === "panne" ? <>{t(l("Les suggestions ne répondent pas pour le moment. Les outils, eux, fonctionnent.", "Suggestions are not responding right now. The tools still work."))} <button type="button" className="lien-bouton" onClick={() => charger()}>{t(l("Réessayer", "Try again"))}</button></> : liste.length ? t(l("Aucune demande avec ces filtres.", "No request with these filters.")) : t(l("Aucune demande pour l'instant. La première peut être la vôtre.", "No request yet. The first one could be yours."))}</li>}</ul>
        <aside>
          <section><h2>{t(l("Suivre ma demande", "Track my request"))}</h2>
            <form onSubmit={chercher}><label className="champ"><span>{t(l("Numéro de suivi", "Tracking number"))}</span><input value={suivi} onChange={(e) => setSuivi(e.target.value)} placeholder="CT-XXXX-XXX" autoCapitalize="characters" autoComplete="off" spellCheck={false} /></label><button type="submit" className="bouton petit">{t(l("Voir l'état", "See the status"))}</button></form>
            <div role="status">{rate && <p className="erreur">{rate}</p>}{vu === "rien" ? <p className="erreur">{t(l("Aucune demande avec ce numéro. Vérifiez les lettres et les chiffres.", "No request with this number. Check the letters and digits."))}</p> : vu && <div className="suivi-vu"><Badge e={vu.etat} /><b>{vu.titre}</b><p>{vu.reponse || t(l("Pas encore de réponse.", "No reply yet."))}</p></div>}</div></section>
          <section><h2>{t(l("Comment marchent les étoiles", "How stars work"))}</h2><p>{t(l("Plus une demande reçoit de pouces levés, plus elle gagne d'étoiles. Elle est notée à partir de trois votes.", "The more thumbs up a request gets, the more stars it earns. It is rated from three votes on."))}</p><p>{t(l("Un vote par personne et par demande. Touchez le même pouce pour retirer le vôtre.", "One vote per person and per request. Tap the same thumb to remove yours."))}</p></section>
        </aside>
      </div>
    </div>
  );
}
