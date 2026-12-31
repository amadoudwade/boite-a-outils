"use client";

import { useEffect, useRef, useState } from "react";
import { l, type L } from "@/data/langue";
import { entier, redresser, trouverFeuille, type Point, type Rendu } from "@/outils/numeriser";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, enBlob, lireImage } from "./commun";

type Feuille = { id: number; nom: string; img: HTMLImageElement; trouvee: Point[] | null; coins: Point[]; tour: number; rendu: Rendu };
const rendus: [Rendu, L][] = [["photo", l("Photo d'origine", "Original photo")], ["document", l("Document net", "Clean document")], ["gris", l("Gris", "Grey")], ["noir", l("Noir et blanc", "Black and white")]];
let suite = 1;
const pareil = (a: Point[], b: Point[]) => a.every((p, i) => Math.abs(p.x - b[i].x) + Math.abs(p.y - b[i].y) < 0.002);

/** Les coins de la feuille, à déplacer au doigt, à la souris ou au clavier. */
function Coins({ f, change }: { f: Feuille; change: (c: Point[]) => void }) {
  const { t } = useReglages(), boite = useRef<HTMLDivElement>(null), prise = useRef<number | null>(null), noms = [l("en haut à gauche", "top left"), l("en haut à droite", "top right"), l("en bas à droite", "bottom right"), l("en bas à gauche", "bottom left")], c = f.coins;
  const pose = (i: number, x: number, y: number) => change(c.map((p, k) => (k === i ? { x: Math.min(1, Math.max(0, x)), y: Math.min(1, Math.max(0, y)) } : p)));
  const touche = (e: React.KeyboardEvent, i: number) => { const s = e.shiftKey ? 0.04 : 0.008, D: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }; if (D[e.key]) { e.preventDefault(); pose(i, c[i].x + D[e.key][0], c[i].y + D[e.key][1]); } };
  return (
    <div className="coins" ref={boite} style={{ aspectRatio: `${f.img.naturalWidth} / ${f.img.naturalHeight}`, width: `min(100%, ${(28 * f.img.naturalWidth) / f.img.naturalHeight}rem)` }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={f.img.src} alt="" draggable={false} />
      <svg viewBox="0 0 100 100" preserveAspectRatio="none" aria-hidden="true"><path d={`M0 0H100V100H0Z M${c.map((p) => `${p.x * 100} ${p.y * 100}`).join("L")}Z`} fillRule="evenodd" /><polygon points={c.map((p) => `${p.x * 100},${p.y * 100}`).join(" ")} vectorEffect="non-scaling-stroke" /></svg>
      {c.map((p, i) => <button key={i} type="button" style={{ left: `${p.x * 100}%`, top: `${p.y * 100}%` }} aria-label={`${t(l("Coin", "Corner"))} ${t(noms[i])}`} onKeyDown={(e) => touche(e, i)} onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture(e.pointerId); e.currentTarget.focus(); prise.current = i; }} onPointerMove={(e) => { const r = boite.current?.getBoundingClientRect(); if (prise.current === i && r) pose(i, (e.clientX - r.left) / r.width, (e.clientY - r.top) / r.height); }} onPointerUp={() => { prise.current = null; }} onPointerCancel={() => { prise.current = null; }} />)}
    </div>
  );
}
function Vue({ f, petite = false }: { f: Feuille; petite?: boolean }) {
  const { t } = useReglages(), ref = useRef<HTMLCanvasElement>(null);
  useEffect(() => { const h = setTimeout(() => { const c = redresser(f.img, f.coins, f.tour, f.rendu, petite ? 260 : 1000), r = ref.current; if (!r) return; r.width = c.width; r.height = c.height; r.getContext("2d")!.drawImage(c, 0, 0); }, petite ? 60 : 120); return () => clearTimeout(h); }, [f, petite]);
  return <canvas ref={ref} role="img" aria-label={petite ? f.nom : t(l("Aperçu de la page", "Page preview"))} />;
}

