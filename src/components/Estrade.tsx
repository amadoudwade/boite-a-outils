"use client";

import { AnimatePresence, useInView, useMotionValue, useReducedMotion, useSpring, useTransform } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import { l } from "@/data/langue";
import { outils, type IdOutil, type Outil } from "@/data/outils";
import Scene, { type NomScene } from "./scenes/Scene";
import { doux } from "./scenes/pieces";
import Icone from "./Icones";
import { useReglages } from "./Reglages";

/** Les scènes en longueur, un peu réduites ici pour laisser la question et la recherche dégagées. */
const longues = new Set<NomScene>(["signature", "devises", "cahier", "motdepasse", "prudence", "connexion"]);
const tour: NomScene[] = ["marque", "fusion", "signature", "detourage", "facture", "qr", "devises", "organiser", "chiffrer"];

/** La scène de l'accueil : elle montre un outil après l'autre, ou celui que l'on est en train de chercher. Elle suit doucement la souris, et un bouton l'arrête. */
export default function Estrade({ cherche, ouvrir }: { cherche: IdOutil | "nouveau" | null; ouvrir: (o: Outil, d: HTMLElement | null) => void }) {
  const { t } = useReglages(), calme = useReducedMotion(), boite = useRef<HTMLDivElement>(null), vu = useInView(boite, { amount: 0.3 }), [k, setK] = useState(0), [arret, setArret] = useState(false);
  const n: NomScene = cherche ?? (calme ? "fusion" : tour[k]), o = outils.find((x) => x.id === n), marche = !cherche && !arret && !calme && vu;
  useEffect(() => { if (!marche) return; const h = setTimeout(() => setK((x) => (x + 1) % tour.length), k ? 3800 : 2600); return () => clearTimeout(h); }, [marche, k]);
  const x = useMotionValue(0), y = useMotionValue(0), ressort = { stiffness: 70, damping: 18 }, sx = useSpring(x, ressort), sy = useSpring(y, ressort);
  const rotateY = useTransform(sx, [-0.5, 0.5], [-24, 6]), rotateX = useTransform(sy, [-0.5, 0.5], [16, -4]);
  useEffect(() => {
    if (calme || !matchMedia("(hover: hover)").matches) return;
    const h = (e: PointerEvent) => { x.set(e.clientX / innerWidth - 0.5); y.set(e.clientY / innerHeight - 0.5); };
    addEventListener("pointermove", h, { passive: true }); return () => removeEventListener("pointermove", h);
  }, [calme, x, y]);
  return (
    <div ref={boite} className="estrade">
      <div className="estrade-vue" aria-hidden="true">
        <m.div className="estrade-plan" style={{ rotateX, rotateY }}>
          <AnimatePresence mode="popLayout" initial={false}>
            <m.div key={n} className="estrade-scene" initial={{ opacity: 0, y: 46, scale: 0.94 }} animate={{ opacity: 1, y: 0, scale: 1, transition: { duration: 0.7, ease: doux } }} exit={{ opacity: 0, y: -34, scale: 0.97, transition: { duration: 0.32, ease: doux } }}>
              <m.div className={longues.has(n) ? "longue" : ""} initial="repos" animate="joue" variants={{ repos: {}, joue: { transition: { delayChildren: n === "marque" ? 0.05 : 0.55 } } }}><Scene n={n} /></m.div>
            </m.div>
          </AnimatePresence>
        </m.div>
      </div>
      <div className="estrade-pied">
        {o ? <button type="button" className="legende" onClick={() => ouvrir(o, null)}><span>{t(o.nom)}</span><Icone n="fleche" /></button> : <span />}
        {!cherche && !calme && <button type="button" className="rond" onClick={() => setArret(!arret)} aria-label={arret ? t(l("Reprendre l'animation", "Resume the animation")) : t(l("Arrêter l'animation", "Pause the animation"))}><svg className="ico" width="16" height="16" viewBox="0 0 16 16" fill="currentColor" aria-hidden="true">{arret ? <path d="M4 2.500v11l9-5.500z" /> : <path d="M3.500 2.500h3v11h-3zM9.500 2.500h3v11h-3z" />}</svg></button>}
      </div>
    </div>
  );
}
