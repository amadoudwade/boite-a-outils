"use client";

import { useEffect, useState } from "react";
import { l, type L } from "@/data/langue";
import { alleger, enImages } from "@/outils/alleger";
import { ouvrirPdf, protege } from "@/outils/pdfjs";
import type { Bilan } from "@/outils/pdfWord";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, poids } from "./commun";
import { lirePages } from "./Documents";

const illisible = l("Ce fichier n'a pas pu être lu. Il est peut-être abîmé.", "This file could not be read. It may be damaged."), cadenas = l("Ce PDF est protégé par un mot de passe. Retirez-le avec l'outil « Protéger ou déverrouiller un PDF », puis recommencez.", "This PDF is password-protected. Remove the password with the “Protect or unlock a PDF” tool, then try again.");
function Avance({ p, texte }: { p: number; texte: string }) { return <div className="avance" role="status"><div className="force"><i style={{ width: `${Math.round(p * 100)}%` }} /></div><p className="info">{texte}</p></div>; }

type Genre = "word" | "excel" | "ppt";
const genres: [Genre, string, string][] = [["word", "Word", ".docx"], ["excel", "Excel", ".xlsx"], ["ppt", "PowerPoint", ".pptx"]];
type Fait = { blob: Blob; nom: string; quoi: string; dit: L; plus?: L | null };
const s1 = (n: number) => (n > 1 ? "s" : "");
/** Word, Excel et PowerPoint vers PDF, et PDF vers l'un des trois. Le sens est choisi d'après le fichier. */
export function Convertir() {
  const { t, langue } = useReglages();
  const [f, setF] = useState<File | null>(null), [vers, setVers] = useState<Genre>("word"), [ensemble, setEnsemble] = useState(false), [r, setR] = useState<Fait | null>(null), [e, setE] = useState<L | null>(null), [av, setAv] = useState<[number, number] | null>(null), pdf = !!f && (/\.pdf$/i.test(f.name) || f.type === "application/pdf");
  const lancer = async (x: File, but: Genre | null) => {
    setR(null); setE(null); setAv([0, 1]); const suivre = (n: number, s: number) => setAv([n, s]), nu = x.name.replace(/\.\w+$/, ""), scan = (b: Blob, ext: string, quoi: string, dit: L, vides: number): Fait => ({ blob: b, nom: nu + ext, quoi, dit, plus: vides ? l(`${vides} page${s1(vides)} sans texte, sûrement scannée${s1(vides)}.`, `${vides} page${s1(vides)} without text, probably scanned.`) : null });
    const photo = l("Ce PDF est une photo ou un scan : il ne contient aucun texte à récupérer. Essayez l'outil « Image en texte ».", "This PDF is a photo or scan: it has no text to recover. Try the “Image to text” tool.");
    try {
      if (but === "word") { const { pdfEnWord } = await import("@/outils/pdfWord"), q: Bilan = await pdfEnWord(x, suivre); if (!q.mots) setE(photo); else setR(scan(q.blob, ".docx", "Word", l([`${q.mots} mots récupérés`, q.tableaux && `${q.tableaux} tableau${q.tableaux > 1 ? "x" : ""}`, q.images && `${q.images} image${s1(q.images)}`].filter(Boolean).join(", ") + ".", [`${q.mots} words recovered`, q.tableaux && `${q.tableaux} table${s1(q.tableaux)}`, q.images && `${q.images} image${s1(q.images)}`].filter(Boolean).join(", ") + "."), q.vides)); }
      else if (but === "excel") { const { pdfEnExcel } = await import("@/outils/pdfExcel"), q = await pdfEnExcel(x, langue, ensemble, suivre); if (!q.feuilles) setE(photo); else setR(scan(q.blob, ".xlsx", "Excel", l(`${q.feuilles} feuille${s1(q.feuilles)}, ${q.rangees} ligne${s1(q.rangees)}, ${q.nombres} nombre${s1(q.nombres)} prêt${s1(q.nombres)} à calculer.`, `${q.feuilles} sheet${s1(q.feuilles)}, ${q.rangees} row${s1(q.rangees)}, ${q.nombres} number${s1(q.nombres)} ready for calculation.`), q.vides)); }
      else if (but === "ppt") { const { pdfEnPpt } = await import("@/outils/pdfPpt"), q = await pdfEnPpt(x, nu, suivre); setR(scan(q.blob, ".pptx", "PowerPoint", l(`${q.pages} diapositive${s1(q.pages)}, ${q.mots} mot${s1(q.mots)} modifiable${s1(q.mots)}. Les dessins forment le fond de la diapositive.`, `${q.pages} slide${s1(q.pages)}, ${q.mots} editable word${s1(q.mots)}. Drawings form the slide background.`), q.vides)); }
      else if (/\.docx$/i.test(x.name)) { const { wordEnPdf } = await import("@/outils/word"), q = await wordEnPdf(x); setR({ blob: q.blob, nom: `${nu}.pdf`, quoi: "PDF", dit: l(`${q.pages} page${s1(q.pages)}. Le texte reste sélectionnable.`, `${q.pages} page${s1(q.pages)}. The text stays selectable.`) }); }
      else if (/\.(xlsx|xlsm)$/i.test(x.name)) { const { excelEnPdf } = await import("@/outils/excelPdf"), q = await excelEnPdf(x, langue); setR({ blob: q.blob, nom: `${nu}.pdf`, quoi: "PDF", dit: l(`${q.feuilles} feuille${s1(q.feuilles)}, ${q.pages} page${s1(q.pages)}. Le texte reste sélectionnable.`, `${q.feuilles} sheet${s1(q.feuilles)}, ${q.pages} page${s1(q.pages)}. The text stays selectable.`), plus: q.oublis ? l(`${q.oublis} élément${s1(q.oublis)} non repris : les formes dessinées et certains graphiques rares.`, `${q.oublis} item${s1(q.oublis)} left out: drawn shapes and some rare charts.`) : null }); }
      else { const { pptEnPdf } = await import("@/outils/pptPdf"), q = await pptEnPdf(x, langue, suivre); setR({ blob: q.blob, nom: `${nu}.pdf`, quoi: "PDF", dit: l(`${q.pages} diapositive${s1(q.pages)}. Le texte reste sélectionnable.`, `${q.pages} slide${s1(q.pages)}. The text stays selectable.`), plus: q.oublis ? l(`${q.oublis} élément${s1(q.oublis)} simplifié${s1(q.oublis)} ou non repris, comme un graphique ou une forme rare.`, `${q.oublis} item${s1(q.oublis)} simplified or left out, such as a chart or a rare shape.`) : null }); }
    } catch (q) { setE(protege(q) ? cadenas : /vide/.test(String(q)) ? l("Ce fichier ne contient rien à convertir.", "This file has nothing to convert.") : /trop/.test(String(q)) ? l("Ce classeur est trop grand : au plus 20 000 lignes par feuille.", "This workbook is too large: at most 20,000 rows per sheet.") : illisible); } setAv(null);
  };
  const ouvrir = (x: File) => {
    setF(null); setR(null); setE(null); const vieux = /\.(doc|xls|ppt)$/i.exec(x.name)?.[1].toLowerCase(); if (vieux) { const [a, n] = ({ doc: ["Word", "docx"], xls: ["Excel", "xlsx"], ppt: ["PowerPoint", "pptx"] } as Record<string, string[]>)[vieux]; setE(l(`Ce fichier est au vieux format .${vieux}. Ouvrez-le dans ${a}, enregistrez-le en .${n}, puis recommencez.`, `This file is in the old .${vieux} format. Open it in ${a}, save it as .${n}, then try again.`)); return; }
    const p = /\.pdf$/i.test(x.name) || x.type === "application/pdf"; if (!p && !/\.(docx|xlsx|xlsm|pptx)$/i.test(x.name)) { setE(l("Choisissez un PDF, un Word (.docx), un Excel (.xlsx) ou un PowerPoint (.pptx).", "Choose a PDF, Word (.docx), Excel (.xlsx) or PowerPoint (.pptx) file.")); return; } setF(x); if (!p) lancer(x, null);
  };
  const occupe = av !== null, bon = r?.quoi === "Excel";
  return (
    <>
      <Depot accept=".docx,.xlsx,.xlsm,.pptx,.pdf,application/pdf" surFichiers={(x) => ouvrir(x[0])} texte={f ? t(l("Un autre fichier", "Another file")) : t(l("Choisir un fichier", "Choose a file"))} />
      {!f && <ul className="deux-sens"><li><b>Word, Excel, PowerPoint → PDF</b><p>{t(l("Pour envoyer ou imprimer un document figé.", "To send or print a fixed document."))}</p></li><li><b>PDF → Word, Excel, PowerPoint</b><p>{t(l("Pour corriger quand vous n'avez plus l'original.", "To edit when you no longer have the original."))}</p></li></ul>}
      {f && <p className="info"><b>{f.name}</b>, {poids(f.size)}</p>}
      {pdf && f && <div className="convertir"><div className="segments large" role="group" aria-label={t(l("Convertir en", "Convert to"))}>{genres.map(([k, n]) => <button key={k} type="button" aria-pressed={vers === k} disabled={occupe} onClick={() => { setVers(k); setR(null); setE(null); }}>{n}</button>)}</div>
        <p className="info">{vers === "word" ? t(l("Pour corriger un texte : paragraphes, titres, listes et tableaux.", "To edit a text: paragraphs, headings, lists and tables.")) : vers === "excel" ? t(l("Pour reprendre des tableaux de chiffres et refaire les calculs.", "To reuse tables of figures and redo the calculations.")) : t(l("Pour reprendre une présentation : une diapositive par page.", "To reuse a presentation: one slide per page."))}</p>
        {vers === "excel" && <label className="coche"><input type="checkbox" checked={ensemble} disabled={occupe} onChange={(x) => { setEnsemble(x.target.checked); setR(null); }} />{t(l("Mettre toutes les pages sur une seule feuille", "Put all pages on a single sheet"))}</label>}
        {!r && !occupe && <button type="button" className="bouton plein" onClick={() => lancer(f, vers)}>{t(l(`Convertir en ${genres.find((g) => g[0] === vers)![1]}`, `Convert to ${genres.find((g) => g[0] === vers)![1]}`))}</button>}</div>}
      {av && <Avance p={av[0] / av[1]} texte={av[0] ? t(l(`Page ${av[0]} sur ${av[1]}…`, `Page ${av[0]} of ${av[1]}…`)) : t(l("Mise en page…", "Laying out…"))} />}
      <Erreur>{e && t(e)}</Erreur>
      {r && <><Resultat blob={r.blob} nom={r.nom}><span>{r.quoi}</span></Resultat><p className="info">{t(r.dit)}{r.plus && ` ${t(r.plus)}`}</p></>}
      <p className="info petit">{bon ? t(l("Vérifiez les totaux et quelques lignes : un PDF ne dit pas où sont ses colonnes, l'outil les devine.", "Check the totals and a few rows: a PDF does not say where its columns are, the tool works them out.")) : t(l("Relisez toujours le résultat : une mise en page complexe, des zones de texte ou des formes peuvent bouger ou manquer.", "Always check the result: complex layouts, text boxes or shapes may move or go missing."))}</p>
    </>
  );
}

