"use client";

import { useCallback, useEffect, useRef, useState } from "react";
import { l, type L } from "@/data/langue";
import { assembler, detourer, fermer, type Decoupe, type Etat, type Fond, type Sujet } from "@/outils/detourer";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, enBlob, lireImage, poids } from "./commun";

const fonds: { id: string; nom: L; f: Fond }[] = [
  { id: "vide", nom: l("Transparent", "Transparent"), f: { genre: "vide" } }, { id: "blanc", nom: l("Blanc", "White"), f: { genre: "uni", couleur: "#ffffff" } }, { id: "gris", nom: l("Gris clair", "Light grey"), f: { genre: "uni", couleur: "#e5e7eb" } },
  { id: "bleu", nom: l("Bleu clair", "Light blue"), f: { genre: "uni", couleur: "#cfe3f7" } }, { id: "flou", nom: l("Fond flouté", "Blurred"), f: { genre: "flou" } },
];
type Pinceau = "gomme" | "garder" | null;

/** Enlève le fond d'une photo, propose un autre fond, et laisse corriger au doigt. */
export function Detourage() {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [sujet, setSujet] = useState<Sujet>("personne"), [etat, setEtat] = useState<Etat | null>(null), [e, setE] = useState<L | null>(null), [pret, setPret] = useState(false);
  const [fond, setFond] = useState("vide"), [perso, setPerso] = useState("#f59e0b"), [serre, setSerre] = useState(false), [pinceau, setPinceau] = useState<Pinceau>(null), [taille, setTaille] = useState(5), [passe, setPasse] = useState(0), [blob, setBlob] = useState<Blob | null>(null), [v, setV] = useState(0);
  const img = useRef<HTMLImageElement | null>(null), d = useRef<Decoupe | null>(null), vue = useRef<HTMLCanvasElement>(null), avant = useRef<HTMLCanvasElement[]>([]), der = useRef<[number, number] | null>(null), tour = useRef(0), attente = useRef(0);
  useEffect(() => () => { tour.current++; fermer(); }, []);
  const choisi: Fond = fond === "perso" ? { genre: "uni", couleur: perso } : fonds.find((x) => x.id === fond)!.f, cle = `${fond}-${perso}`;

  const lancer = async (x: File | null, s: Sujet) => {
    const n = ++tour.current; setE(null); setPret(false); setBlob(null); setPinceau(null); avant.current = []; setPasse(0); d.current = null; if (x) { setF(x); img.current = null; }
    try { if (x) img.current = await lireImage(x); } catch { if (n === tour.current) setE(l("Cette image n'a pas pu être lue. Essayez une photo JPG ou PNG.", "This image could not be read. Try a JPG or PNG photo.")); return; }
    if (!img.current || n !== tour.current) return; setEtat({ etape: "calcul" });
    try { const r = await detourer(img.current, s, (q) => { if (n === tour.current) setEtat(q); }); if (n !== tour.current) return; d.current = r; setPret(true); setV((q) => q + 1); }
    catch (q) { if (n === tour.current) setE(/telechargement|fetch|network/i.test(String(q)) ? l("Le téléchargement du modèle a échoué. Vérifiez la connexion, puis recommencez.", "The model could not be downloaded. Check your connection, then try again.") : l("Le détourage n'a pas pu se faire sur cet appareil. Mettez le navigateur à jour, ou essayez une photo plus petite.", "The background could not be removed on this device. Update your browser, or try a smaller photo.")); }
    if (n === tour.current) setEtat(null);
  };
  const dessiner = useCallback(() => {
    if (!d.current || !vue.current || !img.current) return; assembler(d.current, choisi, img.current, serre && !pinceau, vue.current);
    if (pinceau === "garder") { const g = vue.current.getContext("2d")!; g.save(); g.globalCompositeOperation = "destination-over"; g.globalAlpha = 0.35; g.drawImage(img.current, 0, 0, vue.current.width, vue.current.height); g.restore(); }
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [cle, serre, pinceau]);
  useEffect(() => { if (!pret) return; dessiner(); setBlob(null); const h = setTimeout(async () => { if (!d.current || !img.current) return; const c = assembler(d.current, choisi, img.current, serre); setBlob(await enBlob(c, fond === "vide" ? "image/png" : "image/jpeg", 0.93)); }, 450); return () => clearTimeout(h);
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pret, dessiner, v]);

  const place = (x: React.PointerEvent): [number, number] => { const c = vue.current!, r = c.getBoundingClientRect(); return [((x.clientX - r.left) * c.width) / r.width, ((x.clientY - r.top) * c.height) / r.height]; };
  const trait = (a: [number, number], b: [number, number]) => { const m = d.current!.masque, g = m.getContext("2d")!, R = (Math.max(m.width, m.height) * taille) / 100; g.save(); g.globalCompositeOperation = pinceau === "gomme" ? "destination-out" : "source-over"; g.strokeStyle = "#fff"; g.lineCap = g.lineJoin = "round"; for (const [q, o] of [[1, 0.35], [0.8, 0.6], [0.6, 1]]) { g.globalAlpha = o; g.lineWidth = R * q; g.beginPath(); g.moveTo(...a); g.lineTo(b[0] + 0.01, b[1]); g.stroke(); } g.restore(); cancelAnimationFrame(attente.current); attente.current = requestAnimationFrame(dessiner); };
  const pose = (x: React.PointerEvent) => { if (!pinceau || !d.current) return; x.currentTarget.setPointerCapture(x.pointerId); const c = document.createElement("canvas"), m = d.current.masque; c.width = m.width; c.height = m.height; c.getContext("2d")!.drawImage(m, 0, 0); avant.current.push(c); if (avant.current.length > 6) avant.current.shift(); setPasse(avant.current.length); der.current = place(x); trait(der.current, der.current); };
  const bouge = (x: React.PointerEvent) => { if (!der.current) return; const p = place(x); trait(der.current, p); der.current = p; };
  const leve = () => { if (!der.current) return; der.current = null; setV((q) => q + 1); };
  const annuler = () => { const c = avant.current.pop(); if (!c || !d.current) return; const g = d.current.masque.getContext("2d")!; g.clearRect(0, 0, c.width, c.height); g.drawImage(c, 0, 0); setPasse(avant.current.length); dessiner(); setV((q) => q + 1); };

  const sujets: [Sujet, L][] = [["personne", l("Une personne", "A person")], ["objet", l("Un objet", "An object")]];
  return (
    <>
      <div className="segments" role="group" aria-label={t(l("Ce qu'il faut garder", "What to keep"))}>{sujets.map(([k, n]) => <button key={k} type="button" aria-pressed={sujet === k} disabled={!!etat} onClick={() => { if (k === sujet) return; setSujet(k); if (img.current) lancer(null, k); }}>{t(n)}</button>)}</div>
      <Depot accept="image/*" surFichiers={(x) => lancer(x[0], sujet)} texte={t(f ? l("Une autre photo", "Another photo") : l("Choisir une photo", "Choose a photo"))} />
      {!f && <p className="info">{t(l("La première fois, l'outil charge son modèle : 10 Mo pour une personne, 6 Mo pour un objet. Ensuite, il reste en mémoire.", "The first time, the tool loads its model: 10 MB for a person, 6 MB for an object. After that it stays in memory."))}</p>}
      {etat && <div className="avance" role="status"><div className={`force ${etat.etape === "calcul" ? "cherche" : ""}`}><i style={{ width: etat.etape === "modele" ? `${Math.round(etat.p * 100)}%` : "100%" }} /></div><p className="info">{etat.etape === "modele" ? t(l(`Chargement du modèle, une seule fois (${poids(etat.octets)})…`, `Loading the model, only once (${poids(etat.octets)})…`)) : t(l("Détourage en cours, quelques secondes…", "Removing the background, a few seconds…"))}</p></div>}
      <Erreur>{e && t(e)}</Erreur>
      {pret && <>
        <div className="fonds" role="group" aria-label={t(l("Nouveau fond", "New background"))}>{fonds.map((x) => <button key={x.id} type="button" aria-pressed={fond === x.id} onClick={() => setFond(x.id)}><i className={`pastille ${x.id}`} />{t(x.nom)}</button>)}<label className={fond === "perso" ? "actif" : ""}><input type="color" value={perso} onClick={() => setFond("perso")} onChange={(x) => { setPerso(x.target.value); setFond("perso"); }} />{t(l("Autre couleur", "Other colour"))}</label></div>
        <div className="detoure"><canvas ref={vue} className={pinceau ? "peint" : ""} role="img" aria-label={t(l("Photo sans son fond", "Photo without its background"))} onPointerDown={pose} onPointerMove={bouge} onPointerUp={leve} onPointerCancel={leve} /></div>
        <div className="retouches"><div className="segments" role="group" aria-label={t(l("Corriger le détourage", "Fix the cut-out"))}>{([["gomme", l("Effacer", "Erase")], ["garder", l("Remettre", "Restore")]] as [Pinceau, L][]).map(([k, n]) => <button key={k} type="button" aria-pressed={pinceau === k} onClick={() => setPinceau(pinceau === k ? null : k)}>{t(n)}</button>)}</div>{pinceau && <Champ nom={t(l("Taille du pinceau", "Brush size"))}><input type="range" min={1} max={14} step={0.5} value={taille} onChange={(x) => setTaille(+x.target.value)} /></Champ>}{passe > 0 && <button type="button" className="bouton petit" onClick={annuler}>{t(l("Annuler", "Undo"))}</button>}<label className="coche"><input type="checkbox" checked={serre} onChange={(x) => setSerre(x.target.checked)} />{t(l("Couper au plus près", "Crop tightly"))}</label></div>
        {pinceau && <p className="info petit">{pinceau === "gomme" ? t(l("Passez le doigt ou la souris sur ce qui est en trop.", "Brush over what should go.")) : t(l("Passez sur ce qui manque : la photo d'origine apparaît en clair.", "Brush over what is missing: the original photo shows faintly."))}</p>}
        <Resultat blob={blob} nom={`${(f?.name ?? "photo").replace(/\.\w+$/, "")}-${fond === "vide" ? "detouree.png" : "nouveau-fond.jpg"}`} />
        <p className="info petit">{t(l("Pour une photo d'identité, choisissez le fond blanc, puis ouvrez l'image dans « Recadrer pour les réseaux », usage photo d'identité.", "For an ID photo, choose the white background, then open the image in “Crop for social media”, ID photo."))}</p>
      </>}
    </>
  );
}
