"use client";

import { AnimatePresence, useInView, useReducedMotion } from "motion/react";
import * as m from "motion/react-m";
import { useEffect, useMemo, useRef, useState } from "react";
import { l, type L } from "@/data/langue";
import { outils, type IdOutil } from "@/data/outils";
import { adresse } from "@/data/pages";
import { tons } from "@/data/vitrines";
import { useDirect, type Direct } from "@/lib/direct";
import Icone from "./Icones";
import { useGestes } from "./Plateforme";
import { useReglages } from "./Reglages";
import Scene from "./scenes/Scene";
import { doux } from "./scenes/pieces";

const parId = new Map(outils.map((o) => [o.id, o])), fmt = (n: number, g: string) => n.toLocaleString(g === "fr" ? "fr-FR" : "en-GB");
/** Un nombre qui défile jusqu'à sa nouvelle valeur. La vraie valeur est lue d'un coup par un lecteur d'écran. */
function Nombre({ v }: { v: number }) {
  const { langue } = useReglages(), calme = useReducedMotion(), ref = useRef<HTMLSpanElement>(null), vu = useInView(ref, { once: true }), [x, setX] = useState(0), de = useRef(0);
  useEffect(() => { if (!vu) return; const a = de.current, t0 = performance.now(), d = a === 0 ? 1300 : 650; let h = 0; if (calme || a === v) { de.current = v; setX(v); return; } const pas = (t: number) => { const k = Math.min(1, (t - t0) / d), y = Math.round(a + (v - a) * (1 - (1 - k) ** 4)); de.current = y; setX(y); if (k < 1) h = requestAnimationFrame(pas); }; h = requestAnimationFrame(pas); return () => cancelAnimationFrame(h); }, [v, vu, calme]);
  return <span ref={ref} className="nombre"><span className="masque">{fmt(v, langue)}</span><span aria-hidden="true">{fmt(x, langue)}</span></span>;
}
function depuis(ms: number): L { const s = Math.max(0, Math.round(ms / 1000)), mn = Math.round(s / 60), h = Math.round(mn / 60); return s < 45 ? l("à l'instant", "just now") : mn < 60 ? l(`il y a ${Math.max(1, mn)} min`, `${Math.max(1, mn)} min ago`) : h < 24 ? l(`il y a ${h} h`, `${h} h ago`) : l("hier ou avant", "yesterday or earlier"); }

/** Le ciel des présents : chaque point qui tourne est un collègue en ligne. Au centre, le dernier outil ouvert. */
function Ciel({ d }: { d: Direct }) {
  const calme = useReducedMotion(), boite = useRef<HTMLDivElement>(null), vu = useInView(boite), svg = useRef<SVGSVGElement>(null), r = d.recents[0], cle = r ? `${r.outil}-${r.t}` : "marque", n = Math.min(40, d.enligne);
  useEffect(() => { if (vu && !calme) svg.current?.unpauseAnimations(); else svg.current?.pauseAnimations(); }, [vu, calme]);
  const O = [[196, 74], [222, 108], [232, 146]], trace = ([a, b]: number[]) => `M${240 - a} 160a${a} ${b} 0 1 0 ${2 * a} 0a${a} ${b} 0 1 0 ${-2 * a} 0`;
  return (
    <div ref={boite} className="ciel" aria-hidden="true">
      <svg ref={svg} viewBox="0 0 480 320">{O.map((o, i) => <path key={i} d={trace(o)} className="orbite" />)}
        <AnimatePresence>{!calme && <m.circle key={cle} cx="240" cy="160" r="96" className="onde" initial={{ scale: 0.7, opacity: 0.9 }} animate={{ scale: 2.1, opacity: 0 }} exit={{ opacity: 0 }} transition={{ duration: 1.8, ease: doux }} />}</AnimatePresence>
        {Array.from({ length: n }, (_, i) => { const o = O[i % 3], s = 46 + (i % 3) * 16, f = (i * 0.61803) % 1; return <g key={i} className={i ? "astre" : "astre moi"}><m.g initial={{ opacity: 0 }} animate={{ opacity: 1 }} transition={{ duration: 0.8 }}><circle r={i ? 9 : 13} className="halo" /><circle r={i ? 4.5 : 6} /></m.g><animateMotion dur={`${s}s`} begin={`${-f * s}s`} repeatCount="indefinite" path={trace(o)} /></g>; })}
      </svg>
      <div className="ciel-centre"><AnimatePresence mode="popLayout" initial={false}><m.div key={cle} className={`plaque ton-${r ? tons[r.outil] : 1}`} initial={{ opacity: 0, scale: 0.82, y: 18 }} animate={{ opacity: 1, scale: 1, y: 0, transition: { duration: 0.6, ease: doux } }} exit={{ opacity: 0, scale: 0.9, y: -16, transition: { duration: 0.3 } }}><m.div initial="repos" animate="joue"><Scene n={r?.outil ?? "marque"} /></m.div></m.div></AnimatePresence></div>
    </div>
  );
}