/** Réparer : on relit le fichier morceau par morceau, puis on dit franchement ce qui a pu être sauvé. */
function Reparer({ depart }: { depart: File | null }) {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [r, setR] = useState<{ blob: Blob; pages: number; vides: number; images: boolean; sain: boolean } | null>(null), [e, setE] = useState<L | null>(null), [av, setAv] = useState<number | null>(null);
  const lancer = async (x: File) => { setF(x); setR(null); setE(null); setAv(0); try { const { etatPdf, reparer } = await import("@/outils/qpdf"); if ((await etatPdf(x)) === "ouverture") setE(cadenas); else { const q = await reparer(x, setAv); if (q) setR(q); else setE(l("Ce fichier est trop abîmé : aucune page n'a pu être retrouvée. Demandez-en une nouvelle copie, ou cherchez une ancienne version.", "This file is too damaged: no page could be recovered. Ask for a new copy, or look for an older version.")); } } catch { setE(l("Le moteur n'a pas pu se charger. Vérifiez votre connexion, puis recommencez.", "The engine could not load. Check your connection, then try again.")); } setAv(null); };
  useEffect(() => { if (depart) lancer(depart); }, [depart]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <>
      <Depot accept="application/pdf,.pdf" surFichiers={(x) => lancer(x[0])} texte={t(l("Choisir le PDF abîmé", "Choose the damaged PDF"))} />
      {f && <p className="info"><b>{f.name}</b>, {poids(f.size)}</p>}{av !== null && <Avance p={av} texte={t(l("Réparation en cours…", "Repairing…"))} />}<Erreur>{e && t(e)}</Erreur>
      {r && f && <Resultat blob={r.blob} nom={f.name.replace(/\.pdf$/i, "") + "-repare.pdf"}><p>{r.sain ? t(l("Ce PDF ne semble pas abîmé. Voici tout de même une copie remise au propre.", "This PDF does not seem damaged. Here is a cleaned-up copy anyway.")) : <><b>{t(l(`${r.pages} page${r.pages > 1 ? "s retrouvées" : " retrouvée"}.`, `${r.pages} page${r.pages > 1 ? "s" : ""} recovered.`))}</b> {r.vides > 0 ? t(l(`${r.vides === r.pages && r.pages > 1 ? "Toutes sont vides" : r.vides > 1 ? `${r.vides} sont vides` : "Une est vide"} : ce contenu était dans la partie perdue.`, `${r.vides === r.pages && r.pages > 1 ? "All are" : r.vides > 1 ? `${r.vides} are` : "One is"} empty: that content was in the lost part.`)) : ""} {r.images ? t(l("Elles ont dû être transformées en images : le texte n'est plus sélectionnable.", "They had to be turned into images: the text can no longer be selected.")) : ""} {t(l("Comparez avec ce que vous attendiez : une partie du contenu peut manquer.", "Compare with what you expected: some content may be missing."))}</>}</p></Resultat>}
      <p className="info petit">{t(l("Un fichier coupé pendant un téléchargement ou une copie se répare souvent. Un fichier vidé ou remplacé, jamais.", "A file cut off during a download or copy can often be repaired. An emptied or overwritten file never can."))}</p>
    </>
  );
}
export function CompresserPdf() {
  const { t } = useReglages(), [quoi, setQuoi] = useState<"alleger" | "reparer">("alleger"), [passe, setPasse] = useState<File | null>(null);
  return <><div className="segments large" role="group" aria-label={t(l("Que voulez-vous faire ?", "What do you want to do?"))}><button type="button" aria-pressed={quoi === "alleger"} onClick={() => setQuoi("alleger")}>{t(l("Alléger", "Compress"))}</button><button type="button" aria-pressed={quoi === "reparer"} onClick={() => { setPasse(null); setQuoi("reparer"); }}>{t(l("Réparer", "Repair"))}</button></div>{quoi === "alleger" ? <Alleger reparer={(x) => { setPasse(x); setQuoi("reparer"); }} /> : <Reparer depart={passe} />}</>;
}

