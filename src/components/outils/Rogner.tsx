"use client";

import { useEffect, useRef, useState } from "react";
import { l } from "@/data/langue";
import type { Marges } from "@/outils/organiser";
import { useReglages } from "../Reglages";
import { Champ } from "./commun";

const rien: Marges = { h: 0, d: 0, b: 0, g: 0 }, cotes = [["h", l("En haut", "Top")], ["d", l("À droite", "Right")], ["b", l("En bas", "Bottom")], ["g", l("À gauche", "Left")]] as const, min = 0.05;
const borne = (m: Marges): Marges => { const c = (x: number, autre: number) => Math.min(1 - min - autre, Math.max(0, x)); const h = c(m.h, 0), g = c(m.g, 0); return { h, g, b: c(m.b, h), d: c(m.d, g) }; };
/** Les marges blanches d'une page dessinée, avec un peu d'air autour du contenu. Rien si la page est vide. */
export function blancs(c: HTMLCanvasElement): Marges {
  const { width: W, height: H } = c, o = c.getContext("2d", { willReadFrequently: true })!.getImageData(0, 0, W, H).data; let x0 = W, x1 = -1, y0 = H, y1 = -1;
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) { const i = (y * W + x) * 4; if (o[i] < 244 || o[i + 1] < 244 || o[i + 2] < 244) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; } }
  if (x1 < 0) return rien; const a = 0.02; return borne({ g: x0 / W - a, d: 1 - (x1 + 1) / W - a, h: y0 / H - a, b: 1 - (y1 + 1) / H - a });
}

/** Le cadre à garder, sur une page. Les marges sont des parts de la page telle qu'on la voit. */
export default function Rogner({ dessiner, depart, combien, taille, appliquer, blanches, fermer }: { dessiner: () => Promise<HTMLCanvasElement>; depart?: Marges; combien: number; taille: { l: number; h: number }; appliquer: (m: Marges) => void; blanches: () => void; fermer: () => void }) {
  const { t } = useReglages(), [m, setM] = useState<Marges>(depart ?? rien), toile = useRef<HTMLCanvasElement>(null), boite = useRef<HTMLDivElement>(null), prise = useRef<{ x: number; y: number; m: Marges; quoi: string } | null>(null);
  useEffect(() => { let mort = false; dessiner().then((c) => { if (mort || !toile.current) return; toile.current.width = c.width; toile.current.height = c.height; toile.current.getContext("2d")!.drawImage(c, 0, 0); }).catch(() => {}); return () => { mort = true; }; }, []); // eslint-disable-line react-hooks/exhaustive-deps
  const bouge = (d: Marges, dx: number, dy: number, quoi: string): Marges => {
    if (quoi === "tout") { const x = Math.min(d.d, Math.max(-d.g, dx)), y = Math.min(d.b, Math.max(-d.h, dy)); return { h: d.h + y, b: d.b - y, g: d.g + x, d: d.d - x }; }
    const c = (x: number, autre: number) => Math.min(1 - min - autre, Math.max(0, x)); return { h: quoi.includes("h") ? c(d.h + dy, d.b) : d.h, b: quoi.includes("b") ? c(d.b - dy, d.h) : d.b, g: quoi.includes("g") ? c(d.g + dx, d.d) : d.g, d: quoi.includes("d") ? c(d.d - dx, d.g) : d.d };
  };
  const appui = (e: React.PointerEvent, quoi: string) => { e.preventDefault(); e.stopPropagation(); (e.currentTarget as HTMLElement).setPointerCapture(e.pointerId); prise.current = { x: e.clientX, y: e.clientY, m, quoi }; };
  const glisse = (e: React.PointerEvent) => { const p = prise.current, r = boite.current?.getBoundingClientRect(); if (!p || !r) return; e.stopPropagation(); setM(bouge(p.m, (e.clientX - p.x) / r.width, (e.clientY - p.y) / r.height, p.quoi)); };
  const lache = () => { prise.current = null; };
  const touche = (e: React.KeyboardEvent, quoi: string) => { const s = e.shiftKey ? 0.05 : 0.01, D: Record<string, [number, number]> = { ArrowLeft: [-s, 0], ArrowRight: [s, 0], ArrowUp: [0, -s], ArrowDown: [0, s] }; if (D[e.key]) { e.preventDefault(); e.stopPropagation(); setM(bouge(m, ...D[e.key], quoi)); } };
  const mm = (k: keyof Marges) => Math.round((m[k] * (k === "h" || k === "b" ? taille.h : taille.l) * 25.4) / 72), pct = (x: number) => `${100 * x}%`;
  return (
    <section className="rogner" aria-label={t(l("Rogner", "Crop"))}>
      <div className="rogner-vue"><div ref={boite} style={{ aspectRatio: `${taille.l} / ${taille.h}`, width: `min(100%, ${(30 * taille.l) / taille.h}rem)` }}>
        <canvas ref={toile} />
        <div className="rogner-cadre" role="group" tabIndex={0} aria-label={t(l("Zone gardée, à déplacer avec les flèches", "Kept area, move with the arrow keys"))} style={{ top: pct(m.h), right: pct(m.d), bottom: pct(m.b), left: pct(m.g) }} onKeyDown={(e) => touche(e, "tout")} onPointerDown={(e) => appui(e, "tout")} onPointerMove={glisse} onPointerUp={lache} onPointerCancel={lache}>
          {(["hg", "hd", "bg", "bd"] as const).map((k) => <button key={k} type="button" className={`rogner-coin ${k}`} aria-label={`${t(l("Coin", "Corner"))} : ${t(k[0] === "h" ? l("en haut", "top") : l("en bas", "bottom"))}, ${t(k[1] === "g" ? l("à gauche", "left") : l("à droite", "right"))}`} onKeyDown={(e) => touche(e, k)} onPointerDown={(e) => appui(e, k)} onPointerMove={glisse} onPointerUp={lache} onPointerCancel={lache} />)}
        </div>
      </div></div>
      <div className="rogner-choix"><h3>{t(l("Rogner", "Crop"))} {combien > 1 ? t(l(`${combien} pages`, `${combien} pages`)) : t(l("1 page", "1 page"))}</h3>
        <p className="info">{t(l("Tirez les coins, ou écrivez ce qu'il faut couper, en millimètres.", "Drag the corners, or type how much to cut, in millimetres."))}</p>
        <div className="paire">{cotes.map(([k, n]) => <Champ key={k} nom={t(n)}><input type="number" min={0} step={1} value={mm(k)} onChange={(x) => { const v = (Math.max(0, +x.target.value || 0) * 72) / 25.4 / (k === "h" || k === "b" ? taille.h : taille.l), a = { h: "b", b: "h", g: "d", d: "g" }[k] as keyof Marges; setM({ ...m, [k]: Math.min(1 - min - m[a], v) }); }} /></Champ>)}</div>
        <div className="actions"><button type="button" className="bouton plein" onClick={() => appliquer(m)}>{t(l("Rogner", "Crop"))}</button><button type="button" className="bouton" onClick={blanches}>{t(l("Enlever les marges blanches", "Remove white margins"))}</button><button type="button" className="bouton" onClick={fermer}>{t(l("Fermer", "Close"))}</button></div>
        <p className="info petit">{t(l("Ce qui est coupé ne se voit plus, mais reste dans le fichier. Pour effacer une information sensible, utilisez « Censurer » dans l'outil « Modifier un PDF ».", "What is cropped is no longer visible, but stays in the file. To erase sensitive information, use “Redact” in the “Edit a PDF” tool."))}</p></div>
    </section>
  );
}