/** Un graphique et ses chiffres en tableau, pour qui ne voit pas le dessin. */
function Cadre({ titre, mot, lignes, tetes, children }: { titre: string; mot: string; lignes: [string, number][]; tetes: [string, string]; children: React.ReactNode }) {
  const { t, langue } = useReglages();
  return <figure className="courbe-cadre"><figcaption><h3>{titre}</h3><p>{mot}</p></figcaption>{children}<details><summary>{t(l("Voir les chiffres", "See the figures"))}</summary><div className="table-defile" tabIndex={0} role="region" aria-label={titre}><table><thead><tr><th scope="col">{tetes[0]}</th><th scope="col">{tetes[1]}</th></tr></thead><tbody>{lignes.map(([a, b], i) => <tr key={i}><th scope="row">{a}</th><td>{fmt(b, langue)}</td></tr>)}</tbody></table></div></details></figure>;
}
const rond = (x: number) => { const p = 10 ** Math.floor(Math.log10(Math.max(1, x))), k = [1, 2, 4, 5, 10].find((q) => q * p >= x)!; return Math.max(4, k * p); };
function Barres({ jours, nom }: { jours: Direct["jours"]; nom: (j: string) => string }) {
  const { t, langue } = useReglages(), ref = useRef<HTMLDivElement>(null), vu = useInView(ref, { once: true, amount: 0.4 }), [s, setS] = useState<number | null>(null), H = rond(Math.max(...jours.map((x) => x.n))), x = s === null ? null : jours[s];
  return <div className="trace"><span className="sommet">{fmt(H, langue)}</span><div ref={ref} className="barres" role="img" aria-label={t(l(`Ouvertures d'outils par jour, sur 30 jours. Aujourd'hui : ${jours.at(-1)!.n}.`, `Tool openings per day over 30 days. Today: ${jours.at(-1)!.n}.`))} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(); setS(Math.max(0, Math.min(jours.length - 1, Math.floor(((e.clientX - r.left) / r.width) * jours.length)))); }} onPointerLeave={() => setS(null)}>{jours.map((j, i) => <span key={j.j} className={i === s ? "sur" : i === jours.length - 1 ? "ce-jour" : ""}><i style={{ height: vu ? `${(100 * j.n) / H}%` : 0, transitionDelay: `${i * 18}ms` }} /></span>)}</div>{x && <div className="bulle-chiffre" style={{ left: `${((s! + 0.5) / jours.length) * 100}%` }}><b>{fmt(x.n, langue)}</b><span>{nom(x.j)}</span></div>}<div className="axe"><span>{nom(jours[0].j)}</span><span>{t(l("aujourd'hui", "today"))}</span></div></div>;
}
function Ligne60({ P }: { P: Direct["heure"] }) {
  const { t, langue } = useReglages(), ref = useRef<HTMLDivElement>(null), vu = useInView(ref, { once: true, amount: 0.4 }), [s, setS] = useState<number | null>(null), H = rond(Math.max(...P.map((x) => x.n))), X = (i: number) => (P.length < 2 ? 600 : 600 - (P.length - 1 - i) * (600 / 59)), Y = (n: number) => 158 - (n / H) * 150, d = P.map((p, i) => `${i ? "L" : "M"}${X(i).toFixed(1)} ${Y(p.n).toFixed(1)}`).join(""), z = P[s ?? P.length - 1], zi = s ?? P.length - 1, heure = (q: number) => new Date(q).toLocaleTimeString(langue === "fr" ? "fr-FR" : "en-GB", { hour: "2-digit", minute: "2-digit" });
  return <div className="trace"><span className="sommet">{fmt(H, langue)}</span><div ref={ref} className="ligne60" role="img" aria-label={t(l(`Collègues en ligne pendant la dernière heure. En ce moment : ${P.at(-1)!.n}.`, `Colleagues online over the last hour. Right now: ${P.at(-1)!.n}.`))} onPointerMove={(e) => { const r = e.currentTarget.getBoundingClientRect(), x = ((e.clientX - r.left) / r.width) * 600; setS(P.reduce((a, _, i) => (Math.abs(X(i) - x) < Math.abs(X(a) - x) ? i : a), 0)); }} onPointerLeave={() => setS(null)}><svg viewBox="0 0 600 160" preserveAspectRatio="none"><line x1="0" x2="600" y1="8" y2="8" className="repere60" /><line x1="0" x2="600" y1="83" y2="83" className="repere60" /><path d={`${d}L600 160L${X(0)} 160Z`} className="aire" style={{ opacity: vu ? 1 : 0 }} /><m.path d={d} className="fil" initial={{ pathLength: 0 }} animate={{ pathLength: vu ? 1 : 0 }} transition={{ duration: 1.6, ease: doux }} /></svg>{s !== null && <u style={{ left: `${X(zi) / 6}%` }} />}<em className={s === null ? "vif" : ""} style={{ left: `${X(zi) / 6}%`, top: `${Y(z.n) / 1.6}%` }} /></div>{s !== null && <div className="bulle-chiffre" style={{ left: `${X(s) / 6}%` }}><b>{fmt(P[s].n, langue)}</b><span>{heure(P[s].t)}</span></div>}<div className="axe"><span>{t(l("il y a une heure", "an hour ago"))}</span><span>{t(l("maintenant", "now"))}</span></div></div>;
}

