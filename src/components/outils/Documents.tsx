"use client";

import { useState } from "react";
import { l } from "@/data/langue";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, poids } from "./commun";

const enPdf = (o: Uint8Array) => new Blob([o as BlobPart], { type: "application/pdf" });
const illisible = l("Ce fichier n'a pas pu être lu. Il est peut-être protégé ou abîmé.", "This file could not be read. It may be protected or damaged.");

function Liste({ f, setF }: { f: File[]; setF: (f: File[]) => void }) {
  const { t } = useReglages();
  const bouge = (i: number, d: number) => { const c = [...f], [x] = c.splice(i, 1); c.splice(i + d, 0, x); setF(c); };
  return <ol className="fichiers">{f.map((x, i) => <li key={x.name + i + x.lastModified}><b>{i + 1}</b><span>{x.name}<small>{poids(x.size)}</small></span><button type="button" className="rond" disabled={!i} onClick={() => bouge(i, -1)} aria-label={`${t(l("Monter", "Move up"))} ${x.name}`}><Icone n="haut" taille={18} /></button><button type="button" className="rond" disabled={i === f.length - 1} onClick={() => bouge(i, 1)} aria-label={`${t(l("Descendre", "Move down"))} ${x.name}`}><Icone n="bas" taille={18} /></button><button type="button" className="rond" onClick={() => setF(f.filter((_, k) => k !== i))} aria-label={`${t(l("Retirer", "Remove"))} ${x.name}`}><Icone n="croix" taille={18} /></button></li>)}</ol>;
}

export function Fusion() {
  const { t } = useReglages();
  const [f, setF0] = useState<File[]>([]), [r, setR] = useState<Blob | null>(null), [e, setE] = useState(""), [enc, setEnc] = useState(false);
  const setF = (x: File[]) => { setF0(x); setR(null); setE(""); };
  const lancer = async () => { setEnc(true); setE(""); try { const { PDFDocument } = await import("pdf-lib"), d = await PDFDocument.create(); for (const x of f) { const s = await PDFDocument.load(await x.arrayBuffer()); for (const p of await d.copyPages(s, s.getPageIndices())) d.addPage(p); } setR(enPdf(await d.save())); } catch { setE(t(illisible)); } setEnc(false); };
  return <><Depot accept="application/pdf" multiple surFichiers={(x) => setF([...f, ...x])} texte={t(l("Choisir des PDF", "Choose PDFs"))} />{f.length > 0 && <Liste f={f} setF={setF} />}<Erreur>{e}</Erreur>{f.length > 1 && !r && <button type="button" className="bouton plein" onClick={lancer} disabled={enc}>{t(l(`Fusionner ${f.length} fichiers`, `Merge ${f.length} files`))}</button>}<Resultat blob={r} nom="fusion.pdf" /></>;
}

export function lirePages(s: string, n: number): number[] | null {
  const r: number[] = [];
  for (const m of s.split(/[,;]/).map((x) => x.trim()).filter(Boolean)) { const q = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(m); if (!q) return null; const a = +q[1], b = q[2] ? +q[2] : a; if (a < 1 || b < 1 || a > n || b > n) return null; for (let i = a; a <= b ? i <= b : i >= b; i += a <= b ? 1 : -1) r.push(i - 1); }
  return r.length ? r : null;
}
export function Extraire() {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [n, setN] = useState(0), [s, setS] = useState(""), [r, setR] = useState<Blob | null>(null), [e, setE] = useState("");
  const ouvrir = async (x: File) => { setR(null); setE(""); try { const { PDFDocument } = await import("pdf-lib"), d = await PDFDocument.load(await x.arrayBuffer()); setF(x); setN(d.getPageCount()); setS(d.getPageCount() > 1 ? "1" : "1"); } catch { setF(null); setE(t(illisible)); } };
  const lancer = async () => { const p = lirePages(s, n); if (!p) { setE(t(l(`Écrivez des pages entre 1 et ${n}, par exemple : 1-3, 5.`, `Write pages between 1 and ${n}, for example: 1-3, 5.`))); return; } setE(""); const { PDFDocument } = await import("pdf-lib"), a = await PDFDocument.load(await f!.arrayBuffer()), d = await PDFDocument.create(); for (const q of await d.copyPages(a, p)) d.addPage(q); setR(enPdf(await d.save())); };
  return <><Depot accept="application/pdf" surFichiers={(x) => ouvrir(x[0])} texte={t(l("Choisir un PDF", "Choose a PDF"))} />{f && <><p className="info"><b>{f.name}</b>, {n} page{n > 1 ? "s" : ""}</p><Champ nom={t(l("Pages à garder, dans l'ordre voulu", "Pages to keep, in the order you want"))} large><input value={s} onChange={(x) => { setS(x.target.value); setR(null); }} placeholder="1-3, 5" inputMode="text" /></Champ></>}<Erreur>{e}</Erreur>{f && !r && <button type="button" className="bouton plein" onClick={lancer}>{t(l("Extraire", "Extract"))}</button>}<Resultat blob={r} nom="extrait.pdf" /></>;
}
