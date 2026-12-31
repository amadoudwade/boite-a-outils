"use client";

import { useEffect, useRef, useState } from "react";
import { l } from "@/data/langue";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, enBlob, lireImage, poids } from "./commun";

/* eslint-disable @next/next/no-img-element */
export function Compresser() {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [img, setImg] = useState<HTMLImageElement | null>(null), [q, setQ] = useState(75), [max, setMax] = useState(1920), [type, setType] = useState("image/webp"), [r, setR] = useState<Blob | null>(null), [u, setU] = useState(""), [e, setE] = useState("");
  useEffect(() => { if (!img) return; let mort = false; const i = setTimeout(async () => { const k = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight)), c = document.createElement("canvas"); c.width = Math.round(img.naturalWidth * k); c.height = Math.round(img.naturalHeight * k); const g = c.getContext("2d")!; if (type === "image/jpeg") { g.fillStyle = "#fff"; g.fillRect(0, 0, c.width, c.height); } g.imageSmoothingQuality = "high"; g.drawImage(img, 0, 0, c.width, c.height); const b = await enBlob(c, type, q / 100); if (!mort) setR(b); }, 160); return () => { mort = true; clearTimeout(i); }; }, [img, q, max, type]);
  useEffect(() => { if (!r) return; const x = URL.createObjectURL(r); setU(x); return () => URL.revokeObjectURL(x); }, [r]);
  const gain = f && r ? Math.round((1 - r.size / f.size) * 100) : 0, ext = { "image/webp": "webp", "image/jpeg": "jpg", "image/png": "png" }[type];
  return (
    <><Depot accept="image/*" surFichiers={async (x) => { setE(""); try { setImg(await lireImage(x[0])); setF(x[0]); } catch { setE(t(l("Cette image n'a pas pu être lue.", "This image could not be read."))); } }} texte={t(l("Choisir une image", "Choose an image"))} /><Erreur>{e}</Erreur>
      {f && img && <><div className="reglages"><Champ nom="Format"><select value={type} onChange={(x) => setType(x.target.value)}><option value="image/webp">WebP</option><option value="image/jpeg">JPG</option><option value="image/png">PNG</option></select></Champ><Champ nom={t(l("Plus grand côté", "Longest side"))}><select value={max} onChange={(x) => setMax(+x.target.value)}>{[4000, 1920, 1280, 800, 400].map((v) => <option key={v} value={v}>{v} px</option>)}</select></Champ>{type !== "image/png" && <Champ nom={`${t(l("Qualité", "Quality"))} : ${q} %`}><input type="range" min={20} max={95} value={q} onChange={(x) => setQ(+x.target.value)} /></Champ>}</div>{u && <img className="vignette" src={u} alt={t(l("Aperçu du résultat", "Preview of the result"))} />}<Resultat blob={r} nom={`${f.name.replace(/\.[^.]+$/, "")}.${ext}`}><p>{poids(f.size)} → <b>{r && poids(r.size)}</b>{gain > 0 ? `, ${gain} % ${t(l("de moins", "less"))}` : ""}</p></Resultat></>}</>
  );
}

