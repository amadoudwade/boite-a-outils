"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { l } from "@/data/langue";
import type { Bloc, Bout } from "@/outils/docx";
import Icone from "../Icones";
import { useReglages } from "../Reglages";

/** Hauteur naturelle d'une ligne dans chaque police, pour que l'aperçu, le PDF et Word se ressemblent. */
const lignes: Record<string, number> = { Calibri: 1.22, Cambria: 1.172, Arial: 1.149 };
const PX = 4 / 3, A4 = { l: 794, h: 1123 };

/** Une feuille A4 à l'écran, réduite à la largeur disponible. Elle prévient quand le contenu dépasse la première page. */
export function PageA4({ page, marge, police, taille, couleur = "#111827", children, surPages }: { page: React.RefObject<HTMLDivElement | null>; marge: { x: number; y: number }; police: string; taille: number; couleur?: string; children: React.ReactNode; surPages?: (n: number) => void }) {
  const { t } = useReglages(), boite = useRef<HTMLDivElement>(null), [k, setK] = useState(0.5), [h, setH] = useState(0), utile = A4.h - 2 * marge.y * PX;
  useEffect(() => { const o = new ResizeObserver(() => { if (boite.current) setK(boite.current.clientWidth / A4.l); if (page.current) setH(page.current.offsetHeight); }); if (boite.current) o.observe(boite.current); if (page.current) o.observe(page.current); return () => o.disconnect(); }, [page]);
  const n = Math.max(1, Math.ceil((h - 2) / utile)); useEffect(() => surPages?.(n), [n]); // eslint-disable-line react-hooks/exhaustive-deps
  const total = n === 1 ? A4.h : h + 2 * marge.y * PX;
  return (
    <div ref={boite} className="papier" style={{ height: total * k }}>
      <div className="a4" style={{ transform: `scale(${k})`, height: total, padding: `${marge.y * PX}px 0` }}>
        <div ref={page} className="a4-page" style={{ padding: `0 ${marge.x * PX}px`, fontFamily: `"gare-${police.toLowerCase()}", ${police}, sans-serif`, fontSize: taille * PX, lineHeight: (lignes[police] ?? 1.2) * 1.1, color: couleur }}>{children}</div>
        {n > 1 && Array.from({ length: n - 1 }, (_, i) => <i key={i} className="fin-page" style={{ top: marge.y * PX + utile * (i + 1) }}><span>{t(l(`Fin de la page ${i + 1}`, `End of page ${i + 1}`))}</span></i>)}
      </div>
    </div>
  );
}
/** Copie la feuille hors de l'écran, à sa vraie taille, puis la transforme en PDF. */
export async function feuilleEnPdf(page: HTMLElement, marge: { x: number; y: number }, infos: { titre?: string; auteur?: string }) {
  const { preparer, enPdf } = await import("@/outils/pagePdf"), c = page.cloneNode(true) as HTMLElement, b = document.createElement("div"); b.className = "hors-ecran"; b.append(c); (document.querySelector("dialog.atelier[open]") ?? document.body).append(b);
  try { await Promise.all([...c.querySelectorAll("img")].map((i) => i.decode().catch(() => {}))); await preparer(c); return await enPdf([{ el: c, l: A4.l, h: A4.h, haut: marge.y * PX, bas: marge.y * PX }], infos); } finally { b.remove(); }
}

const Bouts = ({ b }: { b: Bout[] }) => <>{b.map((x, i) => { const s = { fontWeight: x.g === undefined ? undefined : x.g ? 700 : 400, fontStyle: x.i ? "italic" : undefined, color: x.c, fontSize: x.s ? x.s * PX : undefined }; return x.lien ? <a key={i} href={x.lien} style={{ ...s, color: x.c ?? "inherit", textDecoration: "none" }} tabIndex={-1}>{x.t}</a> : <span key={i} style={{ ...s, whiteSpace: "pre-line" }}>{x.t}</span>; })}</>;
/** Les mêmes paragraphes que dans le fichier Word, à l'écran. */
export function Blocs({ B, couleur, avant }: { B: Bloc[]; couleur: string; avant?: React.ReactNode }) {
  return <>{avant}{B.map((b, i) => { const T = b.style === "titre" ? "h1" : b.style === "section" ? "h2" : "p";
    return <T key={i} className={`bloc ${b.style ? `bloc-${b.style}` : ""}`} style={{ marginTop: (b.avant ?? 0) * PX, marginBottom: (b.apres ?? 0) * PX, textAlign: b.align === "both" ? "justify" : b.align, paddingLeft: b.style === "puce" ? 14.2 * PX : b.retrait ? b.retrait * PX : undefined, borderBottom: b.trait ? `1px solid ${b.trait}` : undefined, paddingBottom: b.trait ? 2.5 : undefined, color: b.style && b.style !== "puce" ? couleur : undefined, display: b.droite ? "flex" : undefined }}>
      {b.style === "puce" && <span className="bloc-point">•</span>}{b.droite ? <><span style={{ flex: 1, minWidth: 0, paddingRight: 12 }}><Bouts b={b.b} /></span><span style={{ whiteSpace: "nowrap" }}><Bouts b={b.droite} /></span></> : <Bouts b={b.b} />}
    </T>; })}</>;
}