/** Des photos aux pages d'un PDF : la feuille est repérée, redressée et blanchie, et tout se corrige à la main. */
export function ImagesPdf() {
  const { t } = useReglages();
  const [F, setF0] = useState<Feuille[]>([]), [choisi, setChoisi] = useState<number | null>(null), [marge, setMarge] = useState(24), [r, setR] = useState<Blob | null>(null), [e, setE] = useState<L | null>(null), [enc, setEnc] = useState(false), [lit, setLit] = useState(false), [mobile, setMobile] = useState(false), photo = useRef<HTMLInputElement>(null), urls = useRef<string[]>([]);
  useEffect(() => { setMobile(matchMedia("(pointer: coarse)").matches); const U = urls.current; return () => { for (const u of U) URL.revokeObjectURL(u); }; }, []);
  const setF = (g: (f: Feuille[]) => Feuille[]) => { setF0(g); setR(null); setE(null); }, f = F.find((x) => x.id === choisi), maj = (x: Partial<Feuille>) => setF((L0) => L0.map((q) => (q.id === choisi ? { ...q, ...x } : q)));
  const ajouter = async (X: File[]) => {
    setLit(true); setE(null); let rate = "", premier = 0;
    for (const x of X) try { const brut = await lireImage(x), k = Math.min(1, 3000 / Math.max(brut.naturalWidth, brut.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(brut.naturalWidth * k); c.height = Math.round(brut.naturalHeight * k); const g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); g.imageSmoothingQuality = "high"; g.drawImage(brut, 0, 0, c.width, c.height); const u = URL.createObjectURL(await enBlob(c, "image/jpeg", 0.93)); urls.current.push(u); const img = new Image(); img.src = u; await img.decode(); const q = trouverFeuille(c, c.width, c.height); c.width = 0; const id = suite++; premier ||= id; setF((L0) => [...L0, { id, nom: x.name, img, trouvee: q, coins: q ?? entier, tour: 0, rendu: q ? "document" : "photo" }]); } catch { rate = x.name; }
    setLit(false); if (premier) setChoisi((c) => c ?? premier); if (rate) setE(l(`« ${rate} » n'a pas pu être lue.`, `“${rate}” could not be read.`));
  };
  const bouge = (i: number, d: number) => setF((L0) => { const c = [...L0], [x] = c.splice(i, 1); c.splice(i + d, 0, x); return c; });
  const lancer = async () => {
    setEnc(true); setE(null); await new Promise((ok) => setTimeout(ok, 30));
    try {
      const { PDFDocument } = await import("pdf-lib"), d = await PDFDocument.create();
      for (const x of F) { const c = redresser(x.img, x.coins, x.tour, x.rendu, 2200), png = x.rendu === "noir" ? await enBlob(c, "image/png") : null, jpg = await enBlob(c, "image/jpeg", 0.86), i = png && png.size < jpg.size ? await d.embedPng(await png.arrayBuffer()) : await d.embedJpg(await jpg.arrayBuffer()), [W, H] = c.width > c.height ? [841.89, 595.28] : [595.28, 841.89], m = marge, q = Math.min((W - 2 * m) / c.width, (H - 2 * m) / c.height); d.addPage([W, H]).drawImage(i, { x: (W - c.width * q) / 2, y: (H - c.height * q) / 2, width: c.width * q, height: c.height * q }); c.width = 0; }
      d.setProducer("Boîte à outils"); setR(new Blob([(await d.save()) as BlobPart], { type: "application/pdf" }));
    } catch { setE(l("Le PDF n'a pas pu être créé. Essayez avec moins de photos à la fois.", "The PDF could not be created. Try with fewer photos at a time.")); } setEnc(false);
  };
  return (
    <>
      <Depot accept="image/*" multiple surFichiers={ajouter} texte={F.length ? t(l("Ajouter des photos", "Add photos")) : t(l("Choisir des photos ou des images", "Choose photos or images"))} />
      {mobile && <button type="button" className="bouton" onClick={() => photo.current?.click()}><Icone n="camera" />{t(l("Photographier une page", "Photograph a page"))}</button>}
      <input ref={photo} type="file" className="masque" tabIndex={-1} accept="image/*" capture="environment" aria-label={t(l("Photographier une page", "Photograph a page"))} onChange={(x) => { const q = [...(x.target.files ?? [])]; x.target.value = ""; if (q.length) ajouter(q); }} />
      {!F.length && !lit && <ul className="deux-sens"><li><b>{t(l("Un papier photographié", "A photographed paper"))}</b><p>{t(l("La feuille est repérée, redressée et blanchie toute seule.", "The sheet is found, straightened and whitened by itself."))}</p></li><li><b>{t(l("Des images", "Images"))}</b><p>{t(l("Elles deviennent les pages d'un PDF au format A4.", "They become the pages of an A4 PDF."))}</p></li></ul>}
      {lit && <p className="info" role="status">{t(l("Recherche de la feuille…", "Looking for the sheet…"))}</p>}
      {F.length > 0 && <ol className="feuilles">{F.map((x, i) => <li key={x.id} className={x.id === choisi ? "choisie" : ""}><button type="button" className="feuille-vue" aria-pressed={x.id === choisi} aria-label={`${t(l("Page", "Page"))} ${i + 1}, ${x.nom}`} onClick={() => setChoisi(x.id === choisi ? null : x.id)}><Vue f={x} petite /></button><span><button type="button" className="rond" disabled={!i} onClick={() => bouge(i, -1)} aria-label={`${t(l("Monter", "Move up"))} ${x.nom}`}><Icone n="haut" taille={16} /></button><b>{i + 1}</b><button type="button" className="rond" disabled={i === F.length - 1} onClick={() => bouge(i, 1)} aria-label={`${t(l("Descendre", "Move down"))} ${x.nom}`}><Icone n="bas" taille={16} /></button><button type="button" className="rond" onClick={() => { setF((L0) => L0.filter((q) => q.id !== x.id)); if (x.id === choisi) setChoisi(null); }} aria-label={`${t(l("Retirer", "Remove"))} ${x.nom}`}><Icone n="croix" taille={16} /></button></span></li>)}</ol>}
      {f && <section className="numeriser" aria-label={t(l("Régler la page", "Adjust the page"))}>
        <div><p className="info">{pareil(f.coins, entier) ? t(l("L'image entière est gardée. Placez les coins sur la feuille pour la redresser.", "The whole image is kept. Place the corners on the sheet to straighten it.")) : f.trouvee && pareil(f.coins, f.trouvee) ? t(l("Feuille repérée. Si un coin est mal placé, tirez-le.", "Sheet found. If a corner is misplaced, drag it.")) : t(l("Coins placés à la main.", "Corners placed by hand."))}</p><Coins f={f} change={(coins) => maj({ coins })} />
          <div className="actions"><button type="button" className="bouton petit" disabled={pareil(f.coins, entier)} onClick={() => maj({ coins: entier })}><Icone n="agrandir" taille={18} />{t(l("Image entière", "Whole image"))}</button>{f.trouvee && <button type="button" className="bouton petit" disabled={pareil(f.coins, f.trouvee)} onClick={() => maj({ coins: f.trouvee! })}><Icone n="cadre" taille={18} />{t(l("Feuille repérée", "Found sheet"))}</button>}<button type="button" className="bouton petit" onClick={() => maj({ tour: (f.tour + 90) % 360 })}><Icone n="actualiser" taille={18} />{t(l("Tourner", "Rotate"))}</button></div></div>
        <div className="numeriser-vue"><Vue f={f} /><Champ nom={t(l("Rendu", "Look"))}><select value={f.rendu} onChange={(x) => maj({ rendu: x.target.value as Rendu })}>{rendus.map(([k, n]) => <option key={k} value={k}>{t(n)}</option>)}</select></Champ>{F.length > 1 && <button type="button" className="bouton petit" onClick={() => setF((L0) => L0.map((q) => ({ ...q, rendu: f.rendu })))}>{t(l("Ce rendu pour toutes les pages", "This look for all pages"))}</button>}</div>
      </section>}
      {F.length > 0 && <div className="reglages"><Champ nom={t(l("Marge", "Margin"))}><select value={marge} onChange={(x) => { setMarge(+x.target.value); setR(null); }}><option value={0}>{t(l("Aucune", "None"))}</option><option value={24}>{t(l("Fine", "Narrow"))}</option><option value={54}>{t(l("Large", "Wide"))}</option></select></Champ></div>}
      <Erreur>{e && t(e)}</Erreur>
      {F.length > 0 && !r && <button type="button" className="bouton plein" onClick={lancer} disabled={enc || lit}>{enc ? t(l("Préparation…", "Preparing…")) : F.length > 1 ? t(l(`Créer le PDF, ${F.length} pages`, `Create the PDF, ${F.length} pages`)) : t(l("Créer le PDF", "Create the PDF"))}</button>}
      <Resultat blob={r} nom={F.length && !pareil(F[0].coins, entier) ? "numerisation.pdf" : "images.pdf"} />
    </>
  );
}
