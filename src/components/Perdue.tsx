"use client";

import { useEffect } from "react";
import { l } from "@/data/langue";
import { adresse } from "@/data/pages";
import { passerEn, useReglages } from "./Reglages";

/** La page d'erreur, unique pour les deux langues : sous /en, elle passe en anglais à l'arrivée. */
export default function Perdue() {
  const { t, langue } = useReglages();
  useEffect(() => { if (/^\/en(\/|$)/.test(location.pathname)) passerEn("en"); }, []);
  return <div className="idees texte"><h1>{t(l("Cette page n'existe pas", "This page does not exist"))}</h1><p>{t(l("L'adresse a peut-être changé, ou une lettre manque. Tous les outils sont sur l'accueil.", "The address may have changed, or a letter is missing. All the tools are on the home page."))}</p><p className="suite"><a className="bouton plein" href={adresse("accueil", langue)}>{t(l("Voir les outils", "See the tools"))}</a></p></div>;
}
