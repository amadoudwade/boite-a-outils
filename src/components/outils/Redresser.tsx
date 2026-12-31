"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { l, type L } from "@/data/langue";
import { LIMITE, mesurer, papier, redresserPdf, reduction, signe } from "@/outils/droit";
import { dessiner, ouvrirPdf, protege } from "@/outils/pdfjs";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Depot, Erreur, Resultat, enBlob, poids } from "./commun";

type Page = { vue: string; l: number; h: number; propose: number; angle: number; fond: [number, number, number] | null };
const borne = (a: number) => Math.min(LIMITE, Math.max(-LIMITE, Math.round(a * 20) / 20));

/** Chaque page est mesurée à l'ouverture, puis redressée. On peut corriger l'angle à la main, page par page. */
export function Redresser() {
  const { t, langue } = useReglages();
  const [f, setF] = useState<{ nom: string; taille: number; octets: ArrayBuffer; doc: PDFDocumentProxy; signe: boolean } | null>(null), [P, setP] = useState<Page[]>([]), [p, setP1] = useState(0), [entier, setEntier] = useState(false), [avant, setAvant] = useState(false), [enc, setEnc] = useState(false), [ouvre, setOuvre] = useState(false), [r, setR] = useState<Blob | null>(null), [e, setE] = useState<L | null>(null);
  const toile = useRef<HTMLCanvasElement>(null), vue = useRef<HTMLElement>(null), tour = useRef(0), urls = useRef<string[]>([]), doc = useRef<PDFDocumentProxy | null>(null);
  const vider = () => { tour.current++; urls.current.forEach((u) => URL.revokeObjectURL(u)); urls.current = []; doc.current?.loadingTask.destroy(); doc.current = null; };
  useEffect(() => vider, []); // eslint-disable-line react-hooks/exhaustive-deps
  const ouvrir = async (x: File) => {
    vider(); const moi = tour.current; setF(null); setP([]); setP1(0); setR(null); setE(null); setAvant(false); setOuvre(true);
    try {
      const octets = await x.arrayBuffer(), d = await ouvrirPdf(octets); if (moi !== tour.current) { d.loadingTask.destroy(); return; } doc.current = d;
      const s = await signe(octets); if (moi !== tour.current) return; setF({ nom: x.name, taille: x.size, octets, doc: d, signe: s }); let vu = false;
      for (let n = 0; n < d.numPages; n++) {
        const page = await d.getPage(n + 1), { toile: c, v, k } = await dessiner(page, { largeur: 1000 }), a = mesurer(c), fond = papier(c), q = document.createElement("canvas"); q.width = 260; q.height = Math.max(1, Math.round((260 * c.height) / c.width)); const g = q.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(c, 0, 0, q.width, q.height); c.width = 0; page.cleanup();
        const u = URL.createObjectURL(await enBlob(q, "image/jpeg", 0.82)); if (moi !== tour.current) { URL.revokeObjectURL(u); return; } urls.current.push(u); setP((y) => [...y, { vue: u, l: v.width / k, h: v.height / k, propose: a, angle: a, fond }]); if (a && !vu) { vu = true; setP1(n); }
      }
    } catch (q) { if (moi !== tour.current) return; setF(null); setP([]); setE(protege(q) || /encrypt/i.test(String(q)) ? l("Ce PDF est protégé. Retirez d'abord la protection avec l'outil « Protéger ou déverrouiller un PDF ».", "This PDF is protected. First remove the protection with the “Protect or unlock a PDF” tool.") : l("Ce fichier n'a pas pu être lu. Il est peut-être abîmé.", "This file could not be read. It may be damaged.")); }
    if (moi === tour.current) setOuvre(false);
  };
  const total = f?.doc.numPages ?? 0, pret = !!f && P.length === total, x = P[p], n = P.filter((y) => y.angle).length;
  useEffect(() => { if (!f || !x) return; let mort = false; (async () => { const c = document.createElement("canvas"); await dessiner(await f.doc.getPage(p + 1), { largeur: Math.min(1500, 720 * Math.min(2, devicePixelRatio)) }, c); if (!mort && toile.current) { toile.current.width = c.width; toile.current.height = c.height; toile.current.getContext("2d")!.drawImage(c, 0, 0); } c.width = 0; })().catch(() => {}); return () => { mort = true; }; }, [f, p, !!x]); // eslint-disable-line react-hooks/exhaustive-deps
  const regler = (a: number) => { setP((y) => y.map((z, i) => (i === p ? { ...z, angle: borne(a) } : z))); setR(null); setE(null); setAvant(false); };
  const choisir = (i: number) => { setP1(i); setAvant(false); if (matchMedia("(max-width: 56rem)").matches) vue.current?.scrollIntoView({ block: "start" }); };
  const lancer = async () => { if (!f) return; setEnc(true); setE(null); try { setR(await redresserPdf(f.octets, P.map((y) => y.angle), entier, P.map((y) => y.fond))); } catch { setE(l("Le PDF n'a pas pu être préparé. Il est peut-être abîmé : essayez d'abord « Alléger ou réparer un PDF ».", "The PDF could not be prepared. It may be damaged: try “Compress or repair a PDF” first.")); } setEnc(false); };
  const degres = (a: number) => `${Math.abs(a).toLocaleString(langue === "fr" ? "fr-FR" : "en-GB", { minimumFractionDigits: 1, maximumFractionDigits: 2 })}°`, pose = (y: Page, a = y.angle) => (a ? `rotate(${a}deg)${entier ? ` scale(${reduction(y.l, y.h, a)})` : ""}` : undefined);
  return (
    <>
      <Depot accept="application/pdf,.pdf" surFichiers={(y) => ouvrir(y[0])} texte={f ? t(l("Un autre PDF", "Another PDF")) : t(l("Choisir un PDF", "Choose a PDF"))} />
      {ouvre && !f && <p className="info" role="status">{t(l("Ouverture…", "Opening…"))}</p>}
      {f && <>
        <p className="info"><b>{f.nom}</b>, {poids(f.taille)}, {total} page{total > 1 ? "s" : ""}</p>
        <p className="aplomb-bilan" role="status">{!pret ? t(l(`Lecture de la page ${Math.min(total, P.length + 1)} sur ${total}…`, `Reading page ${Math.min(total, P.length + 1)} of ${total}…`)) : n === 0 ? t(l("Aucune page inclinée. Vous pouvez quand même régler l'angle à la main.", "No tilted page. You can still set the angle by hand.")) : n === 1 ? t(l("1 page à redresser.", "1 page to straighten.")) : t(l(`${n} pages à redresser.`, `${n} pages to straighten.`))}</p>
        {f.signe && <p className="info">{t(l("Ce PDF porte une signature électronique : elle ne sera plus valable après la modification.", "This PDF has an electronic signature: it will no longer be valid after the change."))}</p>}
        {x && <div className="aplomb">
          <section ref={vue} className="aplomb-vue" aria-label={t(l("Aperçu", "Preview"))}>
            <div className="planche-barre"><button type="button" className="rond" disabled={!p} onClick={() => choisir(p - 1)} aria-label={t(l("Page précédente", "Previous page"))}><Icone n="haut" /></button><span>{t(l(`Page ${p + 1} sur ${total}`, `Page ${p + 1} of ${total}`))}</span><button type="button" className="rond" disabled={p >= P.length - 1} onClick={() => choisir(p + 1)} aria-label={t(l("Page suivante", "Next page"))}><Icone n="bas" /></button></div>
            <div className="aplomb-page" style={{ background: x.fond ? `rgb(${x.fond})` : undefined, aspectRatio: `${x.l} / ${x.h}`, width: `min(100%, ${(32 * x.l) / x.h}rem)` }}><canvas ref={toile} role="img" aria-label={t(l(`Aperçu de la page ${p + 1}`, `Preview of page ${p + 1}`))} style={{ transform: avant ? undefined : pose(x) }} /></div>
            <label className="champ large"><span>{t(l("Angle", "Angle"))} : {x.angle ? `${degres(x.angle)} ${x.angle > 0 ? t(l("vers la droite", "to the right")) : t(l("vers la gauche", "to the left"))}` : t(l("aucun", "none"))}</span><input type="range" min={-LIMITE} max={LIMITE} step={0.1} value={x.angle} onChange={(y) => regler(+y.target.value)} /></label>
            <div className="actions"><button type="button" className="bouton petit" onClick={() => regler(x.angle - 0.1)}><Icone n="moins" taille={18} />{degres(0.1)}<i className="masque"> {t(l("vers la gauche", "to the left"))}</i></button><button type="button" className="bouton petit" onClick={() => regler(x.angle + 0.1)}><Icone n="plus" taille={18} />{degres(0.1)}<i className="masque"> {t(l("vers la droite", "to the right"))}</i></button>
              {x.angle !== x.propose ? <button type="button" className="bouton petit" onClick={() => regler(x.propose)}>{t(l("Angle proposé", "Suggested angle"))}</button> : x.angle !== 0 && <button type="button" className="bouton petit" onClick={() => regler(0)}>{t(l("Laisser cette page", "Leave this page"))}</button>}</div>
            {x.angle !== 0 && <label className="coche"><input type="checkbox" checked={avant} onChange={(y) => setAvant(y.target.checked)} />{t(l("Voir la page d'origine", "Show the original page"))}</label>}
          </section>
          <div className="aplomb-choix">
            {total > 1 && <ul className="aplomb-pages">{P.map((y, i) => <li key={y.vue}><button type="button" aria-pressed={i === p} onClick={() => choisir(i)}><span style={{ background: y.fond ? `rgb(${y.fond})` : undefined, aspectRatio: `${y.l} / ${y.h}` }}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={y.vue} alt="" style={{ transform: pose(y) }} /></span><b><i className="masque">Page </i>{i + 1}</b><small className={y.angle ? "penche" : ""}>{y.angle ? degres(y.angle) : t(l("droite", "straight"))}</small></button></li>)}</ul>}
            <fieldset className="aplomb-bords"><legend>{t(l("Les bords de la page", "Page edges"))}</legend><div className="segments large" role="group">{([[false, l("Garder la taille", "Keep the size")], [true, l("Ne rien couper", "Cut nothing")]] as [boolean, L][]).map(([k, nom]) => <button key={String(k)} type="button" aria-pressed={entier === k} onClick={() => { setEntier(k); setR(null); }}>{t(nom)}</button>)}</div><p className="info petit">{entier ? t(l("Le contenu est un peu réduit pour que les coins restent visibles.", "The content is slightly reduced so that the corners stay visible.")) : t(l("Les coins de la page peuvent être un peu coupés. Le texte garde sa taille.", "The page corners may be slightly cut. The text keeps its size."))}</p></fieldset>
          </div>
        </div>}
      </>}
      <Erreur>{e && t(e)}</Erreur>
      {pret && !r && <button type="button" className="bouton plein" onClick={lancer} disabled={enc || !n}>{enc ? t(l("Préparation…", "Preparing…")) : n > 1 ? t(l(`Redresser ${n} pages`, `Straighten ${n} pages`)) : t(l("Redresser la page", "Straighten the page"))}</button>}
      <Resultat blob={r} nom={`${f?.nom.replace(/\.pdf$/i, "") ?? "document"}-redresse.pdf`} />
    </>
  );
}
