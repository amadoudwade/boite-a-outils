"use client";
import { l } from "@/data/langue";
import { note } from "@/data/suggestions";
import { useReglages } from "./Reglages";

const trace = "M12 2.2l3 6.5 7 .8-5.200 4.800 1.400 7-6.200-3.500-6.200 3.500 1.400-7L2 9.500l7-.8z";
export default function Etoiles({ haut, bas }: { haut: number; bas: number }) {
  const { t, langue } = useReglages(), n = note(haut, bas), v = haut + bas;
  if (n === null) return <p className="etoiles-note vide">{t(l("Pas encore notée", "Not rated yet"))}</p>;
  const ecrit = n.toLocaleString(langue === "fr" ? "fr-FR" : "en-GB");
  return (
    <p className="etoiles-note"><span className="masque">{t(l(`${ecrit} étoiles sur 5, ${v} votes`, `${ecrit} stars out of 5, ${v} votes`))}</span>
      <span aria-hidden="true" className="rangee">{[0, 1, 2, 3, 4].map((i) => <svg key={i} viewBox="0 0 24 24"><path d={trace} className="creux" />{n > i && <path d={trace} className="plein" style={n - i < 1 ? { clipPath: "inset(0 50% 0 0)" } : undefined} />}</svg>)}</span>
      <b aria-hidden="true">{ecrit}</b><small aria-hidden="true">{t(l(`${v} votes`, `${v} votes`))}</small></p>
  );
}
