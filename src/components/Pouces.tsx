"use client";

import { AnimatePresence } from "motion/react";
import * as m from "motion/react-m";
import { useState } from "react";
import { l } from "@/data/langue";
import { useReglages } from "./Reglages";

const vif = { type: "spring", stiffness: 420, damping: 17 } as const, eclats = Array.from({ length: 10 }, (_, i) => { const a = (i / 10) * Math.PI * 2 - 0.3, d = i % 2 ? 34 : 25; return { x: Math.cos(a) * d, y: Math.sin(a) * d }; });

/** Le dessin d'un pouce, plein. Baissé, c'est le même, retourné. */
const Main = () => <svg width="24" height="24" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><rect x="2.200" y="10.300" width="4.400" height="10.700" rx="1.700" /><path d="M8.400 11.500c0-.4.1-.7.3-1.100l3.200-6.500c.3-.6 1-1 1.700-.8 1.500.3 2.400 1.800 2 3.300l-.7 2.700h3.900c1.800 0 3.100 1.700 2.700 3.400l-1.400 5.700c-.4 1.700-1.900 2.800-3.600 2.800h-5.500c-1.400 0-2.600-1.200-2.600-2.600z" /></svg>;

function Pouce({ sens, n, choisi, peut, donner }: { sens: 1 | -1; n: number; choisi: boolean; peut: boolean; donner: () => void }) {
  const { t } = useReglages(), [coup, setCoup] = useState(0), haut = sens === 1;
  return (
    <m.button type="button" className={`pouce ${haut ? "haut" : "bas"}`} aria-pressed={choisi} disabled={!peut} initial="repos" whileHover="pres" whileTap="appui"
      onClick={() => { if (!choisi) setCoup((x) => x + 1); donner(); }} aria-label={haut ? t(l(`Je suis pour, ${n} votes`, `I am for it, ${n} votes`)) : t(l(`Je suis contre, ${n} votes`, `I am against it, ${n} votes`))}>
      <AnimatePresence initial={false}>{choisi && <m.span key="f" className="pouce-fond" initial={{ scale: 0 }} animate={{ scale: 1 }} exit={{ scale: 0, opacity: 0 }} transition={{ duration: 0.34, ease: [0.2, 0.8, 0.2, 1] }} />}</AnimatePresence>
      {/* Trois mouvements : il s'incline au survol, s'écrase au toucher, bondit quand le vote est donné. */}
      <m.span className="pouce-main" variants={{ repos: { rotate: 0, y: 0, scale: 1 }, pres: { rotate: -12 * sens, y: -2 * sens }, appui: { scale: 0.8 } }} transition={vif}>
        <m.span key={coup} initial={coup ? { scale: 0.5, rotate: 34 * sens, y: 8 * sens } : false} animate={{ scale: 1, rotate: 0, y: 0 }} transition={{ type: "spring", stiffness: 380, damping: 11 }}><i className={haut ? "" : "retourne"}><Main /></i></m.span>
        {coup > 0 && haut && <span key={`e${coup}`} className="pouce-eclats">{eclats.map((e, i) => <m.i key={i} initial={{ x: 0, y: 0, scale: 1, opacity: 1 }} animate={{ x: e.x, y: e.y, scale: 0, opacity: 1 }} transition={{ duration: 0.6, delay: 0.06, ease: [0.1, 0.7, 0.3, 1] }} />)}</span>}
      </m.span>
      <span className="pouce-n"><AnimatePresence mode="popLayout" initial={false}><m.b key={n} initial={{ y: "70%", opacity: 0 }} animate={{ y: 0, opacity: 1 }} exit={{ y: "-70%", opacity: 0 }} transition={{ duration: 0.26, ease: [0.2, 0.8, 0.2, 1] }}>{n}</m.b></AnimatePresence></span>
    </m.button>
  );
}

/** Le vote : deux pouces dans une seule capsule. */
export default function Pouces({ haut, bas, vote, peut, donner }: { haut: number; bas: number; vote: number; peut: boolean; donner: (sens: 1 | -1) => void }) {
  const { t } = useReglages();
  return <div className="pouces" role="group" aria-label={t(l("Votre avis", "Your opinion"))}><Pouce sens={1} n={haut} choisi={vote === 1} peut={peut} donner={() => donner(1)} /><Pouce sens={-1} n={bas} choisi={vote === -1} peut={peut} donner={() => donner(-1)} /></div>;
}
