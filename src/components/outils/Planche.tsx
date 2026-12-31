"use client";

import type { PDFDocumentProxy } from "pdfjs-dist";
import { useEffect, useRef, useState } from "react";
import { l } from "@/data/langue";
import { dessiner } from "@/outils/pdfjs";
import type { Cadre, Objet } from "@/outils/retoucher";
import Icone from "../Icones";
import { useReglages } from "../Reglages";

export type Zone = Cadre & { cle: string; genre: "texte" | "image"; nom: string };
/** Une page de PDF, avec des éléments que l'on déplace et que l'on agrandit au doigt ou à la souris. */
export default function Planche({ d, p, setP, objets, setObjets, choisi, setChoisi, zones = [], surZone, surPage }: { d: PDFDocumentProxy; p: number; setP: (n: number) => void; objets: Objet[]; setObjets: (f: (o: Objet[]) => Objet[]) => void; choisi: number | null; setChoisi: (n: number | null) => void; zones?: Zone[]; surZone?: (z: Zone, fond: string) => void; surPage?: (toile: HTMLCanvasElement, k: number) => void }) {
  const { t } = useReglages();
  const toile = useRef<HTMLCanvasElement>(null), boite = useRef<HTMLDivElement>(null), [v, setV] = useState<{ l: number; h: number } | null>(null), [zoom, setZoom] = useState(1), [fonds, setFonds] = useState<Record<number, string>>({}), echelle = useRef(1), prise = useRef<{ id: number; x: number; y: number; o: Cadre; coin: boolean; bouge: boolean } | null>(null), rappel = useRef(surPage); rappel.current = surPage;
  useEffect(() => { let mort = false; (async () => { const page = await d.getPage(p + 1), c = document.createElement("canvas"), { k, v: w } = await dessiner(page, { largeur: Math.min(1800, Math.max(1100, (boite.current?.clientWidth ?? 700) * Math.min(2.5, devicePixelRatio) * zoom)) }, c); if (mort || !toile.current) return; toile.current.width = c.width; toile.current.height = c.height; toile.current.getContext("2d", { willReadFrequently: true })!.drawImage(c, 0, 0); c.width = 0; echelle.current = k; setV({ l: w.width / k, h: w.height / k }); rappel.current?.(toile.current, k); })().catch(() => {}); return () => { mort = true; }; }, [d, p, zoom]);
  /** Couleur du papier autour d'une zone, pour cacher proprement ce que l'on remplace à l'écran. */
  const fond = (z: Cadre) => { const c = toile.current; if (!c) return "#fff"; const k = echelle.current, g = c.getContext("2d")!, C = new Map<string, number>(); for (const y of [z.y - 1, z.y + z.h + 1]) { const o = g.getImageData(Math.max(0, z.x * k), Math.min(c.height - 1, Math.max(0, y * k)), Math.max(1, z.l * k), 1).data; for (let i = 0; i < o.length; i += 4) { const q = `rgb(${o[i]},${o[i + 1]},${o[i + 2]})`; C.set(q, (C.get(q) ?? 0) + 1); } } return [...C].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "#fff"; };
  useEffect(() => { if (!v) return; const f = { ...fonds }; let n = false; for (const o of objets) if (o.avant && o.p === p && !f[o.id]) { f[o.id] = fond(o.avant); n = true; } if (n) setFonds(f); }, [objets, v, p]); // eslint-disable-line react-hooks/exhaustive-deps
  const pct = (z: Cadre) => (v ? { left: `${(100 * z.x) / v.l}%`, top: `${(100 * z.y) / v.h}%`, width: `${(100 * z.l) / v.l}%`, height: `${(100 * z.h) / v.h}%` } : {}), borne = (o: Cadre): Cadre => (v ? { ...o, x: Math.min(v.l - 8, Math.max(8 - o.l, o.x)), y: Math.min(v.h - 8, Math.max(8 - o.h, o.y)) } : o), change = (id: number, c: Partial<Cadre>) => setObjets((L) => L.map((o) => (o.id === id ? { ...o, ...borne({ ...o, ...c }) } : o)));
  const appui = (e: React.PointerEvent, o: Objet, coin: boolean) => { e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); setChoisi(o.id); prise.current = { id: o.id, x: e.clientX, y: e.clientY, o: { x: o.x, y: o.y, l: o.l, h: o.h }, coin, bouge: false }; };
  const glisse = (e: React.PointerEvent) => { const q = prise.current; if (!q || !v || !boite.current) return; const r = toile.current!.getBoundingClientRect(), dx = ((e.clientX - q.x) * v.l) / r.width, dy = ((e.clientY - q.y) * v.h) / r.height; if (!q.bouge && Math.hypot(e.clientX - q.x, e.clientY - q.y) < 4) return; q.bouge = true; const o = objets.find((x) => x.id === q.id); if (!o) return; if (!q.coin) change(q.id, { x: q.o.x + dx, y: q.o.y + dy }); else if (o.genre === "image" || o.genre === "ancienne") { const l1 = Math.max(12, q.o.l + dx); change(q.id, { l: l1, h: (l1 * q.o.h) / q.o.l }); } else change(q.id, { l: Math.max(6, q.o.l + dx), h: Math.max(4, q.o.h + dy) }); };
  const touche = (e: React.KeyboardEvent, o: Objet) => { const s = e.shiftKey ? 10 : 2, m: Record<string, Partial<Cadre>> = { ArrowLeft: { x: o.x - s }, ArrowRight: { x: o.x + s }, ArrowUp: { y: o.y - s }, ArrowDown: { y: o.y + s } }; if (m[e.key]) { e.preventDefault(); change(o.id, m[e.key]); } };
  const vus = objets.filter((o) => o.p === p);
  return (
    <div className="planche">
      <div className="planche-barre"><button type="button" className="rond" disabled={!p} onClick={() => { setP(p - 1); setChoisi(null); }} aria-label={t(l("Page précédente", "Previous page"))}><Icone n="haut" /></button><span>{t(l(`Page ${p + 1} sur ${d.numPages}`, `Page ${p + 1} of ${d.numPages}`))}</span><button type="button" className="rond" disabled={p >= d.numPages - 1} onClick={() => { setP(p + 1); setChoisi(null); }} aria-label={t(l("Page suivante", "Next page"))}><Icone n="bas" /></button><span className="planche-zoom"><button type="button" className="rond" disabled={zoom <= 1} onClick={() => setZoom(zoom - 0.5)} aria-label={t(l("Réduire", "Zoom out"))}><Icone n="moins" /></button><button type="button" className="rond" disabled={zoom >= 3} onClick={() => setZoom(zoom + 0.5)} aria-label={t(l("Agrandir", "Zoom in"))}><Icone n="plus" /></button></span></div>
      <div className="planche-vue" ref={boite}><div className="planche-page" style={{ width: `${zoom * 100}%`, containerType: "inline-size" }} onPointerDown={() => setChoisi(null)}>
        <canvas ref={toile} />
        {v && vus.filter((o) => o.avant).map((o) => <i key={`f${o.id}`} className="planche-fond" style={{ ...pct({ x: o.avant!.x - 0.6, y: o.avant!.y - 0.4, l: o.avant!.l + 1.2, h: o.avant!.h + 0.8 }), background: fonds[o.id] ?? "#fff" }} />)}
        {v && zones.filter((z) => !vus.some((o) => o.avant && Math.abs(o.avant.x - z.x) + Math.abs(o.avant.y - z.y) < 1)).map((z) => <button key={z.cle} type="button" className={`planche-zone ${z.genre}`} style={pct(z)} aria-label={z.genre === "texte" ? `${t(l("Modifier", "Edit"))} : ${z.nom}` : t(l("Modifier cette image", "Edit this image"))} onPointerDown={(e) => e.stopPropagation()} onClick={() => surZone?.(z, fond(z))} />)}
        {v && vus.filter((o) => o.genre !== "retire").map((o) => (
          <div key={o.id} role="button" tabIndex={0} className={`planche-objet ${o.genre} ${choisi === o.id ? "choisi" : ""}`} style={{ ...pct(o), ...(o.genre === "surligne" || o.genre === "cache" ? { background: o.k } : o.genre === "cadre" ? { borderColor: o.k } : {}) }} aria-label={o.genre === "texte" ? o.t : t(l("Élément déplaçable, flèches du clavier", "Movable item, arrow keys"))} onFocus={() => setChoisi(o.id)} onKeyDown={(e) => touche(e, o)} onPointerDown={(e) => appui(e, o, false)} onPointerMove={glisse} onPointerUp={() => { prise.current = null; }} onPointerCancel={() => { prise.current = null; }}>
            {(o.genre === "image" || o.genre === "ancienne") && /* eslint-disable-next-line @next/next/no-img-element */ <img src={o.src} alt="" draggable={false} />}
            {o.genre === "texte" && <span style={{ fontSize: `${(100 * o.c) / v.l}cqw`, fontFamily: `gare-${o.f}`, fontWeight: o.g ? 700 : 400, fontStyle: o.i ? "italic" : "normal", color: o.k }}>{o.t}</span>}
            {choisi === o.id && o.genre !== "texte" && <i className="planche-coin" onPointerDown={(e) => appui(e, o, true)} onPointerMove={glisse} onPointerUp={() => { prise.current = null; }} />}
          </div>
        ))}
      </div></div>
    </div>
  );
}
