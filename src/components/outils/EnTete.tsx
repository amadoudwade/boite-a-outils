"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useMemo, useRef, useState } from "react";
import { l, type L } from "@/data/langue";
import { actif, dejaBande, feuilleBlanche, numeroter, poserPdf, poserWord, vide, type Bande, type Image, type Infos, type Reglage } from "@/outils/entete";
import { apercuExcel, estExcel, poserExcel } from "@/outils/enteteExcel";
import { dessiner, ouvrirPdf, protege } from "@/outils/pdfjs";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, lireImage, poids } from "./commun";
import { Garder, VersApercu, useBrouillon } from "./Papier";

const infos0: Infos = { nom: "", metier: "", adresse: "", telephone: "", mail: "", site: "", ninea: "", rc: "", logo: null, couleur: "#1e3a6e" }, bande0: Bande = { genre: "infos", image: null, bords: true, hauteur: 30 };
const depart: Reglage = { infos: infos0, haut: bande0, bas: { ...bande0, hauteur: 18 }, centre: false, trait: true, numeros: false, pages: "toutes", place: true };
const exemple: Infos = { ...infos0, nom: "Société Fictive", metier: "Fournitures de bureau", adresse: "Zone industrielle, Thiès", telephone: "33 000 00 00", mail: "contact@exemple.sn", site: "exemple.sn", ninea: "0000000 0X0", rc: "SN-THS-2026-B-0000" };
const couleurs: [string, L][] = [["#1e3a6e", l("Bleu nuit", "Midnight blue")], ["#304f9f", l("Bleu", "Blue")], ["#111827", l("Noir", "Black")], ["#166534", l("Vert", "Green")], ["#9a3412", l("Brique", "Brick")]];
/** Réduit une image à une taille raisonnable, sans perdre sa transparence. */
async function alleger(f: File, max: number): Promise<Image> { const i = await lireImage(f), k = Math.min(1, max / Math.max(i.naturalWidth, i.naturalHeight)), c = document.createElement("canvas"); c.width = Math.max(1, Math.round((i.naturalWidth || 800) * k)); c.height = Math.max(1, Math.round((i.naturalHeight || 300) * k)); const g = c.getContext("2d")!; g.imageSmoothingQuality = "high"; g.drawImage(i, 0, 0, c.width, c.height); return { src: f.type === "image/jpeg" ? c.toDataURL("image/jpeg", 0.92) : c.toDataURL("image/png"), l: c.width, h: c.height }; }

