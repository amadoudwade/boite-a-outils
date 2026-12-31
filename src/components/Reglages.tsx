"use client";

import { createContext, useContext, useSyncExternalStore } from "react";
import type { L, Langue } from "@/data/langue";

type Theme = "clair" | "sombre";
type Etat = { langue: Langue; theme: Theme };

/* La langue vient de l'adresse : /outils en français, /en/outils en anglais. Le thème vit en dehors de React : chaque section, chargée à son heure, lit le même réglage. */
const dessine: Record<Langue, Etat> = { fr: { langue: "fr", theme: "sombre" }, en: { langue: "en", theme: "sombre" } }; // ce que le serveur a écrit
const Contexte = createContext<Langue | null>(null);
/** Dit aux composants, au moment où la page est fabriquée, dans quelle langue l'écrire. */
export function LangueDeLaPage({ langue, children }: { langue: Langue; children: React.ReactNode }) { return <Contexte.Provider value={langue}>{children}</Contexte.Provider>; }
let etat: Etat | null = null;
const abonnes = new Set<() => void>();
const lire = () => (etat ??= { langue: document.documentElement.lang === "en" ? "en" : "fr", theme: document.documentElement.dataset.mode === "clair" ? "clair" : "sombre" });
const poser = (x: Partial<Etat>) => { etat = { ...lire(), ...x }; abonnes.forEach((f) => f()); };
const suivre = (f: () => void) => { abonnes.add(f); return () => { abonnes.delete(f); }; };
const garder = (k: string, v: string) => { try { localStorage.setItem(k, v); } catch { /* navigation privée */ } };

const dire: Record<Langue, (x: L) => string> = {
  // En français, l'espace avant ? ! : ; » et après « ne se coupe pas.
  fr: (x) => x.fr.replace(/ ([?!:;»])/g, "\u00a0$1").replace(/« /g, "«\u00a0"),
  en: (x) => x.en,
};
/** Le choix du visiteur : à sa prochaine visite, l'adresse française le mènera à la page anglaise. */
export const retenirLangue = (l: Langue) => garder("ct-langue", l);
/** Seulement pour la page d'erreur, unique pour les deux langues. */
export function passerEn(l: Langue) { document.documentElement.lang = l; poser({ langue: l }); }
function setTheme(t: Theme) {
  const changer = () => { document.documentElement.dataset.mode = t; poser({ theme: t }); };
  garder("ct-mode", t);
  if (document.startViewTransition && !matchMedia("(prefers-reduced-motion: reduce)").matches) document.startViewTransition(changer); else changer();
}

export function useReglages() {
  const page = useContext(Contexte);
  const { langue, theme } = useSyncExternalStore(suivre, lire, () => dessine[page ?? "fr"]);
  return { langue, theme, t: dire[langue], setTheme };
}
