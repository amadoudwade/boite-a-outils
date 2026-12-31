"use client";

import { useInView } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useRef, useState } from "react";
import type { Outil } from "@/data/outils";
import { tons } from "@/data/vitrines";
import Scene from "./scenes/Scene";
import { useReglages } from "./Reglages";

/** Un outil dans sa vitrine. La scène se joue une fois quand elle entre à l'écran, puis à chaque survol ou au clavier. */
export default function Vitrine({ o, ouvrir, largeur = "", rang = 0 }: { o: Outil; ouvrir: (o: Outil, d: HTMLElement | null) => void; largeur?: string; rang?: number }) {
  const { t } = useReglages(), ref = useRef<HTMLLIElement>(null), plaque = useRef<HTMLSpanElement>(null), vu = useInView(ref, { once: true, amount: 0.55 }), [eveil, setEveil] = useState(false), [pres, setPres] = useState(false);
  useEffect(() => { if (!vu) return; const a = setTimeout(() => setEveil(true), rang * 120), b = setTimeout(() => setEveil(false), rang * 120 + 2300); return () => { clearTimeout(a); clearTimeout(b); }; }, [vu, rang]);
  return (
    <li ref={ref} className={largeur}>
      <m.button type="button" className="vitrine" initial="repos" animate={pres || eveil ? "joue" : "repos"} onHoverStart={() => setPres(true)} onHoverEnd={() => setPres(false)} onFocus={(e) => { if (e.currentTarget.matches(":focus-visible")) setPres(true); }} onBlur={() => setPres(false)} onClick={() => ouvrir(o, plaque.current)}>
        <span ref={plaque} className={`plaque ton-${tons[o.id]}`}><Scene n={o.id} /></span>
        <b>{t(o.nom)}</b><small>{t(o.phrase)}</small>
      </m.button>
    </li>
  );
}
