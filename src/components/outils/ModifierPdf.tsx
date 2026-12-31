"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { l } from "@/data/langue";
import { base } from "@/outils/pagePdf";
import { lignes, lire, teinter, type Mot } from "@/outils/pdfWord";
import { moteur, ouvrirPdf, protege } from "@/outils/pdfjs";
import { figer } from "@/outils/censurer";
import { appliquer, type Objet } from "@/outils/retoucher";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, lireImage, poids } from "./commun";
import Planche, { type Zone } from "./Planche";

type Texte = Extract<Objet, { genre: "texte" }>;
type Trouve = Zone & { t?: Omit<Texte, "id" | "p" | "x" | "y" | "l" | "h" | "avant" | "genre">; src?: string };
const police = (f: string): Texte["f"] => (/times|serif|georgia|garamond|roman/i.test(f) && !/sans/i.test(f) ? "times" : /cambria/i.test(f) ? "cambria" : /courier|mono/i.test(f) ? "courier" : /calibri|carlito|aptos/i.test(f) ? "calibri" : "arial");
const charger = (f: Texte["f"]) => { for (const [k, w, s] of [["normal", "400", "normal"], ["gras", "700", "normal"], ["normal-italique", "400", "italic"], ["gras-italique", "700", "italic"]]) { if ([...document.fonts].some((x) => x.family.replace(/"/g, "") === `gare-${f}` && x.weight === w && x.style === s)) continue; const p = new FontFace(`gare-${f}`, `url(${base(`polices/${f}-${k}.ttf`)})`, { weight: w, style: s }); document.fonts.add(p); } };
const mesure = (o: { t: string; c: number; f: string; g: boolean; i: boolean }) => { const g = document.createElement("canvas").getContext("2d")!; g.font = `${o.i ? "italic " : ""}${o.g ? 700 : 400} 100px gare-${o.f}`; const L = o.t.split("\n"); return { l: Math.max(8, ...L.map((x) => (g.measureText(x).width * o.c) / 100)) + 1, h: L.length * o.c * 1.22 }; };

export function ModifierPdf() {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [d, setD] = useState<PDFDocumentProxy | null>(null), [p, setP] = useState(0), [O, setO] = useState<Objet[]>([]), [choisi, setChoisi] = useState<number | null>(null), [Z, setZ] = useState<Trouve[]>([]), [r, setR] = useState<Blob | null>(null), [e, setE] = useState(""), [enc, setEnc] = useState(false), [vide, setVide] = useState(false), suite = useRef(1), photo = useRef<HTMLInputElement>(null), zone = useRef<HTMLTextAreaElement>(null);
  const setObjets = (g: (o: Objet[]) => Objet[]) => { setO(g); setR(null); };
  useEffect(() => () => { d?.loadingTask.destroy(); }, [d]);
  const ouvrir = async (x: File) => { setE(""); setR(null); setO([]); setZ([]); setP(0); setChoisi(null); try { const n = await ouvrirPdf(x); setF(x); setD(n); } catch (q) { setF(null); setD(null); setE(protege(q) ? t(l("Ce PDF est protégé par un mot de passe.", "This PDF is password-protected.")) : t(l("Ce fichier n'a pas pu être lu.", "This file could not be read."))); } };
  /** Repère les lignes de texte et les images de la page affichée. */
  const releve = async (toile: HTMLCanvasElement, k: number) => {
    if (!d) return; const page = await d.getPage(p + 1), { OPS } = await moteur(), q = await lire(page, OPS as unknown as Record<string, number>); teinter(q.M, toile, k);
    const T: Trouve[] = lignes(q.M).flatMap((g, i) => g.cases.map((c, j) => { const long = (a: (m: Mot) => boolean) => c.filter(a).reduce((s, m) => s + m.t.length, 0) > c.reduce((s, m) => s + m.t.length, 0) / 2, m = c.reduce((a, b) => (b.t.length > a.t.length ? b : a)), txt = c.map((m1, n) => (n && m1.x - c[n - 1].r > 0.13 * m1.c && !/\s$/.test(c[n - 1].t) && !/^\s/.test(m1.t) ? " " : "") + m1.t).join(""), taille = Math.round(m.c * 10) / 10; return { cle: `t${i}-${j}`, genre: "texte" as const, nom: txt, x: c[0].x, y: g.y - taille * 0.95, l: Math.max(6, c[c.length - 1].r - c[0].x), h: taille * 1.22, t: { t: txt, c: taille, f: police(m.f), g: long((a) => a.g), i: long((a) => a.i), k: m.k ? `#${m.k}` : "#111111" } }; }));
    const I: Trouve[] = q.I.filter((i) => i.l > 10 && i.h > 10 && !(i.l > q.L * 0.95 && i.h > q.H * 0.95)).map((i, n) => { const c = document.createElement("canvas"); c.width = Math.max(1, i.l * k); c.height = Math.max(1, i.h * k); c.getContext("2d")!.drawImage(toile, i.x * k, i.y * k, i.l * k, i.h * k, 0, 0, c.width, c.height); return { cle: `i${n}`, genre: "image" as const, nom: "", ...i, src: c.toDataURL("image/png") }; });
    setZ([...I, ...T]); setVide(!T.length && !I.length || (!T.length && q.I.some((i) => i.l > q.L * 0.9)));
  };
  const ajoute = (o: Record<string, unknown>) => { const id = suite.current++; setObjets((L) => [...L, { id, p, ...o } as Objet]); setChoisi(id); return id; };
  const surZone = (z: Zone) => { const x = z as Trouve, a = { x: x.x, y: x.y, l: x.l, h: x.h }; if (x.t) { charger(x.t.f); ajoute({ ...a, genre: "texte", ...x.t, avant: { ...a, genre: "texte" } }); setTimeout(() => zone.current?.focus(), 60); } else ajoute({ ...a, genre: "ancienne", src: x.src, avant: { ...a, genre: "image" } }); };
  const o = O.find((x) => x.id === choisi), maj = (c: Partial<Texte>) => setObjets((L) => L.map((x) => (x.id === choisi && x.genre === "texte" ? { ...x, ...c, ...mesure({ ...x, ...c }) } : x)));
  const supprimer = () => { if (!o) return; setObjets((L) => L.flatMap((x): Objet[] => (x.id !== o.id ? [x] : x.avant ? [{ id: x.id, p: x.p, x: x.x, y: x.y, l: x.l, h: x.h, avant: x.avant, genre: "retire" }] : []))); setChoisi(null); }, retablir = () => { setObjets((L) => L.filter((x) => x.id !== choisi)); setChoisi(null); };
  const texte = () => { charger("arial"); const n = { t: t(l("Nouveau texte", "New text")), c: 12, f: "arial" as const, g: false, i: false, k: "#111111" }; ajoute({ genre: "texte", ...n, x: 60, y: 60, ...mesure(n) }); setTimeout(() => zone.current?.select(), 60); };
  const image = async (x: File) => { try { const i = await lireImage(x), k = Math.min(1, 1800 / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = i.naturalWidth * k; c.height = i.naturalHeight * k; c.getContext("2d")!.drawImage(i, 0, 0, c.width, c.height); const type = x.type === "image/jpeg" ? "image/jpeg" : "image/png", b = await new Promise<Blob | null>((ok) => c.toBlob(ok, type, 0.9)); if (b) ajoute({ genre: "image", src: URL.createObjectURL(b), o: b, x: 60, y: 60, l: 160, h: (160 * c.height) / c.width }); } catch { setE(t(l("Cette image n'a pas pu être lue.", "This image could not be read."))); } };
  const enregistrer = async () => { if (!f || !d) return; setEnc(true); setE(""); try { const b = await appliquer(f, d, O.map((x) => (x.genre === "cache" ? { ...x, avant: { x: x.x, y: x.y, l: x.l, h: x.h, genre: "texte" as const } } : x))), P = [...new Set(O.filter((x) => x.genre === "cache").map((x) => x.p))]; setR(P.length ? await figer(b, P) : b); } catch { setE(t(l("Ce PDF n'a pas pu être modifié. Il est peut-être protégé.", "This PDF could not be edited. It may be protected."))); } setEnc(false); };
  const n = O.length, censure = O.some((x) => x.genre === "cache");
  return (
    <>
      {!d && <Depot accept="application/pdf,.pdf" surFichiers={(x) => ouvrir(x[0])} texte={t(l("Choisir un PDF", "Choose a PDF"))} />}
      <Erreur>{e}</Erreur>
      {d && f && <>
        <p className="info"><b>{f.name}</b>, {poids(f.size)}. {vide ? t(l("Cette page est une image, son texte ne peut pas être changé. Vous pouvez en censurer une partie ou écrire par-dessus.", "This page is an image, so its text cannot be changed. You can redact part of it or write on top.")) : t(l("Touchez une ligne ou une image pour la changer, la déplacer ou la supprimer.", "Tap a line or an image to change, move or delete it."))} <button type="button" className="lien-bouton" onClick={() => { setD(null); setF(null); setR(null); setO([]); }}>{t(l("Autre fichier", "Another file"))}</button></p>
        <div className="retouche-barre">
          <div className="actions"><button type="button" className="bouton petit" onClick={texte}><Icone n="texte" />{t(l("Texte", "Text"))}</button><button type="button" className="bouton petit" onClick={() => photo.current?.click()}><Icone n="image" />{t(l("Image", "Image"))}</button><button type="button" className="bouton petit" onClick={() => ajoute({ genre: "surligne", k: "#fde047", x: 60, y: 60, l: 160, h: 16 })}><Icone n="stylo" />{t(l("Surligner", "Highlight"))}</button><button type="button" className="bouton petit" onClick={() => ajoute({ genre: "cache", k: "#111111", x: 60, y: 60, l: 160, h: 20 })}><Icone n="cadre" />{t(l("Censurer", "Redact"))}</button></div>
          <input ref={photo} type="file" className="masque" tabIndex={-1} accept="image/*" aria-label={t(l("Choisir une image", "Choose an image"))} onChange={(x) => { const q = x.target.files?.[0]; if (q) image(q); x.target.value = ""; }} />
          {o && o.genre !== "retire" && <div className="retouche-choix">
            {o.genre === "texte" && <><textarea ref={zone} rows={Math.min(4, o.t.split("\n").length)} value={o.t} aria-label={t(l("Texte de la ligne", "Line text"))} onChange={(x) => maj({ t: x.target.value })} /><div className="reglages"><Champ nom={t(l("Taille", "Size"))}><input type="number" min={4} max={96} step={0.5} value={o.c} onChange={(x) => maj({ c: Math.min(96, Math.max(4, +x.target.value || 4)) })} /></Champ><Champ nom={t(l("Police", "Font"))}><select value={o.f} onChange={(x) => { charger(x.target.value as Texte["f"]); maj({ f: x.target.value as Texte["f"] }); }}><option value="arial">Arial</option><option value="calibri">Calibri</option><option value="times">Times</option><option value="cambria">Cambria</option><option value="courier">Courier</option></select></Champ><Champ nom={t(l("Couleur", "Colour"))}><input type="color" value={o.k} onChange={(x) => maj({ k: x.target.value })} /></Champ><label className="coche"><input type="checkbox" checked={o.g} onChange={(x) => maj({ g: x.target.checked })} />{t(l("Gras", "Bold"))}</label><label className="coche"><input type="checkbox" checked={o.i} onChange={(x) => maj({ i: x.target.checked })} />{t(l("Italique", "Italic"))}</label></div></>}
            {(o.genre === "surligne" || o.genre === "cache") && <div className="reglages"><Champ nom={t(l("Couleur", "Colour"))}><input type="color" value={o.k} onChange={(x) => setObjets((L) => L.map((y) => (y.id === o.id ? ({ ...y, k: x.target.value } as Objet) : y)))} /></Champ></div>}
            <div className="actions"><button type="button" className="bouton petit" onClick={supprimer}>{t(l("Supprimer", "Delete"))}</button>{o.avant && <button type="button" className="bouton petit" onClick={retablir}>{t(l("Remettre comme avant", "Restore original"))}</button>}<button type="button" className="bouton petit" onClick={() => setChoisi(null)}>{t(l("Fini", "Done"))}</button></div>
          </div>}
        </div>
        <Planche d={d} p={p} setP={(x) => { setP(x); setZ([]); }} objets={O} setObjets={setObjets} choisi={choisi} setChoisi={setChoisi} zones={Z} surZone={surZone} surPage={releve} />
        {O.some((x) => x.genre === "retire") && <button type="button" className="bouton petit" onClick={() => setObjets((L) => { const i = L.map((x) => x.genre).lastIndexOf("retire"); return L.filter((_, k) => k !== i); })}>{t(l("Annuler la dernière suppression", "Undo last deletion"))}</button>}
        {!r && <button type="button" className="bouton plein" disabled={!n || enc} onClick={enregistrer}>{enc ? t(l("Enregistrement…", "Saving…")) : n ? t(l(`Enregistrer ${n} changement${n > 1 ? "s" : ""}`, `Save ${n} change${n > 1 ? "s" : ""}`)) : t(l("Aucun changement", "No changes"))}</button>}
        <Resultat blob={r} nom={f.name.replace(/\.pdf$/i, "") + (censure ? "-censure.pdf" : "-modifie.pdf")} />
        {censure && <p className="info">{t(l("Une page censurée devient une image : ce qui est sous le rectangle est effacé pour de bon, et le reste de cette page ne peut plus être sélectionné. Les signets et les propriétés du fichier sont retirés aussi.", "A redacted page becomes an image: whatever is under the box is erased for good, and the rest of that page can no longer be selected. The file's bookmarks and properties are removed too."))}</p>}
        <p className="info petit">{t(l("Le texte changé est vraiment remplacé dans le fichier. La police est la plus proche parmi cinq, elle peut différer un peu de l'originale.", "Changed text is truly replaced in the file. The font is the closest of five and may differ slightly from the original."))}</p>
      </>}
    </>
  );
}
