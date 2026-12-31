"use client";

import { useEffect, useRef, useState } from "react";
import { l } from "@/data/langue";
import { compterDocument } from "@/lib/direct";
import Icone from "../Icones";
import { useReglages } from "../Reglages";

export const poids = (n: number) => (n < 1024 ? `${n} o` : n < 1048576 ? `${Math.round(n / 1024)} Ko` : `${(n / 1048576).toFixed(1).replace(".", ",")} Mo`);
export const lireImage = (f: Blob) => new Promise<HTMLImageElement>((ok, non) => { const u = URL.createObjectURL(f), i = new Image(); i.onload = () => { URL.revokeObjectURL(u); ok(i); }; i.onerror = () => { URL.revokeObjectURL(u); non(new Error("image")); }; i.src = u; });
export const enBlob = (c: HTMLCanvasElement, type: string, q?: number) => new Promise<Blob>((ok, non) => c.toBlob((b) => (b ? ok(b) : non(new Error("image"))), type, q));

/** Zone de dépôt : cliquer, ou glisser des fichiers. */
export function Depot({ accept, multiple = false, surFichiers, texte }: { accept?: string; multiple?: boolean; surFichiers: (f: File[]) => void; texte: string }) {
  const { t } = useReglages();
  const ref = useRef<HTMLInputElement>(null);
  const [dessus, setDessus] = useState(false);
  return (
    <div className={`depot ${dessus ? "dessus" : ""}`} onDragOver={(e) => { e.preventDefault(); setDessus(true); }} onDragLeave={() => setDessus(false)} onDrop={(e) => { e.preventDefault(); setDessus(false); const f = [...e.dataTransfer.files]; if (f.length) surFichiers(multiple ? f : f.slice(0, 1)); }}>
      <button type="button" className="bouton plein" onClick={() => ref.current?.click()}><Icone n="plus" />{texte}</button><p>{t(l("ou glissez-le ici. Le fichier reste sur votre appareil.", "or drop it here. The file stays on your device."))}</p>
      <input ref={ref} type="file" className="masque" tabIndex={-1} aria-label={texte} accept={accept} multiple={multiple} onChange={(e) => { const f = [...(e.target.files ?? [])]; if (f.length) surFichiers(f); e.target.value = ""; }} />
    </div>
  );
}

/** Lien de téléchargement d'un résultat, avec son poids. */
export function Resultat({ blob, nom, children }: { blob: Blob | null; nom: string; children?: React.ReactNode }) {
  const { t } = useReglages();
  const [url, setUrl] = useState("");
  useEffect(() => { if (!blob) { setUrl(""); return; } const u = URL.createObjectURL(blob); setUrl(u); return () => URL.revokeObjectURL(u); }, [blob]);
  const compte1 = useRef<Blob | null>(null);
  if (!blob || !url) return null;
  return <div className="resultat" role="status">{children}<a className="bouton plein" href={url} download={nom} onClick={() => { if (compte1.current === blob) return; compte1.current = blob; compterDocument(); }}><Icone n="telecharger" />{t(l("Télécharger", "Download"))} <small>{poids(blob.size)}</small></a></div>;
}
export function Champ({ nom, children, large = false }: { nom: string; children: React.ReactNode; large?: boolean }) { return <label className={`champ ${large ? "large" : ""}`}><span>{nom}</span>{children}</label>; }
export function Copie({ texte }: { texte: string }) {
  const { t } = useReglages();
  const [ok, setOk] = useState(false);
  return <button type="button" className="bouton" disabled={!texte} onClick={async () => { try { await navigator.clipboard.writeText(texte); setOk(true); setTimeout(() => setOk(false), 2000); } catch { /* sélection manuelle possible */ } }}><Icone n={ok ? "ok" : "copier"} />{ok ? t(l("Copié", "Copied")) : t(l("Copier", "Copy"))}</button>;
}
export function Erreur({ children }: { children: React.ReactNode }) { return children ? <p className="erreur" role="alert">{children}</p> : null; }
/** Lit un montant tapé à la main : « 1 250,50 » en français, « 1,250.50 » en anglais. */
/** Arrondi commercial : 49,975 donne 49,98, et 29,5 donne 30, même quand l'ordinateur garde 49,97499999. */
export const arrondi = (x: number, decimales = 0) => Math.round(+(x * 10 ** decimales).toPrecision(13)) / 10 ** decimales;
export const nombre = (s: string, fr: boolean) => { let x = s.replace(/[\s']/g, ""); if (!fr) x = x.replace(/,/g, ""); else { if (x.includes(",") || x.split(".").length > 2) x = x.replace(/\./g, ""); x = x.replace(",", "."); } const n = parseFloat(x); return Number.isFinite(n) ? n : 0; };
