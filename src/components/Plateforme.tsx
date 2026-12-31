"use client";

import { domMax, LazyMotion, MotionConfig } from "motion/react";
import { createContext, useContext, useEffect, useRef, useState } from "react";
import { flushSync } from "react-dom";
import { l } from "@/data/langue";
import type { IdOutil, Outil } from "@/data/outils";
import { adresse, essai, type Page } from "@/data/pages";
import { useSignes } from "@/lib/direct";
import { ouvert } from "@/lib/magasin";
import Formulaire from "./Formulaire";
import Icone from "./Icones";
import Recherche from "./Recherche";
import { retenirLangue, useReglages } from "./Reglages";
import Atelier, { vues } from "./outils/Atelier";

/** Ouvre le formulaire, avec un outil déjà choisi si l'on vient de lui. */
export type Demande = { outil: IdOutil | "" } | null;
type Gestes = { ouvrir: (o: Outil, d?: HTMLElement | null) => void; proposer: (x?: IdOutil | "") => void };
const Contexte = createContext<Gestes>({ ouvrir: () => {}, proposer: () => {} });
/** Ouvrir un outil ou proposer une idée, depuis n'importe quelle page. */
export const useGestes = () => useContext(Contexte);

/** Le cadre de chaque page : menu, pied, bulle « Rechercher », fenêtre des outils. Un outil s'ouvre sur la page où l'on est, par son nom après le # de l'adresse. */
export default function Plateforme({ page, children }: { page: Page | null; children: React.ReactNode }) { return <LazyMotion features={domMax}><MotionConfig reducedMotion="user"><Cadre page={page}>{children}</Cadre></MotionConfig></LazyMotion>; }

function Cadre({ page, children }: { page: Page | null; children: React.ReactNode }) {
  const { t, langue, theme, setTheme } = useReglages();
  const [outil, setOutil] = useState<IdOutil | null>(null), [demande, setDemande] = useState<Demande>(null), plaque = useRef<HTMLElement | null>(null);
  useEffect(() => {
    const lire = () => {
      const h = location.hash.slice(1); if (!Object.hasOwn(vues, h)) { setOutil(null); return; }
      const d = plaque.current, poser = () => setOutil(h as IdOutil); plaque.current = null; ouvert(h as IdOutil);
      // La vitrine touchée grandit jusqu'à devenir l'en-tête de l'outil. Sans cette fonction du navigateur, l'outil s'ouvre simplement.
      if (d && document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) { d.style.viewTransitionName = "outil"; document.startViewTransition(() => { d.style.viewTransitionName = ""; flushSync(poser); }); } else poser();
    };
    lire(); addEventListener("hashchange", lire); return () => removeEventListener("hashchange", lire);
  }, []);
  useSignes();
  const ouvrir: Gestes["ouvrir"] = (o, d = null) => { plaque.current = d; if (location.hash === `#${o.id}`) setOutil(o.id); else location.hash = o.id; };
  const fermer = () => { setOutil(null); history.replaceState(null, "", location.pathname + location.search); };
  const proposer: Gestes["proposer"] = (x = "") => { if (outil) fermer(); setDemande({ outil: x }); };
  const autre = langue === "fr" ? "en" : "fr";
  const lien = (p: Page, nom: string) => <a href={adresse(p, langue)} aria-current={page === p ? "page" : undefined}>{page === p && <i />}{p === "statistiques" && <em className="point-direct" aria-hidden="true" />}{nom}</a>;
  return (
    <Contexte.Provider value={{ ouvrir, proposer }}>
      <a className="evitement" href="#contenu" onClick={(e) => { e.preventDefault(); document.getElementById("contenu")?.focus(); }}>{t(l("Aller au contenu", "Skip to content"))}</a>
      {essai && <aside className="ruban" aria-label={t(l("Version d'essai", "Test version"))}><p>{t(l("Version d'essai : les suggestions et les statistiques sont inventées et restent dans ce navigateur.", "Test version: suggestions and statistics are made up and stay in this browser."))}</p></aside>}
      <header className="entete">
        <a className="enseigne" href={adresse("accueil", langue)}><img src="/images/marque.png" alt="" width={48} height={48} /><span>Boîte <b>à outils</b></span></a>
        <nav aria-label={t(l("Menu", "Menu"))}>{lien("accueil", t(l("Outils", "Tools")))}{lien("suggestions", t(l("Suggestions", "Suggestions")))}{lien("statistiques", t(l("En direct", "Live")))}{essai && lien("gestion", t(l("Gestion", "Admin")))}</nav>
        <div className="reglages-page">
          {/* La page d'erreur n'a pas de traduction : elle mène à l'accueil de l'autre langue. */}
          <a className="rond" href={adresse(page ?? "accueil", autre)} hrefLang={autre} onClick={() => retenirLangue(autre)} aria-label={langue === "fr" ? "EN, switch to English" : "FR, passer en français"}><span className="code-langue">{autre.toUpperCase()}</span></a>
          <button type="button" className="rond" onClick={() => setTheme(theme === "sombre" ? "clair" : "sombre")} aria-label={theme === "sombre" ? t(l("Passer en mode clair", "Switch to light mode")) : t(l("Passer en mode sombre", "Switch to dark mode"))}><Icone n={theme === "sombre" ? "soleil" : "lune"} /></button>
        </div>
      </header>
      <main id="contenu" tabIndex={-1}>{children}</main>
      <footer className="pied"><p>Boîte à outils</p><a href={adresse("confidentialite", langue)} aria-current={page === "confidentialite" ? "page" : undefined}>{t(l("Confidentialité", "Privacy"))}</a><p>{t(l("Sans compte, sans publicité, sans envoi de vos documents.", "No account, no ads, your documents are never sent."))}</p></footer>
      <Recherche ouvrir={ouvrir} />
      <Atelier id={outil} fermer={fermer} proposer={proposer} />
      <Formulaire demande={demande} fermer={() => setDemande(null)} voir={() => { location.href = adresse("suggestions", langue); }} />
    </Contexte.Provider>
  );
}