export function EnTete() {
  const { t } = useReglages(), B = useBrouillon<Reglage>("ct-entete", depart), v = B.v, set = (m: Partial<Reglage>) => B.setV({ ...v, ...m }), i = v.infos, setI = (m: Partial<Infos>) => set({ infos: { ...i, ...m } });
  const [f, setF] = useState<File | null>(null), [pdf, setPdf] = useState<Blob | null>(null), [word, setWord] = useState<Blob | null>(null), [e, setE] = useState<L | null>(null), [enc, setEnc] = useState(false), [sansPdf, setSansPdf] = useState(false), [d, setD] = useState<PDFDocumentProxy | null>(null), [p, setP] = useState(0), toile = useRef<HTMLCanvasElement>(null), logo = useRef<HTMLInputElement>(null), tour = useRef(0);
  const estWord = !!f && /\.docx$/i.test(f.name), excel = !!f && estExcel(f.name), pret = actif(v.haut, i) || actif(v.bas, i), saisie = v.haut.genre === "infos" || v.bas.genre === "infos", nom = f?.name.replace(/\.(pdf|docx|xls[xm])$/i, "") ?? "papier-a-en-tete", cle = useMemo(() => JSON.stringify(v), [v]);
  // Le document est refait à chaque réglage : l'aperçu montre le vrai fichier, pas une imitation
  useEffect(() => {
    const n = ++tour.current; setPdf(null); setWord(null); const h = setTimeout(async () => {
      setEnc(true); setE(null);
      try {
        let w: Blob | null = null, r: Blob, seul = false; const source = f ?? (await feuilleBlanche());
        if (excel) { const c = pret ? await poserExcel(f!, v) : null; w = c?.blob ?? null; r = await apercuExcel(v, c?.W, c?.H); seul = true; } else if (estWord) { const { wordEnPdf } = await import("@/outils/word"), une = pret && v.pages === "premiere", num = pret && !une && v.numeros && actif(v.bas, i) && v.bas.genre === "infos"; w = pret ? await poserWord(f!, v) : f!; r = (await wordEnPdf(new File([num ? await poserWord(f!, { ...v, numeros: false }) : w], f!.name), une)).blob; seul = une && (await dejaBande(f!)); if (num) r = await numeroter(r); } else r = pret ? await poserPdf(source, v) : source;
        const q = await ouvrirPdf(r); if (n !== tour.current) { void q.loadingTask.destroy(); return; }
        setD((x) => { void x?.loadingTask.destroy(); return q; }); setP((x) => Math.min(x, q.numPages - 1)); setSansPdf(seul); if (pret) { setPdf(seul ? null : r); setWord(w); }
      } catch (x) { if (n === tour.current) setE(/^Error: long/.test(String(x)) ? l("Excel limite chaque en-tête à 255 signes. Raccourcissez vos informations.", "Excel limits each header to 255 characters. Shorten your details.") : protege(x) || /encrypt/i.test(String(x)) ? l("Ce document est protégé par un mot de passe.", "This document is password-protected.") : l("Ce fichier n'a pas pu être préparé. Choisissez un PDF, un Word .docx ou un Excel .xlsx.", "This file could not be prepared. Choose a PDF, a .docx Word file or an .xlsx Excel file.")); }
      if (n === tour.current) setEnc(false);
    }, 500); return () => clearTimeout(h);
  }, [cle, f]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { let mort = false; if (d) (async () => { const { toile: c } = await dessiner(await d.getPage(p + 1), { largeur: 1100 }), z = toile.current; if (mort || !z) return; z.width = c.width; z.height = c.height; z.getContext("2d")!.drawImage(c, 0, 0); })().catch(() => {}); return () => { mort = true; }; }, [d, p]);
  const illisible = l("Cette image n'a pas pu être lue.", "This image could not be read."), prendre = async (x: File | undefined, max: number, sur: (q: Image) => void) => { if (!x) return; try { sur(await alleger(x, max)); setE(null); } catch { setE(illisible); } };
  const ce = (k: "nom" | "metier" | "adresse" | "telephone" | "mail" | "site" | "ninea" | "rc", n: L, ph?: L) => <Champ nom={t(n)} large><input value={i[k]} maxLength={120} placeholder={ph && t(ph)} onChange={(x) => setI({ [k]: x.target.value })} /></Champ>;
  const bande = (k: "haut" | "bas", titre: L) => { const b = v[k], poser = (m: Partial<Bande>) => set({ [k]: { ...b, ...m } } as Partial<Reglage>); return (
    <div className="bande">
      <h3>{t(titre)}</h3>
      <div className="segments large" role="group" aria-label={t(titre)}>{([["infos", l("Informations", "Details")], ["image", l("Image", "Image")], ["aucun", l("Aucun", "None")]] as [Bande["genre"], L][]).map(([g, n]) => <button key={g} type="button" aria-pressed={b.genre === g} onClick={() => poser({ genre: g })}>{t(n)}</button>)}</div>
      {b.genre === "image" && (b.image ? <>
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <div className="bande-image"><img src={b.image.src} alt={t(l("Image choisie", "Chosen image"))} /><button type="button" className="bouton petit" onClick={() => poser({ image: null })}>{t(l("Changer d'image", "Change the image"))}</button></div>
        <label className="coche"><input type="checkbox" checked={b.bords} onChange={(x) => poser({ bords: x.target.checked })} />{t(l("Sur toute la largeur de la page", "Across the full width of the page"))}</label>
        {!b.bords && <Champ nom={t(l(`Hauteur : ${b.hauteur} mm au plus`, `Height: ${b.hauteur} mm at most`))} large><input type="range" min={8} max={60} value={b.hauteur} onChange={(x) => poser({ hauteur: +x.target.value })} /></Champ>}
      </> : <Depot accept="image/*" surFichiers={(x) => prendre(x[0], 1800, (q) => poser({ image: q }))} texte={k === "haut" ? t(l("Choisir l'image du haut", "Choose the top image")) : t(l("Choisir l'image du bas", "Choose the bottom image"))} />)}
    </div>); };
  return (
    <div className="deux redaction">
      <div>
        <h3>{t(l("Le document", "The document"))}</h3>
        {f ? <p className="info"><b>{f.name}</b>, {poids(f.size)}. <button type="button" className="lien-bouton" onClick={() => { setF(null); setP(0); }}>{t(l("Autre document", "Another document"))}</button></p> : <Depot accept=".pdf,.docx,.xlsx,.xlsm,application/pdf" surFichiers={(x) => { setF(x[0]); setP(0); }} texte={t(l("Choisir un PDF, un Word ou un Excel", "Choose a PDF, Word or Excel file"))} />}
        {bande("haut", l("En-tête", "Header"))}{bande("bas", l("Pied de page", "Footer"))}
        {saisie && <>
          <h3>{t(l("Vos informations", "Your details"))}</h3>
          <Garder garde={B.garde} setGarde={B.setGarde} effacer={B.effacer} exemple={() => setI(exemple)} />
          {ce("nom", l("Nom ou entreprise", "Name or company"), l("Société Fictive", "Fictional Company"))}{ce("metier", l("Activité", "Business"), l("Fournitures de bureau", "Office supplies"))}{ce("adresse", l("Adresse", "Address"), l("Quartier, ville", "Area, city"))}
          <div className="paire">{ce("telephone", l("Téléphone", "Phone"))}{ce("mail", l("E-mail", "Email"))}</div>{ce("site", l("Site web", "Website"))}<div className="paire">{ce("ninea", l("NINEA", "NINEA (tax number)"))}{ce("rc", l("Registre du commerce", "Trade register"))}</div>
          <div className="photo-cv">{/* eslint-disable-next-line @next/next/no-img-element */}{i.logo && <img src={i.logo.src} alt="Logo" />}<button type="button" className="bouton petit" onClick={() => logo.current?.click()}>{i.logo ? t(l("Changer le logo", "Change the logo")) : t(l("Ajouter un logo, au choix", "Add a logo, optional"))}</button>{i.logo && <button type="button" className="bouton petit" onClick={() => setI({ logo: null })}>{t(l("Retirer", "Remove"))}</button>}<input ref={logo} type="file" accept="image/*" className="masque" tabIndex={-1} aria-label="Logo" onChange={(x) => { void prendre(x.target.files?.[0], 700, (q) => setI({ logo: q })); x.target.value = ""; }} /></div>
          {v.haut.genre === "infos" && v.bas.genre === "infos" && <p className="info petit">{t(l("Le nom, l'activité et le logo vont en haut, les coordonnées en bas.", "The name, business and logo go at the top, the contact details at the bottom."))}</p>}
        </>}
        <h3>{t(l("Réglages", "Settings"))}</h3>
        <div className="reglages"><Champ nom={t(l("Pages", "Pages"))}><select value={v.pages} onChange={(x) => set({ pages: x.target.value as "toutes" })}><option value="toutes">{t(l("Toutes les pages", "Every page"))}</option><option value="premiere">{t(l("La première seulement", "First page only"))}</option></select></Champ><Champ nom={t(l("Disposition", "Layout"))}><select value={v.centre ? "c" : "g"} onChange={(x) => set({ centre: x.target.value === "c" })}><option value="g">{t(l("À gauche", "Left"))}</option><option value="c">{t(l("Au centre", "Centred"))}</option></select></Champ>{saisie && <Champ nom={t(l("Couleur", "Colour"))}><select value={i.couleur} onChange={(x) => setI({ couleur: x.target.value })}>{couleurs.map(([k, n]) => <option key={k} value={k}>{t(n)}</option>)}</select></Champ>}</div>
        <div className="coches">{saisie && !excel && <label className="coche"><input type="checkbox" checked={v.trait} onChange={(x) => set({ trait: x.target.checked })} />{t(l("Trait de séparation", "Dividing line"))}</label>}{v.bas.genre === "infos" && !vide(i) && <label className="coche"><input type="checkbox" checked={v.numeros} onChange={(x) => set({ numeros: x.target.checked })} />{t(l("Numéros de page", "Page numbers"))}</label>}{!estWord && !excel && f && <label className="coche"><input type="checkbox" checked={v.place} onChange={(x) => set({ place: x.target.checked })} />{t(l("Réduire un peu le contenu s'il manque de place", "Shrink the content slightly if space is short"))}</label>}</div>
        <VersApercu />
      </div>
      <div className="collant">
        <div className="papier papier-pdf" aria-busy={enc}><canvas ref={toile} role="img" aria-label={t(l("Aperçu du document", "Document preview"))} /></div>
        {d && d.numPages > 1 && <div className="planche-barre"><button type="button" className="rond" disabled={!p} onClick={() => setP(p - 1)} aria-label={t(l("Page précédente", "Previous page"))}><Icone n="haut" /></button><span>{t(l(`Page ${p + 1} sur ${d.numPages}`, `Page ${p + 1} of ${d.numPages}`))}</span><button type="button" className="rond" disabled={p >= d.numPages - 1} onClick={() => setP(p + 1)} aria-label={t(l("Page suivante", "Next page"))}><Icone n="bas" /></button></div>}
        <Erreur>{e && t(e)}</Erreur>
        {!pret && !e && <p className="info">{t(l("Remplissez vos informations ou choisissez une image : l'aperçu se met à jour tout seul.", "Fill in your details or choose an image: the preview updates by itself."))}</p>}
        {pret && !f && pdf && <p className="info petit">{t(l("Sans document, vous obtenez un papier à en-tête vierge.", "Without a document, you get blank letterhead paper."))}</p>}
        {pret && excel && word && <p className="info petit">{t(l("Excel montre l'en-tête à l'impression, et à l'écran dans Affichage, Mise en page. L'aperçu ne montre pas vos cellules : elles ne changent pas.", "Excel shows the header when printing, and on screen in View, Page Layout. The preview does not show your cells: they do not change."))}</p>}
        {pret && estWord && sansPdf && <p className="info petit">{t(l("Ce Word a déjà un en-tête ou un pied de page sur les autres pages. Pour ne changer que la première, prenez le Word.", "This Word file already has a header or footer on the other pages. To change only the first one, take the Word file."))}</p>}
        <Resultat blob={pdf} nom={f ? `${nom}-en-tete.pdf` : `${nom}.pdf`}><span>PDF</span></Resultat>{(estWord || excel) && <Resultat blob={word} nom={`${nom}-en-tete.${f!.name.split(".").pop()!.toLowerCase()}`}><span>{estWord ? t(l("Word modifiable", "Editable Word")) : t(l("Excel modifiable", "Editable Excel"))}</span></Resultat>}
      </div>
    </div>
  );
}
