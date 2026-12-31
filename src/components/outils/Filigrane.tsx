"use client";

import type { PDFDocument } from "pdf-lib";
import { useEffect, useRef, useState } from "react";
import { l, type L } from "@/data/langue";
import { Signe, marquer, type Marque, type Place, type Police } from "@/outils/filigrane";
import { dessiner, ouvrirPdf } from "@/outils/pdfjs";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, lireImage, poids } from "./commun";
import { lirePages } from "./Documents";

const places: [Place, L][] = [["hg", l("En haut à gauche", "Top left")], ["hc", l("En haut", "Top")], ["hd", l("En haut à droite", "Top right")], ["mg", l("À gauche", "Left")], ["mc", l("Au centre", "Centre")], ["md", l("À droite", "Right")], ["bg", l("En bas à gauche", "Bottom left")], ["bc", l("En bas", "Bottom")], ["bd", l("En bas à droite", "Bottom right")]];
const polices: [Police, string][] = [["arial", "Arial"], ["calibri", "Calibri"], ["times", "Times"], ["cambria", "Cambria"], ["courier", "Courier"]];
const depart: Marque = { genre: "texte", texte: "", image: null, police: "arial", gras: true, couleur: "#304f9f", taille: 75, opacite: 18, travers: true, place: "mc" };