const buts: [string, L][] = [["0", l("Bonne qualité", "Good quality")], ["2", l("Petit fichier", "Small file")], ["o5", l("Moins de 5 Mo", "Under 5 MB")], ["o2", l("Moins de 2 Mo", "Under 2 MB")], ["o1", l("Moins de 1 Mo", "Under 1 MB")]];
function Alleger({ reparer }: { reparer: (f: File) => void }) {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [but, setBut] = useState("0"), [im, setIm] = useState(false), [r, setR] = useState<{ blob: Blob; aplati: boolean; atteint: boolean } | null>(null), [e, setE] = useState<L | null>(null), [av, setAv] = useState<number | null>(null);
  const lancer = async () => { if (!f) return; setR(null); setE(null); setAv(0); try { setR(await alleger(f, but[0] === "o" ? { octets: +but[1] * 1e6, images: im } : { niveau: +but }, setAv)); } catch (q) { setE(protege(q) || String(q).includes("encrypt") ? cadenas : illisible); } setAv(null); };
  const gain = r && f ? Math.round(100 * (1 - r.blob.size / f.size)) : 0;
  return (
    <>
      <Depot accept="application/pdf,.pdf" surFichiers={(x) => { setF(x[0]); setR(null); setE(null); }} texte={t(l("Choisir un PDF", "Choose a PDF"))} />
      {f && <><p className="info"><b>{f.name}</b>, {poids(f.size)}</p><div className="reglages"><Champ nom={t(l("Résultat voulu", "Wanted result"))}><select value={but} onChange={(x) => { setBut(x.target.value); setR(null); }}>{buts.map(([k, n]) => <option key={k} value={k}>{t(n)}</option>)}</select></Champ></div>{but[0] === "o" && <label className="coche"><input type="checkbox" checked={im} onChange={(x) => { setIm(x.target.checked); setR(null); }} />{t(l("Si besoin, transformer les pages en images : le texte ne sera plus sélectionnable", "If needed, turn pages into images: text will no longer be selectable"))}</label>}</>}
      {av !== null && <Avance p={av} texte={t(l("Allègement en cours…", "Compressing…"))} />}<Erreur>{e && t(e)}</Erreur>{e === illisible && f && <button type="button" className="bouton" onClick={() => reparer(f)}>{t(l("Essayer de le réparer", "Try to repair it"))}</button>}
      {f && !r && av === null && <button type="button" className="bouton plein" onClick={lancer}>{t(l("Alléger ce PDF", "Compress this PDF"))}</button>}
      {r && f && <>{gain > 1 ? <><p className="info"><b>{t(l(`${gain} % plus léger`, `${gain}% lighter`))}</b> : {poids(f.size)} → {poids(r.blob.size)}.{r.aplati && ` ${t(l("Les pages sont devenues des images.", "The pages were turned into images."))}`}</p><Resultat blob={r.blob} nom={f.name.replace(/\.pdf$/i, "") + "-leger.pdf"} /></> : <p className="info">{t(l("Ce PDF est déjà léger : il n'y a rien à gagner sans l'abîmer.", "This PDF is already light: there is nothing to gain without damaging it."))}</p>}
        {!r.atteint && <p className="info">{im ? t(l("L'objectif n'est pas atteint. Séparez le document avec l'outil « Extraire des pages ».", "The target was not reached. Split the document with the “Extract pages” tool.")) : t(l("L'objectif n'est pas atteint. Cochez la case ci-dessus pour aller plus loin.", "The target was not reached. Tick the box above to go further."))}</p>}</>}
      <p className="info petit">{t(l("Seules les photos du document sont réduites. Un PDF fait surtout de texte ne peut presque pas maigrir.", "Only the photos in the document are reduced. A mostly-text PDF can hardly shrink."))}</p>
    </>
  );
}

