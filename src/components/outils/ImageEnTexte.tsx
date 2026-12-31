"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { l, type L } from "@/data/langue";
import type { Lu } from "@/outils/ocr";
import { useReglages } from "../Reglages";
import { Champ, Copie, Depot, Erreur, Resultat, lireImage, poids } from "./commun";

type Source = { nom: string; poids: number; pages: { src: CanvasImageSource; l: number; h: number }[]; total: number };
const MAX = 20;

/** Récupère le texte d'une photo, d'une capture ou d'un PDF scanné. */
export function ImageEnTexte() {
  const { t } = useReglages();
  const [s, setS] = useState<Source | null>(null), [langue, setLangue] = useState("fra"), [tours, setTours] = useState(0), [r, setR] = useState<Lu[] | null>(null), [colle, setColle] = useState(false), [texte, setTexte] = useState(""), [av, setAv] = useState<{ etape: "charge" | "lit" | "ouvre"; p: number; n: number } | null>(null), [e, setE] = useState<L | null>(null), [word, setWord] = useState<Blob | null>(null), [vue, setVue] = useState("");
  const tour = useRef(0);
  useEffect(() => () => { tour.current++; import("@/outils/ocr").then((m) => m.arreter()); }, []);
  useEffect(() => { if (!r) return; setTexte(r.map((x) => (colle ? x.paragraphes : x.texte)).filter(Boolean).join("\n\n")); }, [r, colle]);
  useEffect(() => { setWord(null); if (!texte.trim()) return; const h = setTimeout(async () => { const { texteEnWord } = await import("@/outils/docx"); setWord(await texteEnWord(texte, s?.nom ?? "")); }, 500); return () => clearTimeout(h); }, [texte, s]);
  const txt = useMemo(() => new Blob(["\ufeff" + texte], { type: "text/plain;charset=utf-8" }), [texte]);
  const sur = r ? Math.round(r.reduce((a, x) => a + x.sur * x.mots, 0) / Math.max(1, r.reduce((a, x) => a + x.mots, 0))) : 0, mots = r?.reduce((a, x) => a + x.mots, 0) ?? 0;

  const lire = async (q: Source, g: string, n: number) => {
    const k = ++tour.current; setE(null); setR(null); setTexte(""); const o = await import("@/outils/ocr"), R: Lu[] = [];
    try { for (const [i, p] of q.pages.entries()) { setAv({ etape: "charge", p: 0, n: i + 1 }); await new Promise((ok) => setTimeout(ok, 30)); const c = o.nettoyer(p.src, p.l, p.h, n); if (i === 0) { const m = document.createElement("canvas"), z = 420 / Math.max(c.width, c.height); m.width = c.width * z; m.height = c.height * z; m.getContext("2d")!.drawImage(c, 0, 0, m.width, m.height); setVue(m.toDataURL("image/jpeg", 0.8)); } const u = await o.reconnaitre(c, g, (x) => { if (k === tour.current) setAv({ ...x, n: i + 1 }); }); if (k !== tour.current) return; R.push(u); } }
    catch { if (k === tour.current) { o.arreter(); setE(l("La lecture n'a pas pu se faire. Vérifiez la connexion pour le premier chargement, puis recommencez.", "Reading failed. Check your connection for the first load, then try again.")); setAv(null); } return; }
    setAv(null); if (!R.some((x) => x.mots)) setE(l("Aucun texte trouvé. Prenez la photo bien à plat, de près et en pleine lumière, ou tournez-la.", "No text found. Take the photo flat, close and in good light, or rotate it.")); else setR(R);
  };
  const ouvrir = async (f: File) => {
    const k = ++tour.current; setE(null); setR(null); setTexte(""); setVue(""); setTours(0); setAv({ etape: "ouvre", p: 0, n: 1 });
    try {
      let q: Source;
      if (/\.pdf$/i.test(f.name) || f.type === "application/pdf") { const { ouvrirPdf, dessiner } = await import("@/outils/pdfjs"), d = await ouvrirPdf(f), P: Source["pages"] = []; for (let i = 1; i <= Math.min(MAX, d.numPages); i++) { const { toile } = await dessiner(await d.getPage(i), { largeur: 1900 }); P.push({ src: toile, l: toile.width, h: toile.height }); if (k !== tour.current) return; } q = { nom: f.name.replace(/\.\w+$/, ""), poids: f.size, pages: P, total: d.numPages }; }
      else { const i = await lireImage(f); q = { nom: f.name.replace(/\.\w+$/, ""), poids: f.size, pages: [{ src: i, l: i.naturalWidth, h: i.naturalHeight }], total: 1 }; }
      if (k !== tour.current) return; setS(q); await lire(q, langue, 0);
    } catch { if (k === tour.current) { setAv(null); setE(l("Ce fichier n'a pas pu être ouvert. Choisissez une photo ou un PDF sans mot de passe.", "This file could not be opened. Choose a photo or a PDF without a password.")); } }
  };
  return (
    <>
      <Depot accept="image/*,application/pdf,.pdf" surFichiers={(x) => ouvrir(x[0])} texte={t(s ? l("Un autre document", "Another document") : l("Choisir une photo ou un PDF", "Choose a photo or PDF"))} />
      <div className="reglages"><Champ nom={t(l("Langue du document", "Document language"))}><select value={langue} disabled={!!av} onChange={(x) => { setLangue(x.target.value); if (s) lire(s, x.target.value, tours); }}><option value="fra">{t(l("Français", "French"))}</option><option value="eng">{t(l("Anglais", "English"))}</option><option value="fra+eng">{t(l("Français et anglais", "French and English"))}</option></select></Champ></div>
      {!s && !av && <p className="info">{t(l("La première fois, l'outil charge son moteur de lecture, 5 à 8 Mo. L'écriture à la main n'est pas reconnue.", "The first time, the tool loads its reading engine, 5 to 8 MB. Handwriting is not recognised."))}</p>}
      {av && <div className="avance" role="status"><div className={`force ${av.etape === "lit" ? "" : "cherche"}`}><i style={{ width: av.etape === "lit" ? `${Math.round(av.p * 100)}%` : "100%" }} /></div><p className="info">{av.etape === "ouvre" ? t(l("Ouverture…", "Opening…")) : av.etape === "charge" ? t(l("Préparation de la lecture…", "Getting ready to read…")) : s && s.pages.length > 1 ? t(l(`Lecture de la page ${av.n} sur ${s.pages.length}…`, `Reading page ${av.n} of ${s.pages.length}…`)) : t(l("Lecture en cours…", "Reading…"))}</p></div>}
      <Erreur>{e && t(e)}</Erreur>
      {s && vue && !av && <div className="lecture-vue"><img src={vue} alt={t(l("Document tel que l'outil le lit", "Document as the tool reads it"))} /><div><p className="info"><b>{s.nom}</b>, {poids(s.poids)}{r && <>. {t(l(`${mots} mots, lecture sûre à ${sur} %.`, `${mots} words, ${sur}% sure.`))}</>}{s.total > MAX && ` ${t(l(`Seules les ${MAX} premières pages sont lues.`, `Only the first ${MAX} pages are read.`))}`}</p><button type="button" className="bouton petit" onClick={() => { const n = (tours + 1) % 4; setTours(n); lire(s, langue, n); }}>{t(l("Tourner et relire", "Rotate and read again"))}</button></div></div>}
      {r && <><label className="coche"><input type="checkbox" checked={colle} onChange={(x) => setColle(x.target.checked)} />{t(l("Recoller les lignes d'un même paragraphe", "Join the lines of each paragraph"))}</label>
        <Champ nom={t(l("Texte trouvé, à relire et à corriger", "Text found, to check and correct"))} large><textarea rows={12} value={texte} onChange={(x) => setTexte(x.target.value)} /></Champ><div className="actions"><Copie texte={texte} /></div><div className="deux-sorties"><Resultat blob={word} nom={`${s?.nom ?? "texte"}.docx`}><span>Word</span></Resultat><Resultat blob={txt} nom={`${s?.nom ?? "texte"}.txt`}><span>{t(l("Texte", "Text"))}</span></Resultat></div></>}
    </>
  );
}