/** Un filigrane, en texte ou en image, et les numéros de page. L'aperçu est une vraie page du résultat. */
export function Numeroter() {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [s, setS] = useState<PDFDocument | null>(null), [m, setM] = useState(depart), [num, setNum] = useState(false), [ou, setOu] = useState(""), [p, setP] = useState(0), [nomImage, setNomImage] = useState(""), [r, setR] = useState<Blob | null>(null), [e, setE] = useState<L | null>(null), [enc, setEnc] = useState(false), toile = useRef<HTMLCanvasElement>(null), logo = useRef<HTMLInputElement>(null);
  const total = s?.getPageCount() ?? 0, pages = ou.trim() ? lirePages(ou, total) : null, faux = !!ou.trim() && !pages, prete = m.genre === "texte" ? !!m.texte.trim() : !!m.image;
  const change = (x: Partial<Marque>) => { setM((y) => ({ ...y, ...x })); setR(null); setE(null); };
  const dire = (x: unknown) => setE(x instanceof Signe ? l(`Le signe « ${x.message} » n'existe pas dans cette police.`, `The character “${x.message}” does not exist in this font.`) : l("Ce fichier n'a pas pu être lu. Il est peut-être protégé ou abîmé.", "This file could not be read. It may be protected or damaged."));
  const ouvrir = async (x: File) => { setR(null); setE(null); setP(0); try { const { PDFDocument } = await import("pdf-lib"); setS(await PDFDocument.load(await x.arrayBuffer(), { updateMetadata: false })); setF(x); } catch (q) { setF(null); setS(null); dire(q); } };
  const image = async (x: File) => { try { const i = await lireImage(x), k = Math.min(1, 1600 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, i.naturalWidth * k); c.height = Math.max(1, i.naturalHeight * k); c.getContext("2d")!.drawImage(i, 0, 0, c.width, c.height); const b = await new Promise<Blob | null>((ok) => c.toBlob(ok, "image/png")); if (b) { change({ image: b, ...(m.image ? {} : { taille: 45, opacite: 25, travers: false }) }); setNomImage(x.name); } } catch { setE(l("Cette image n'a pas pu être lue.", "This image could not be read.")); } };
  // L'aperçu suit chaque réglage, avec un court délai pour ne pas redessiner à chaque lettre.
  useEffect(() => { if (!s) return; let mort = false; const h = setTimeout(async () => { try { const d = await ouvrirPdf(new Blob([(await marquer(s, prete ? m : null, num, faux ? [] : pages, p)) as BlobPart])), c = document.createElement("canvas"); await dessiner(await d.getPage(1), { largeur: 900 }, c); await d.loadingTask.destroy(); if (mort || !toile.current) return; toile.current.width = c.width; toile.current.height = c.height; toile.current.getContext("2d")!.drawImage(c, 0, 0); setE(null); } catch (x) { if (!mort) dire(x); } }, 220); return () => { mort = true; clearTimeout(h); }; }, [s, m, num, ou, p]); // eslint-disable-line react-hooks/exhaustive-deps
  const lancer = async () => { if (!f) return; setEnc(true); setE(null); try { const { PDFDocument } = await import("pdf-lib"); setR(new Blob([(await marquer(await PDFDocument.load(await f.arrayBuffer(), { updateMetadata: false }), prete ? m : null, num, pages)) as BlobPart], { type: "application/pdf" })); } catch (x) { dire(x); } setEnc(false); };
  return (
    <>
      <Depot accept="application/pdf,.pdf" surFichiers={(x) => ouvrir(x[0])} texte={f ? t(l("Un autre PDF", "Another PDF")) : t(l("Choisir un PDF", "Choose a PDF"))} />
      {f && s && <>
        <p className="info"><b>{f.name}</b>, {poids(f.size)}, {total} page{total > 1 ? "s" : ""}</p>
        <div className="filigrane">
          <div className="filigrane-choix">
            <div className="segments large" role="group" aria-label={t(l("Genre de filigrane", "Watermark type"))}>{([["texte", l("Texte", "Text")], ["image", l("Image ou logo", "Image or logo")]] as [Marque["genre"], L][]).map(([k, n]) => <button key={k} type="button" aria-pressed={m.genre === k} onClick={() => change({ genre: k })}>{t(n)}</button>)}</div>
            {m.genre === "texte" ? <>
              <Champ nom={t(l("Texte du filigrane", "Watermark text"))} large><input value={m.texte} maxLength={60} onChange={(x) => change({ texte: x.target.value })} placeholder={t(l("Confidentiel", "Confidential"))} /></Champ>
              <div className="paire"><Champ nom={t(l("Police", "Font"))}><select value={m.police} onChange={(x) => change({ police: x.target.value as Police })}>{polices.map(([k, n]) => <option key={k} value={k}>{n}</option>)}</select></Champ><Champ nom={t(l("Couleur", "Colour"))}><input type="color" value={m.couleur} onChange={(x) => change({ couleur: x.target.value })} /></Champ></div>
            </> : <div className="actions"><button type="button" className="bouton" onClick={() => logo.current?.click()}><Icone n="image" />{m.image ? t(l("Changer d'image", "Change image")) : t(l("Choisir une image", "Choose an image"))}</button>{nomImage && <span className="info">{nomImage}</span>}<input ref={logo} type="file" className="masque" tabIndex={-1} accept="image/*" aria-label={t(l("Choisir une image", "Choose an image"))} onChange={(x) => { const q = x.target.files?.[0]; if (q) image(q); x.target.value = ""; }} /></div>}
            <Champ nom={`${t(l("Taille", "Size"))} : ${m.taille} %`} large><input type="range" min={5} max={100} value={m.taille} onChange={(x) => change({ taille: +x.target.value })} /></Champ>
            <Champ nom={`${t(l("Transparence", "Transparency"))} : ${100 - m.opacite} %`} large><input type="range" min={0} max={95} value={100 - m.opacite} onChange={(x) => change({ opacite: 100 - +x.target.value })} /></Champ>
            <div className="filigrane-place"><fieldset className="neuf"><legend>{t(l("Emplacement", "Position"))}</legend>{places.map(([k, n]) => <button key={k} type="button" aria-pressed={m.place === k} aria-label={t(n)} title={t(n)} onClick={() => change({ place: k })} />)}</fieldset>
              <div><label className="coche"><input type="checkbox" checked={m.place === "partout"} onChange={(x) => change(x.target.checked ? { place: "partout", taille: Math.min(m.taille, 22) } : { place: "mc" })} />{t(l("Répéter sur toute la page", "Repeat over the whole page"))}</label><label className="coche"><input type="checkbox" checked={m.travers} onChange={(x) => change({ travers: x.target.checked })} />{t(l("En travers", "Diagonal"))}</label>{m.genre === "texte" && <label className="coche"><input type="checkbox" checked={m.gras} onChange={(x) => change({ gras: x.target.checked })} />{t(l("Gras", "Bold"))}</label>}</div></div>
            {total > 1 && <Champ nom={t(l("Pages du filigrane, toutes si vide", "Watermark pages, all if empty"))} large><input value={ou} onChange={(x) => { setOu(x.target.value); setR(null); }} placeholder="1-3, 5" aria-invalid={faux || undefined} /></Champ>}
            <label className="coche"><input type="checkbox" checked={num} onChange={(x) => { setNum(x.target.checked); setR(null); }} />{t(l("Numéroter les pages, en bas au centre", "Number the pages, bottom centre"))}</label>
          </div>
          <section className="filigrane-vue" aria-label={t(l("Aperçu", "Preview"))}>
            {total > 1 && <div className="planche-barre"><button type="button" className="rond" disabled={!p} onClick={() => setP(p - 1)} aria-label={t(l("Page précédente", "Previous page"))}><Icone n="haut" /></button><span>{t(l(`Page ${p + 1} sur ${total}`, `Page ${p + 1} of ${total}`))}</span><button type="button" className="rond" disabled={p >= total - 1} onClick={() => setP(p + 1)} aria-label={t(l("Page suivante", "Next page"))}><Icone n="bas" /></button></div>}
            <canvas ref={toile} role="img" aria-label={t(l(`Aperçu de la page ${p + 1}`, `Preview of page ${p + 1}`))} />
          </section>
        </div>
      </>}
      <Erreur>{faux ? t(l(`Écrivez des pages entre 1 et ${total}, par exemple : 1-3, 5.`, `Write pages between 1 and ${total}, for example: 1-3, 5.`)) : e && t(e)}</Erreur>
      {f && !r && <button type="button" className="bouton plein" onClick={lancer} disabled={enc || faux || (!num && !prete)}>{enc ? t(l("Préparation…", "Preparing…")) : t(l("Appliquer", "Apply"))}</button>}
      <Resultat blob={r} nom={`${f?.name.replace(/\.pdf$/i, "") ?? "document"}${prete ? "-filigrane" : "-numerote"}.pdf`} />
    </>
  );
}
