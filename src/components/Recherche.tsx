"use client";

import { useEffect, useId, useMemo, useRef, useState } from "react";
import { l } from "@/data/langue";
import { outils, quais, type IdOutil, type Outil } from "@/data/outils";
import { tons } from "@/data/vitrines";
import { chercher } from "@/outils/chercher";
import Icone from "./Icones";
import { useReglages } from "./Reglages";
import Scene from "./scenes/Scene";

/** Montrés avant toute recherche. */
const depart: IdOutil[] = ["fusion", "signature", "pdf-word", "compresser-pdf", "facture"];

/** La bulle « Rechercher », reprise du portfolio et présente sur toutes les pages. Raccourci : la touche « / ». */
export default function Recherche({ ouvrir }: { ouvrir: (o: Outil) => void }) {
  const { t, langue } = useReglages(), [oui, setOui] = useState(false), [q, setQ] = useState(""), [n, setN] = useState(0), boite = useRef<HTMLDivElement>(null), champ = useRef<HTMLInputElement>(null), bouton = useRef<HTMLButtonElement>(null), id = useId();
  const L = useMemo(() => (q.trim() ? chercher(q, langue).slice(0, 6) : depart.map((v) => outils.find((o) => o.id === v)!)), [q, langue]);
  const fermer = (retour = false) => { setOui(false); setQ(""); setN(0); if (retour) bouton.current?.focus(); };
  const choisir = (o: Outil) => { fermer(true); ouvrir(o); };
  useEffect(() => { const k = (e: KeyboardEvent) => { const c = e.target as HTMLElement; if (e.key === "/" && !e.ctrlKey && !e.metaKey && !/^(INPUT|TEXTAREA|SELECT)$/.test(c.tagName) && !c.isContentEditable && !document.querySelector("dialog[open]")) { e.preventDefault(); setOui(true); } }; addEventListener("keydown", k); return () => removeEventListener("keydown", k); }, []);
  useEffect(() => { if (!oui) return; champ.current?.focus({ preventScroll: true }); const h = (e: PointerEvent) => { if (!boite.current?.contains(e.target as Node)) fermer(); }; addEventListener("pointerdown", h); return () => removeEventListener("pointerdown", h); }, [oui]);
  const touche = (e: React.KeyboardEvent) => { if (e.key === "Escape") { e.preventDefault(); fermer(true); } else if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); if (L.length) setN((n + (e.key === "ArrowDown" ? 1 : L.length - 1)) % L.length); } else if (e.key === "Enter" && L[n] && (e.target as HTMLElement).tagName === "INPUT") { e.preventDefault(); choisir(L[n]); } };
  return (
    <div ref={boite} className={`bulle-recherche ${oui ? "ouverte" : ""}`}>
      {oui && <div className="recherche-panneau" role="dialog" aria-label={t(l("Rechercher un outil", "Search for a tool"))} onKeyDown={touche}>
        <div className="recherche-champ"><Icone n="loupe" /><input ref={champ} type="text" inputMode="search" enterKeyHint="go" autoComplete="off" autoCapitalize="off" spellCheck={false} role="combobox" aria-expanded={L.length > 0} aria-controls={`${id}-l`} aria-activedescendant={L[n] ? `${id}-${L[n].id}` : undefined} aria-label={t(l("Que voulez-vous faire ?", "What do you want to do?"))} placeholder={t(l("Que voulez-vous faire ?", "What do you want to do?"))} value={q} onChange={(e) => { setQ(e.target.value); setN(0); }} /><button type="button" className="rond" onClick={() => fermer(true)} aria-label={t(l("Fermer la recherche", "Close search"))}><Icone n="croix" /></button></div>
        <p className="recherche-titre" role="status">{q.trim() ? (L.length ? t(l(`${L.length} outil${L.length > 1 ? "s" : ""} trouvé${L.length > 1 ? "s" : ""}`, `${L.length} tool${L.length > 1 ? "s" : ""} found`)) : t(l("Rien pour ces mots. Essayez « PDF », « photo » ou « facture ».", "Nothing for these words. Try “PDF”, “photo” or “invoice”."))) : t(l("Pour commencer", "To get started"))}</p>
        <ul id={`${id}-l`} role="listbox" aria-label={t(l("Outils", "Tools"))}>{L.map((o, i) => <li key={o.id} id={`${id}-${o.id}`} role="option" aria-selected={i === n} onPointerMove={() => i !== n && setN(i)} onClick={() => choisir(o)}><span className={`plaque ton-${tons[o.id]}`}><Scene n={o.id} etat={i === n ? "joue" : "repos"} /></span><span><b>{t(o.nom)}</b><small>{t(quais.find((k) => k.id === o.f)!.nom)}</small></span><Icone n="fleche" /></li>)}</ul>
      </div>}
      <button ref={bouton} type="button" className="bouton recherche-bouton" aria-expanded={oui} onClick={() => (oui ? fermer() : setOui(true))}><Icone n="loupe" />{t(l("Rechercher", "Search"))}<kbd aria-hidden="true">/</kbd></button>
    </div>
  );
}