export function PdfImages() {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [n, setN] = useState(0), [s, setS] = useState(""), [type, setType] = useState<"image/jpeg" | "image/png">("image/jpeg"), [larg, setLarg] = useState(1600), [r, setR] = useState<{ images: { nom: string; blob: Blob }[]; zip: Blob | null } | null>(null), [vues, setVues] = useState<string[]>([]), [e, setE] = useState<L | null>(null), [av, setAv] = useState<[number, number] | null>(null);
  useEffect(() => { const u = (r?.images ?? []).slice(0, 6).map((x) => URL.createObjectURL(x.blob)); setVues(u); return () => u.forEach((x) => URL.revokeObjectURL(x)); }, [r]);
  const ouvrir = async (x: File) => { setR(null); setE(null); try { const d = await ouvrirPdf(x); setF(x); setN(d.numPages); setS(""); await d.loadingTask.destroy(); } catch (q) { setF(null); setE(protege(q) ? cadenas : illisible); } };
  const lancer = async () => { if (!f) return; const P = s.trim() ? lirePages(s, n) : null; if (s.trim() && !P) { setE(l(`Écrivez des pages entre 1 et ${n}, par exemple : 1-3, 5.`, `Write pages between 1 and ${n}, for example: 1-3, 5.`)); return; } setE(null); setR(null); setAv([0, 1]); try { setR(await enImages(f, P, type, larg, (a, b) => setAv([a, b]))); } catch { setE(illisible); } setAv(null); };
  const nom = f?.name.replace(/\.pdf$/i, "") ?? "pages";
  return (
    <>
      <Depot accept="application/pdf,.pdf" surFichiers={(x) => ouvrir(x[0])} texte={t(l("Choisir un PDF", "Choose a PDF"))} />
      {f && <><p className="info"><b>{f.name}</b>, {n} page{n > 1 ? "s" : ""}</p><div className="reglages">{n > 1 && <Champ nom={t(l("Pages, toutes si vide", "Pages, all if empty"))}><input value={s} onChange={(x) => { setS(x.target.value); setR(null); }} placeholder="1-3, 5" /></Champ>}<Champ nom={t(l("Format", "Format"))}><select value={type} onChange={(x) => { setType(x.target.value as "image/png"); setR(null); }}><option value="image/jpeg">{t(l("JPG, léger", "JPG, light"))}</option><option value="image/png">{t(l("PNG, très net", "PNG, very sharp"))}</option></select></Champ><Champ nom={t(l("Taille", "Size"))}><select value={larg} onChange={(x) => { setLarg(+x.target.value); setR(null); }}><option value={1080}>{t(l("WhatsApp", "WhatsApp"))}</option><option value={1600}>{t(l("Écran", "Screen"))}</option><option value={2480}>{t(l("Impression", "Print"))}</option></select></Champ></div></>}
      {av && <Avance p={av[0] / av[1]} texte={t(l(`Page ${av[0] || 1} sur ${av[1]}…`, `Page ${av[0] || 1} of ${av[1]}…`))} />}<Erreur>{e && t(e)}</Erreur>
      {f && !r && !av && <button type="button" className="bouton plein" onClick={lancer}>{t(l("Créer les images", "Create the images"))}</button>}
      {r && <>{r.zip ? <Resultat blob={r.zip} nom={`${nom}-images.zip`}><span>{t(l(`${r.images.length} images`, `${r.images.length} images`))}</span></Resultat> : <Resultat blob={r.images[0].blob} nom={`${nom}-${r.images[0].nom}`} />}<div className="vignettes">{vues.map((u, i) => <a key={u} href={u} download={`${nom}-${r.images[i].nom}`} aria-label={`${t(l("Télécharger", "Download"))} ${r.images[i].nom}`}>{/* eslint-disable-next-line @next/next/no-img-element */}<img src={u} alt="" /></a>)}</div>{r.images.length > 1 && <p className="info petit">{t(l("Touchez une page pour la télécharger seule.", "Tap a page to download it on its own."))}</p>}</>}
    </>
  );
}
