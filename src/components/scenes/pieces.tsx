"use client";
/* Les pièces dont sont faites les scènes : une feuille, une photo, une pièce de monnaie. Tout est dessiné dans un cadre de 240 par 160 ;
   ce qui dépasse à gauche et à droite n'apparaît que dans les grandes vitrines et sur la scène de l'accueil. */
import * as m from "motion/react-m";
import type { ReactNode, SVGProps } from "react";

type Pose = Record<string, number | string | number[]>;
export const doux = [0.22, 0.8, 0.24, 1] as const;
const neutre: Record<string, number> = { scale: 1, scaleX: 1, scaleY: 1, opacity: 1, pathLength: 1 };
/** Les deux états d'un élément : « repos », puis « joue » quand on s'en approche. */
const etats = (r: Pose, j: Pose, d: number, t: number) => ({
  repos: { ...Object.fromEntries(Object.keys(j).map((k) => [k, neutre[k] ?? 0])), ...r, transition: { duration: 0.45, ease: doux } },
  joue: { ...j, transition: { duration: t, delay: d, ease: doux } },
});
type Jeu = { r?: Pose; j: Pose; d?: number; t?: number; o?: [number, number] };
export function G({ r = {}, j, d = 0, t = 0.75, o, children }: Jeu & { children: ReactNode }) { return <m.g variants={etats(r, j, d, t)} style={o && { originX: o[0], originY: o[1] }}>{children}</m.g>; }
/** Un trait qui se dessine. */
export function Trait({ d: trace, r = {}, j = { pathLength: [0, 1] }, retard = 0, t = 1.1, ...p }: { d: string; r?: Pose; j?: Pose; retard?: number; t?: number } & Pick<SVGProps<SVGPathElement>, "stroke" | "strokeWidth" | "strokeOpacity">) {
  return <m.path d={trace} fill="none" strokeLinecap="round" strokeLinejoin="round" stroke="var(--trait)" strokeWidth={3} {...p} variants={etats(r, j, retard, t)} />;
}
export const Ligne = ({ x, y, w, c = "var(--ligne)", h = 3 }: { x: number; y: number; w: number; c?: string; h?: number }) => <rect x={x} y={y} width={w} height={h} rx={h / 2} fill={c} />;

/** Une feuille, avec son coin plié et quelques lignes. L'ombre est un simple aplat décalé, léger à dessiner. */
export function Feuille({ x = 88, y = 38, w = 64, h = 84, n = 5, titre = true, pli = true, blanche = false, children }: { x?: number; y?: number; w?: number; h?: number; n?: number; titre?: boolean; pli?: boolean; blanche?: boolean; children?: ReactNode }) {
  const c = pli ? 13 : 0, L = [1, 0.86, 0.94, 0.7, 0.9, 0.6, 0.8, 0.5];
  return (
    <g transform={`translate(${x} ${y})`}>
      <path d={`M3 5H${w - c}L${w + 1} ${c + 5}V${h + 2}a4 4 0 0 1-4 4H1a4 4 0 0 1-4-4V9a4 4 0 0 1 4-4z`} fill="var(--ombre-scene)" />
      <path d={`M3 0H${w - c}L${w} ${c}V${h - 3}a3 3 0 0 1-3 3H3a3 3 0 0 1-3-3V3a3 3 0 0 1 3-3z`} fill="var(--papier)" />
      {pli && <path d={`M${w - c} 0L${w} ${c}H${w - c + 2.500}a2.500 2.500 0 0 1-2.500-2.500z`} fill="var(--pli)" />}
      {!blanche && <>{titre && <Ligne x={9} y={13} w={w * 0.42} c="var(--encre-scene)" h={4} />}{Array.from({ length: n }, (_, i) => <Ligne key={i} x={9} y={(titre ? 26 : 14) + i * 9} w={(w - 18) * L[i % L.length]} />)}</>}
      {children}
    </g>
  );
}
/** Une photo : un ciel, un soleil, deux versants taillés comme les lames du logo. */
export function Photo({ x = 0, y = 0, w = 84, h = 60, bord = 4 }: { x?: number; y?: number; w?: number; h?: number; bord?: number }) {
  const W = w - 2 * bord, H = h - 2 * bord;
  return (
    <g transform={`translate(${x} ${y})`}>
      <rect x={-2} y={4} width={w + 4} height={h + 3} rx={5} fill="var(--ombre-scene)" /><rect width={w} height={h} rx={4} fill="var(--papier)" />
      <g transform={`translate(${bord} ${bord})`}><rect width={W} height={H} rx={1.5} fill="var(--ciel)" /><circle cx={W * 0.74} cy={H * 0.3} r={H * 0.13} fill="var(--soleil)" /><path d={`M0 ${H * 0.74}L${W * 0.34} ${H * 0.28}L${W * 0.66} ${H}H0z`} fill="var(--versant)" /><path d={`M${W * 0.4} ${H}L${W * 0.72} ${H * 0.5}L${W} ${H * 0.8}V${H}z`} fill="var(--versant2)" /></g>
    </g>
  );
}
export function Piece({ x, y, r = 27, signe, or = false }: { x: number; y: number; r?: number; signe: string; or?: boolean }) {
  return <g transform={`translate(${x} ${y})`}><circle cy={4} r={r + 1} fill="var(--ombre-scene)" /><circle r={r} fill={or ? "var(--soleil)" : "var(--papier)"} /><circle r={r - 4.5} fill="none" stroke={or ? "#fff" : "var(--ligne)"} strokeOpacity={or ? 0.6 : 1} strokeWidth={1.4} /><text textAnchor="middle" y={r * 0.28} fontSize={signe.length > 1 ? r * 0.6 : r * 0.92} fontWeight={600} fill="var(--encre-scene)" fontFamily="var(--corps)">{signe}</text></g>;
}