const periodes = [["jour", l("Aujourd'hui", "Today")], ["semaine", l("7 jours", "7 days")], ["mois", l("30 jours", "30 days")]] as const;
const bilans: { ids: IdOutil[]; nom: L }[] = [{ ids: ["traduire"], nom: l("documents traduits", "documents translated") }, { ids: ["pdf-word"], nom: l("fichiers convertis", "files converted") }, { ids: ["signature"], nom: l("signatures posées", "signatures added") }, { ids: ["fusion", "organiser"], nom: l("PDF assemblés", "PDFs assembled") }, { ids: ["proteger", "chiffrer"], nom: l("fichiers protégés", "files protected") }, { ids: ["facture"], nom: l("factures et devis", "invoices and quotes") }];

export default function Statistiques() {
  const { t, langue } = useReglages(), { ouvrir, proposer } = useGestes(), { d, panne } = useDirect(), [per, setPer] = useState<"jour" | "semaine" | "mois">("mois"), G = langue === "fr" ? "fr-FR" : "en-GB", nomJour = (j: string) => new Date(`${j}T12:00:00Z`).toLocaleDateString(G, { day: "numeric", month: "long", timeZone: "UTC" }).replace(/^1 (?=\p{L})/u, langue === "fr" ? "1er " : "1 ");
  const rangs = useMemo(() => (d?.usages ?? []).filter((u) => parId.has(u.outil) && u[per] > 0).sort((a, b) => b[per] - a[per] || a.outil.localeCompare(b.outil)).slice(0, 8), [d, per]), premier = rangs[0], somme = (k: "jour" | "semaine" | "mois") => (d?.usages ?? []).reduce((s, u) => s + u[k], 0), docs = (d?.documents ?? []).reduce((s, x) => s + x.n, 0), docsJour = (d?.documents ?? []).reduce((s, x) => s + x.jour, 0), dernier = d?.recents[0];
  if (!d) return <section className="devant direct"><div className="devant-texte"><h1>{t(l("La plateforme en direct", "The platform, live"))}</h1><p role="status">{panne ? t(l("Les chiffres ne sont pas disponibles pour le moment. Les outils, eux, fonctionnent.", "The figures are not available right now. The tools still work.")) : t(l("Chargement…", "Loading…"))}</p></div></section>;
  return (
    <>
      <section className="devant direct">
        <div className="devant-texte">
          <h1>{t(l("La plateforme en direct", "The platform, live"))}</h1>
          <p className="en-ligne"><i aria-hidden="true" /><b><Nombre v={d.enligne} /></b><span>{d.enligne > 1 ? t(l("collègues en ligne en ce moment", "colleagues online right now")) : t(l("collègue en ligne en ce moment", "colleague online right now"))}</span></p>
          <p>{panne ? t(l("Connexion interrompue. Les chiffres reprendront tout seuls.", "Connection lost. The figures will resume on their own.")) : t(l("Chaque point qui tourne est un appareil connecté.", "Each moving dot is a connected device."))}</p>
        </div>
        <div className="estrade"><Ciel d={d} /><div className="estrade-pied">{dernier && parId.has(dernier.outil) ? <button type="button" className="legende" onClick={() => ouvrir(parId.get(dernier.outil)!, null)}><span>{t(parId.get(dernier.outil)!.nom)}, {t(depuis(d.maintenant - dernier.t))}</span><Icone n="fleche" /></button> : <span />}</div></div>
      </section>
      <section className="chiffres" aria-label={t(l("En bref", "In short"))}><dl>
        <div><dt>{t(l("outils ouverts aujourd'hui", "tools opened today"))}</dt><dd><Nombre v={somme("jour")} /></dd><dd className="detail">{t(l(`${fmt(somme("mois"), langue)} en 30 jours`, `${fmt(somme("mois"), langue)} in 30 days`))}</dd></div>
        <div><dt>{t(l("documents préparés", "documents prepared"))}</dt><dd><Nombre v={docs} /></dd><dd className="detail">{docsJour ? t(l(`dont ${fmt(docsJour, langue)} aujourd'hui`, `including ${fmt(docsJour, langue)} today`)) : d.depuis ? t(l(`depuis le ${nomJour(d.depuis)}`, `since ${nomJour(d.depuis)}`)) : t(l("le compte commence", "counting starts now"))}</dd></div>
        <div><dt>{t(l("idées publiées", "published ideas"))}</dt><dd><Nombre v={d.idees} /></dd><dd className="detail">{t(l(`${fmt(d.livrees, langue)} déjà livrée${d.livrees > 1 ? "s" : ""}`, `${fmt(d.livrees, langue)} already delivered`))}</dd></div>
        <div><dt>{t(l("votes de collègues", "votes from colleagues"))}</dt><dd><Nombre v={d.votes} /></dd><dd className="detail"><a href={adresse("suggestions", langue)}>{t(l("Donner mon avis", "Have my say"))}</a></dd></div>
      </dl></section>
      <section className="palmares" aria-labelledby="t-palmares">
        <div className="palmares-tete"><h2 id="t-palmares">{t(l("Les plus utilisés", "Most used"))}</h2><div className="segments" role="group" aria-label={t(l("Période", "Period"))}>{periodes.map(([k, n]) => <button key={k} type="button" aria-pressed={per === k} onClick={() => setPer(k)}>{t(n)}</button>)}</div></div>
        {premier ? <div className="palmares-corps">
          <button type="button" className="vitrine champion" onClick={(e) => ouvrir(parId.get(premier.outil)!, e.currentTarget.querySelector<HTMLElement>(".plaque"))}><AnimatePresence mode="popLayout" initial={false}><m.span key={premier.outil} className={`plaque ton-${tons[premier.outil]}`} initial={{ opacity: 0, scale: 0.94 }} animate={{ opacity: 1, scale: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: doux }}><m.span className="grand" initial="repos" whileInView="joue"><Scene n={premier.outil} /></m.span></m.span></AnimatePresence><b>{t(parId.get(premier.outil)!.nom)}</b><small>{t(l("L'outil le plus utilisé", "The most used tool"))}, {t(l(`${fmt(premier[per], langue)} ouverture${premier[per] > 1 ? "s" : ""}`, `${fmt(premier[per], langue)} opening${premier[per] > 1 ? "s" : ""}`))}</small></button>
          <ol>{rangs.map((u, i) => <m.li key={u.outil} layout transition={{ duration: 0.6, ease: doux }}><button type="button" onClick={() => ouvrir(parId.get(u.outil)!, null)}><span className="rang">{i + 1}</span><span className="nom">{t(parId.get(u.outil)!.nom)}</span><b><Nombre v={u[per]} /></b><m.i initial={{ scaleX: 0 }} whileInView={{ scaleX: 1 }} viewport={{ once: true }} transition={{ duration: 0.9, delay: i * 0.06, ease: doux }} style={{ width: `${(100 * u[per]) / premier[per]}%`, originX: 0 }} /></button></m.li>)}</ol>
        </div> : <p className="rien">{t(l("Aucun outil ouvert sur cette période. Le premier, ce sera vous ?", "No tool opened in this period. Will you be the first?"))}</p>}
      </section>
      <section className="famille bilans" aria-labelledby="t-bilans">
        <div className="famille-titre"><h2 id="t-bilans">{t(l("Le travail fait", "The work done"))}</h2><p>{d.depuis ? t(l(`Fichiers téléchargés depuis le ${nomJour(d.depuis)}.`, `Files downloaded since ${nomJour(d.depuis)}.`)) : t(l("Chaque fichier téléchargé fera monter ces compteurs.", "Each downloaded file will raise these counters."))}</p></div>
        <ul className="planche-outils">{bilans.map((b, i) => <m.li key={b.ids[0]} initial="repos" whileInView="joue" whileHover="joue" viewport={{ amount: 0.5 }} transition={{ delay: i * 0.1 }}><span className={`plaque ton-${tons[b.ids[0]]}`}><Scene n={b.ids[0]} /></span><strong><Nombre v={d.documents.filter((x) => b.ids.includes(x.outil)).reduce((s, x) => s + x.n, 0)} /></strong><span>{t(b.nom)}</span></m.li>)}</ul>
      </section>
      <section className="courbes">
        <Cadre titre={t(l("Un mois d'activité", "A month of activity"))} mot={t(l("Outils ouverts chaque jour", "Tools opened each day"))} tetes={[t(l("Jour", "Day")), t(l("Ouvertures", "Openings"))]} lignes={[...d.jours].reverse().map((x) => [nomJour(x.j), x.n])}><Barres jours={d.jours} nom={nomJour} /></Cadre>
        <Cadre titre={t(l("La dernière heure", "The last hour"))} mot={t(l("Collègues en ligne, minute par minute", "Colleagues online, minute by minute"))} tetes={[t(l("Heure", "Time")), t(l("En ligne", "Online"))]} lignes={[...d.heure].reverse().map((x) => [new Date(x.t).toLocaleTimeString(G, { hour: "2-digit", minute: "2-digit" }), x.n])}><Ligne60 P={[...d.heure, { t: d.maintenant, n: d.enligne }].slice(-60)} /></Cadre>
      </section>
      <section className="fil-direct" aria-labelledby="t-fil"><div><h2 id="t-fil">{t(l("À l'instant", "Just now"))}</h2><p>{t(l("Les derniers outils ouverts, sans dire par qui.", "The latest tools opened, without saying by whom."))}</p><button type="button" className="bouton" onClick={() => proposer()}><Icone n="plus" />{t(l("Proposer une idée", "Suggest an idea"))}</button></div>
        {d.recents.length ? <ul><AnimatePresence initial={false}>{d.recents.filter((r) => parId.has(r.outil)).slice(0, 6).map((r) => <m.li key={`${r.outil}-${r.t}`} layout initial={{ opacity: 0, y: -26 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }} transition={{ duration: 0.5, ease: doux }}><button type="button" onClick={() => ouvrir(parId.get(r.outil)!, null)}><span className={`plaque ton-${tons[r.outil]}`}><Scene n={r.outil} /></span><b>{t(parId.get(r.outil)!.nom)}</b><small>{t(depuis(d.maintenant - r.t))}</small></button></m.li>)}</AnimatePresence></ul> : <p className="rien">{t(l("Rien pour l'instant. Ouvrez un outil, il apparaîtra ici.", "Nothing yet. Open a tool and it will show up here."))}</p>}
      </section>
    </>
  );
}
