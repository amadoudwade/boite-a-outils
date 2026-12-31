"use client";

import { useState } from "react";
import { l } from "@/data/langue";
import { outils, quais } from "@/data/outils";
import { planches } from "@/data/vitrines";
import { chercher } from "@/outils/chercher";
import * as m from "motion/react-m";
import Estrade from "./Estrade";
import Icone from "./Icones";
import { useGestes } from "./Plateforme";
import { useReglages } from "./Reglages";
import Scene from "./scenes/Scene";
import Vitrine from "./Vitrine";

const parId = new Map(outils.map((o) => [o.id, o]));

export default function Accueil() {
  const { t, langue } = useReglages(), { ouvrir, proposer } = useGestes(), [q, setQ] = useState(""), L = q.trim() ? chercher(q, langue) : null;
  return (
    <>
      <section className="devant">
        <div className="devant-texte">
          <h1>{t(l("Quel outil vous faut-il ?", "Which tool do you need?"))}</h1>
          <form role="search" className="cherche-outil" onSubmit={(e) => { e.preventDefault(); if (L?.[0]) ouvrir(L[0], null); }}>
            <Icone n="loupe" taille={24} /><input type="search" value={q} autoComplete="off" onChange={(e) => setQ(e.target.value)} aria-label={t(l("Rechercher un outil", "Search for a tool"))} placeholder={t(l("Fusionner, signer, alléger…", "Merge, sign, compress…"))} />
          </form>
          <p>{t(l(`${outils.length} outils gratuits, sans compte.`, `${outils.length} free tools, no account.`))}</p>
        </div>
        <Estrade cherche={L ? (L[0]?.id ?? "nouveau") : null} ouvrir={ouvrir} />
      </section>
      {L ? (
        <section className="trouves" aria-live="polite">
          <h2>{L.length ? t(l(`${L.length} outil${L.length > 1 ? "s" : ""} pour « ${q.trim()} »`, `${L.length} tool${L.length > 1 ? "s" : ""} for “${q.trim()}”`)) : t(l("Aucun outil pour ces mots", "No tool for these words"))}</h2>
          {L.length > 0 ? <ul className="planche-outils">{L.map((o, i) => <Vitrine key={o.id} o={o} ouvrir={ouvrir} rang={Math.min(i, 5)} />)}</ul> : <p>{t(l("Essayez « PDF », « photo » ou « facture ». S'il manque vraiment, proposez-le :", "Try “PDF”, “photo” or “invoice”. If it is really missing, suggest it:"))} <button type="button" className="lien-bouton" onClick={() => proposer()}>{t(l("proposer un outil", "suggest a tool"))}</button></p>}
        </section>
      ) : (
        <>
          {planches.map((p) => { const x = quais.find((y) => y.id === p.f)!; return (
            <section key={p.f} className="famille" aria-labelledby={`f-${p.f}`}>
              <div className="famille-titre"><h2 id={`f-${p.f}`}>{t(x.nom)}</h2><p>{t(x.mot)}</p></div>
              <ul className="planche-outils">{p.outils.map(([id, largeur], i) => <Vitrine key={id} o={parId.get(id)!} largeur={largeur} ouvrir={ouvrir} rang={i % 5} />)}</ul>
            </section>); })}
          <section className="appel">
            <div><h2>{t(l("Il manque un outil, ou l'un d'eux pourrait mieux faire ?", "Is a tool missing, or could one do better?"))}</h2><p>{t(l("Dites-le en une minute. Vos collègues votent, et les meilleures idées passent devant.", "Tell us in a minute. Your colleagues vote, and the best ideas move to the front."))}</p><button type="button" className="bouton clair" onClick={() => proposer()}><Icone n="plus" />{t(l("Proposer une idée", "Suggest an idea"))}</button></div>
            <m.div className="appel-scene ton-4" initial="repos" whileInView="joue" viewport={{ once: true, amount: 0.6 }}><Scene n="vote" /></m.div>
          </section>
        </>
      )}
    </>
  );
}
