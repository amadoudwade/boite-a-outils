"use client";
/* Le direct de la plateforme : qui est là (un numéro tiré au sort, changé chaque jour), et les chiffres de la page Statistiques. */
import { useEffect, useState } from "react";
import { outils, type IdOutil } from "@/data/outils";
import { essai } from "@/data/pages";
import { api } from "./magasin";

export type Usage = { outil: IdOutil; jour: number; semaine: number; mois: number };
export type Direct = { usages: Usage[]; jours: { j: string; n: number }[]; documents: { outil: IdOutil; n: number; jour: number }[]; idees: number; votes: number; livrees: number; depuis: string | null; enligne: number; heure: { t: number; n: number }[]; recents: { outil: IdOutil; t: number }[]; maintenant: number };

const numeroDuJour = () => { const j = new Date().toISOString().slice(0, 10); try { const g = JSON.parse(localStorage.getItem("ct-direct") ?? "null"); if (g?.j === j && g.id) return g.id as string; const id = crypto.randomUUID(); localStorage.setItem("ct-direct", JSON.stringify({ j, id })); return id; } catch { return (secours ||= crypto.randomUUID()); } };
let secours = "";
const signe = async () => { if (!essai && document.visibilityState === "visible") await api("presence", { id: numeroDuJour() }).catch(() => { /* le direct n'est jamais indispensable */ }); };
/** Un signe toutes les 30 secondes, seulement quand la page est sous les yeux. */
export function useSignes() {
  useEffect(() => { if (essai) return; signe(); const h = setInterval(signe, 30_000); document.addEventListener("visibilitychange", signe); return () => { clearInterval(h); document.removeEventListener("visibilitychange", signe); }; }, []);
}
/** Compte un document préparé avec l'outil ouvert. Rien d'autre que le nom de l'outil ne part. */
export const compterDocument = (outil = location.hash.slice(1)) => { if (!essai && outils.some((o) => o.id === outil)) api("documents", { outil }).catch(() => { /* le compteur n'empêche jamais un téléchargement */ }); };

/** Les chiffres, relus toutes les 5 secondes tant que la page est visible. */
export function useDirect() {
  const [d, setD] = useState<Direct | null>(null), [panne, setPanne] = useState(false);
  useEffect(() => {
    let fin = false, h = 0; const lire = async () => { clearTimeout(h); if (document.visibilityState === "visible") try { const x = essai ? invente() : await api<Direct>("statistiques"); if (!fin) { setD(x); setPanne(false); } } catch { if (!fin) setPanne(true); } if (!fin) h = window.setTimeout(lire, 5000); };
    const vu = () => { if (document.visibilityState === "visible") lire(); }; signe().then(lire); document.addEventListener("visibilitychange", vu); return () => { fin = true; clearTimeout(h); document.removeEventListener("visibilitychange", vu); };
  }, []); return { d, panne };
}

/* La version d'essai : des chiffres inventés, qui bougent pour montrer la page. */
let faux: Direct | null = null;
function invente(): Direct {
  const t = Date.now(), noms = outils.map((o) => o.id), h = (n: number) => { const x = Math.sin(n * 12.9898) * 43758.5453; return x - Math.floor(x); };
  if (!faux) { const poids: Partial<Record<IdOutil, number>> = { "pdf-word": 212, traduire: 188, fusion: 171, signature: 143, "compresser-pdf": 118, facture: 86, lire: 64, qr: 57, comparer: 41, proteger: 36, "image-texte": 33 }; faux = { usages: noms.map((outil, i) => { const m = poids[outil] ?? 4 + Math.round(h(i) * 22); return { outil, mois: m, semaine: Math.round(m * 0.31), jour: Math.round(m * 0.06) }; }), jours: Array.from({ length: 30 }, (_, i) => { const d = new Date(t - (29 - i) * 864e5), w = [0, 6].includes(d.getUTCDay()); return { j: d.toISOString().slice(0, 10), n: Math.round((w ? 9 : 48) + i * 0.9 + h(i + 50) * 22) }; }), documents: noms.map((outil, i) => ({ outil, n: Math.round((poids[outil] ?? 6) * (0.6 + h(i + 9) * 0.3)), jour: Math.round((poids[outil] ?? 6) * 0.04) })), idees: 14, votes: 96, livrees: 3, depuis: new Date(t - 30 * 864e5).toISOString().slice(0, 10), enligne: 17, heure: Array.from({ length: 60 }, (_, i) => ({ t: t - (59 - i) * 60e3, n: Math.round(11 + 5 * Math.sin(i / 9) + h(i) * 4) })), recents: (["fusion", "traduire", "signature", "qr", "pdf-word", "lire"] as IdOutil[]).map((outil, i) => ({ outil, t: t - 20e3 - i * 95e3 })), maintenant: t }; return faux; }
  const id = noms[Math.floor(Math.random() ** 2 * 14) % noms.length], oui = Math.random() < 0.75; faux = { ...faux, enligne: Math.max(6, Math.min(34, faux.enligne + Math.round(Math.random() * 4 - 2))), maintenant: t, ...(oui && { usages: faux.usages.map((u) => (u.outil === id ? { outil: id, jour: u.jour + 1, semaine: u.semaine + 1, mois: u.mois + 1 } : u)), jours: faux.jours.map((x, i) => (i === 29 ? { ...x, n: x.n + 1 } : x)), documents: faux.documents.map((x) => (x.outil === id ? { ...x, n: x.n + 1, jour: x.jour + 1 } : x)), recents: [{ outil: id, t }, ...faux.recents].slice(0, 8) }) }; return faux;
}
