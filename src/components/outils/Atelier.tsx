"use client";

import dynamic from "next/dynamic";
import { useLayoutEffect, useRef, type ComponentType } from "react";
import { l } from "@/data/langue";
import { outils, type IdOutil } from "@/data/outils";
import { adresseOutil } from "@/data/pages";
import { tons } from "@/data/vitrines";
import Icone, { WhatsApp } from "../Icones";
import { useReglages } from "../Reglages";
import Scene from "../scenes/Scene";

const de = <M,>(f: () => Promise<M>, n: keyof M) => dynamic(() => f().then((m) => m[n] as ComponentType), { ssr: false });
const D = () => import("./Documents"), I = () => import("./Images"), B = () => import("./Bureau"), V = () => import("./Devises"), P = () => import("./Prudence"), T = () => import("./Telephone"), C = () => import("./Convertir"), M = () => import("./ModifierPdf"), S = () => import("./Signature"), F = () => import("./Detourage"), O = () => import("./ImageEnTexte"), A = () => import("./Facture"), H = () => import("./Priere"), G = () => import("./Organiser"), E = () => import("./EnTete"), Fi = () => import("./Filigrane"), Pr = () => import("./Proteger"), Nu = () => import("./Numeriser"), Co = () => import("./Comparer"), Fo = () => import("./Formulaires"), Li = () => import("./Lire"), Tr = () => import("./Traduire"), Re = () => import("./Redresser");
/** Chaque outil n'est téléchargé qu'au moment où on l'ouvre. */
export const vues: Record<IdOutil, ComponentType> = { qr: de(B, "Qr"), fusion: de(D, "Fusion"), "images-pdf": de(Nu, "ImagesPdf"), extraire: de(D, "Extraire"), numeroter: de(Fi, "Numeroter"), proteger: de(Pr, "Proteger"), comparer: de(Co, "Comparer"), formulaire: de(Fo, "Formulaires"), lire: de(Li, "Lire"), traduire: de(Tr, "Traduire"), redresser: de(Re, "Redresser"), compresser: de(I, "Compresser"), recadrer: de(I, "Recadrer"), signature: de(S, "Signature"), motdepasse: de(B, "MotDePasse"), chiffrer: de(B, "Chiffrer"), connexion: de(B, "Connexion"), texte: de(B, "Texte"), cahier: de(B, "Cahier"), monnaie: de(B, "Monnaie"), devises: de(V, "Devises"), prudence: de(P, "Prudence"), telephone: de(T, "Telephone"), "pdf-word": de(C, "Convertir"), "compresser-pdf": de(C, "CompresserPdf"), "pdf-images": de(C, "PdfImages"), modifier: de(M, "ModifierPdf"), detourage: de(F, "Detourage"), "image-texte": de(O, "ImageEnTexte"), facture: de(A, "Facture"), priere: de(H, "Priere"), organiser: de(G, "Organiser"), entete: de(E, "EnTete") };

/** La fenêtre où s'ouvre un outil, sur la page d'accueil. */
export default function Atelier({ id, fermer, proposer }: { id: IdOutil | null; fermer: () => void; proposer: (id: IdOutil) => void }) {
  const { t, langue } = useReglages();
  const ref = useRef<HTMLDialogElement>(null);
  useLayoutEffect(() => { if (id && !ref.current?.open) ref.current?.showModal(); if (!id) ref.current?.close(); }, [id]);
  // Les barres d'outils se collent juste sous l'en-tête, dont la hauteur change avec l'écran et la langue.
  useLayoutEffect(() => { const e = ref.current?.querySelector<HTMLElement>(".atelier-tete"); if (!e) return; const o = new ResizeObserver(() => ref.current?.style.setProperty("--tete", `${e.offsetHeight}px`)); o.observe(e); return () => o.disconnect(); }, [id]);
  const x = outils.find((y) => y.id === id), Vue = id ? vues[id] : null;
  return (
    <dialog ref={ref} className="atelier" aria-labelledby="t-outil" onClose={() => { if (!ref.current?.open) fermer(); }} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      {x && Vue && <div className="atelier-boite"><div className="atelier-tete"><span className={`plaque ton-${tons[x.id]}`}><Scene key={x.id} n={x.id} etat="joue" /></span><div><h2 id="t-outil">{t(x.nom)}</h2><p>{t(x.phrase)}</p></div><button type="button" className="rond fermer" onClick={() => ref.current?.close()} aria-label={t(l("Fermer", "Close"))}><Icone n="croix" /></button><a className="rond partage" href={`https://wa.me/?text=${encodeURIComponent(`${t(l("Un outil Groupe Exemple bien utile", "A handy Groupe Exemple tool"))} : ${t(x.nom)}. ${t(x.phrase)}\n${adresseOutil(x.id, langue)}`)}`} target="_blank" rel="noopener" aria-label={t(l("Partager cet outil sur WhatsApp", "Share this tool on WhatsApp"))} title={t(l("Partager sur WhatsApp", "Share on WhatsApp"))}><WhatsApp /></a></div><p className="phrase-petite">{t(x.phrase)}</p><div className="atelier-corps"><Vue key={x.id} /></div><p className="ameliorer">{t(l("Une idée pour cet outil ?", "An idea for this tool?"))} <button type="button" className="lien-bouton" onClick={() => proposer(x.id)}>{t(l("Proposer une amélioration", "Suggest an improvement"))}</button></p></div>}
    </dialog>
  );
}