/** Un brouillon que l'on peut garder sur l'appareil, seulement si on le demande. */
export function useBrouillon<T>(cle: string, vide: T) {
  const [v, setV] = useState<T>(vide), [garde, setGarde] = useState(false), pret = useRef(false);
  useEffect(() => { try { const s = localStorage.getItem(cle); if (s) { setV({ ...vide, ...JSON.parse(s) }); setGarde(true); } } catch { /* rien de gardé */ } pret.current = true; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!pret.current) return; const h = setTimeout(() => { try { if (garde) localStorage.setItem(cle, JSON.stringify(v)); else localStorage.removeItem(cle); } catch { /* sans mémoire */ } }, 400); return () => clearTimeout(h); }, [v, garde, cle]);
  const effacer = useCallback(() => { setV(vide); setGarde(false); try { localStorage.removeItem(cle); } catch { /* sans mémoire */ } }, [cle, vide]);
  return { v, setV, garde, setGarde, effacer };
}
export function Garder({ garde, setGarde, effacer, exemple }: { garde: boolean; setGarde: (x: boolean) => void; effacer: () => void; exemple?: () => void }) {
  const { t } = useReglages();
  return <div className="garder"><label className="coche"><input type="checkbox" checked={garde} onChange={(x) => setGarde(x.target.checked)} />{t(l("Garder mon brouillon sur cet appareil", "Keep my draft on this device"))}</label><div className="actions">{exemple && <button type="button" className="bouton petit" onClick={exemple}>{t(l("Voir un exemple", "See an example"))}</button>}<button type="button" className="bouton petit" onClick={effacer}>{t(l("Tout effacer", "Clear all"))}</button></div>{garde && <p className="info petit">{t(l("Évitez cette case sur un ordinateur partagé.", "Avoid this box on a shared computer."))}</p>}</div>;
}
/** Sur téléphone, la feuille est loin sous le formulaire : ce bouton y mène. Il se range dans l'en-tête de l'outil, pour ne jamais recouvrir un champ. */
export function VersApercu() {
  const { t } = useReglages();
  const ici = useRef<HTMLSpanElement>(null), [tete, setTete] = useState<Element | null>(null);
  useEffect(() => { setTete(ici.current?.closest(".atelier-boite")?.querySelector(".atelier-tete") ?? null); }, []);
  const aller = () => ici.current?.closest(".redaction")?.querySelector(".papier")?.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "center" });
  return <><span ref={ici} hidden />{tete && createPortal(<button type="button" className="bouton petit vers-apercu" onClick={aller}><Icone n="bas" />{t(l("Voir le résultat", "See the result"))}</button>, tete)}</>;
}
/** Une liste de fiches que l'on ajoute, retire et remonte. */
export function Fiches<T extends object>({ liste, setListe, neuf, titre, ajouter, children }: { liste: T[]; setListe: (x: T[]) => void; neuf: T; titre: (x: T, i: number) => string; ajouter: string; children: (x: T, set: (m: Partial<T>) => void) => React.ReactNode }) {
  const { t } = useReglages();
  return <div className="fiches">{liste.map((x, i) => <fieldset key={i}><legend>{titre(x, i)}</legend><div className="fiche-outils">{i > 0 && <button type="button" className="rond" onClick={() => { const y = [...liste]; [y[i - 1], y[i]] = [y[i], y[i - 1]]; setListe(y); }} aria-label={t(l("Monter", "Move up"))}><Icone n="haut" /></button>}<button type="button" className="rond" onClick={() => setListe(liste.filter((_, j) => j !== i))} aria-label={t(l("Retirer", "Remove"))}><Icone n="croix" /></button></div>{children(x, (m) => setListe(liste.map((y, j) => (j === i ? { ...y, ...m } : y))))}</fieldset>)}<button type="button" className="bouton petit" onClick={() => setListe([...liste, neuf])}><Icone n="plus" />{ajouter}</button></div>;
}