const cadres: { id: string; n: string; w: number; h: number }[] = [{ id: "li-photo", n: "LinkedIn, photo", w: 800, h: 800 }, { id: "li-ban", n: "LinkedIn, bannière", w: 1584, h: 396 }, { id: "li-post", n: "LinkedIn, post", w: 1200, h: 627 }, { id: "ig", n: "Instagram, portrait", w: 1080, h: 1350 }, { id: "story", n: "Story, statut WhatsApp", w: 1080, h: 1920 }, { id: "yt", n: "YouTube, miniature", w: 1280, h: 720 }, { id: "fb", n: "Facebook, couverture", w: 1640, h: 624 }, { id: "identite", n: "Photo d'identité, 35 × 45 mm", w: 827, h: 1063 }];
export function Recadrer() {
  const { t } = useReglages();
  const [img, setImg] = useState<HTMLImageElement | null>(null), [k, setK] = useState(cadres[2]), [zoom, setZoom] = useState(1), [c0, setC0] = useState({ x: 0.5, y: 0.5 }), [r, setR] = useState<Blob | null>(null), [e, setE] = useState("");
  const ref = useRef<HTMLCanvasElement>(null), prise = useRef<{ x: number; y: number } | null>(null);
  const dessiner = (c: HTMLCanvasElement) => { if (!img) return; c.width = k.w; c.height = k.h; const s = Math.max(k.w / img.naturalWidth, k.h / img.naturalHeight) * zoom, w = img.naturalWidth * s, h = img.naturalHeight * s, g = c.getContext("2d")!; g.fillStyle = "#fff"; g.fillRect(0, 0, k.w, k.h); g.imageSmoothingQuality = "high"; g.drawImage(img, (k.w - w) * c0.x, (k.h - h) * c0.y, w, h); };
  useEffect(() => { if (ref.current && img) { dessiner(ref.current); setR(null); } }, [img, k, zoom, c0]); // eslint-disable-line react-hooks/exhaustive-deps
  const borne = (x: number) => Math.max(0, Math.min(1, x));
  return (
    <><Depot accept="image/*" surFichiers={async (x) => { setE(""); try { setImg(await lireImage(x[0])); setZoom(1); setC0({ x: 0.5, y: 0.5 }); } catch { setE(t(l("Cette image n'a pas pu être lue.", "This image could not be read."))); } }} texte={t(l("Choisir une image", "Choose an image"))} /><Erreur>{e}</Erreur>
      {img && <><div className="reglages"><Champ nom={t(l("Usage", "Use"))}><select value={k.id} onChange={(x) => setK(cadres.find((q) => q.id === x.target.value)!)}>{cadres.map((q) => <option key={q.id} value={q.id}>{q.n} ({q.w} × {q.h})</option>)}</select></Champ><Champ nom={t(l("Agrandir", "Zoom"))}><input type="range" min={1} max={3} step={0.02} value={zoom} onChange={(x) => setZoom(+x.target.value)} /></Champ></div>
        <canvas ref={ref} className="cadre" tabIndex={0} aria-label={t(l("Glissez l'image, ou utilisez les flèches, pour la placer", "Drag the image, or use the arrow keys, to position it"))} onKeyDown={(x) => { const d = ({ ArrowLeft: [-0.05, 0], ArrowRight: [0.05, 0], ArrowUp: [0, -0.05], ArrowDown: [0, 0.05] } as Record<string, number[]>)[x.key]; if (d) { x.preventDefault(); setC0((c) => ({ x: borne(c.x + d[0]), y: borne(c.y + d[1]) })); } }} onPointerDown={(x) => { x.currentTarget.setPointerCapture(x.pointerId); prise.current = { x: x.clientX, y: x.clientY }; }} onPointerUp={() => { prise.current = null; }} onPointerMove={(x) => { if (!prise.current) return; const b = x.currentTarget.getBoundingClientRect(), s = Math.max(k.w / img.naturalWidth, k.h / img.naturalHeight) * zoom, dx = ((x.clientX - prise.current.x) / b.width) * k.w, dy = ((x.clientY - prise.current.y) / b.height) * k.h, jx = k.w - img.naturalWidth * s, jy = k.h - img.naturalHeight * s; prise.current = { x: x.clientX, y: x.clientY }; setC0((c) => ({ x: jx < -1 ? borne(c.x + dx / jx) : c.x, y: jy < -1 ? borne(c.y + dy / jy) : c.y })); }} />
        <button type="button" className="bouton plein" onClick={async () => setR(await enBlob(ref.current!, "image/jpeg", 0.92))}>{t(l("Préparer l'image", "Prepare the image"))}</button><Resultat blob={r} nom={`${k.id}-${k.w}x${k.h}.jpg`} /></>}</>
  );
}
