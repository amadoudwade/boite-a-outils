"use client";

import { useCallback, useEffect, useId, useMemo, useRef, useState } from "react";
import { codes, coursDuMoment, devises, fixe, historique, historiqueDeSecours, montant, PARITE, periodes, RELEVE, secours, taux, type Code, type Cours, type Periode, type Point } from "@/data/devises";
import { l } from "@/data/langue";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Champ, nombre } from "./commun";

type Etat = "attente" | "direct" | "jour" | "secours";
type Serie = { pts: Point[]; sur: boolean };
const SUIVIES: Code[] = ["EUR", "USD", "GBP", "CAD", "CNY", "MAD"];
const garde = (k: string) => { try { return JSON.parse(localStorage.getItem(k) ?? "null"); } catch { return null; } };
const garder = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* navigation privée */ } };

/** Chiffres et dates dans la langue du visiteur. */
function useMots() {
  const { t, langue } = useReglages(), fr = langue === "fr";
  return useMemo(() => {
    const loc = fr ? "fr-FR" : "en-GB";
    const nf = (x: number, o: Intl.NumberFormatOptions) => new Intl.NumberFormat(loc, o).format(x).replace(/\u202f/g, "\u00a0");
    const cours = (x: number) => nf(x, x === PARITE ? { minimumFractionDigits: 3 } : x >= 100 ? { minimumFractionDigits: 2, maximumFractionDigits: 2 } : { maximumSignificantDigits: x >= 1 ? 5 : 4 });
    const somme = (x: number, c: Code) => (["XOF", "XAF", "GNF", "JPY"].includes(c) && x >= 1000 ? nf(x, { maximumFractionDigits: 0 }) : x > 0 && x < 1 ? nf(x, { maximumSignificantDigits: 3 }) : nf(x, { minimumFractionDigits: Number.isInteger(+x.toFixed(2)) ? 0 : 2, maximumFractionDigits: 2 }));
    const pct = (x: number) => (Math.abs(x) < .005 ? nf(0, { minimumFractionDigits: 2 }) : `${x > 0 ? "+" : "−"}${nf(Math.abs(x), { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`) + (fr ? "\u00a0%" : "%");
    const jour = (d: string, o: Intl.DateTimeFormatOptions = { day: "numeric", month: "long", year: "numeric" }) => new Intl.DateTimeFormat(loc, { timeZone: "UTC", ...o }).format(new Date(`${d.slice(0, 10)}T00:00:00Z`));
    return { t, fr, loc, nf, cours, somme, pct, jour };
  }, [t, fr]);
}

function graduations(a: number, b: number) {
  const brut = (b - a) / 4 || a * .01 || 1, p = 10 ** Math.floor(Math.log10(brut)), pas = [1, 2, 2.5, 5, 10].map((k) => k * p).find((k) => k >= brut)!;
  const L: number[] = []; for (let x = Math.ceil(a / pas - 1e-9) * pas; x <= b + pas * 1e-6; x += pas) L.push(x);
  return { L, dec: Math.max(0, Math.min(6, -Math.floor(Math.log10(pas)) + (String(pas / p).includes(".") ? 1 : 0))) };
}

function Courbe({ pts, periode, vers }: { pts: { d: string; y: number }[]; periode: Periode; vers: Code }) {
  const { t, fr, nf, cours, jour } = useMots();
  const boite = useRef<HTMLDivElement>(null);
  const [w, setW] = useState(640), [i, setI] = useState<number | null>(null);
  useEffect(() => { const e = boite.current!, o = new ResizeObserver(() => setW(Math.max(240, e.clientWidth))); o.observe(e); return () => o.disconnect(); }, []);
  const H = 236, haut = 14, bas = 30, ys = pts.map((p) => p.y), mi = Math.min(...ys), ma = Math.max(...ys), marge = (ma - mi) * .12 || ma * .01;
  const { L, dec } = graduations(mi - marge, ma + marge), et = L.map((y) => nf(y, { minimumFractionDigits: dec, maximumFractionDigits: dec }));
  const g = 14 + Math.max(...et.map((s) => s.length)) * 7.6, d = 12, t0 = Date.parse(pts[0].d), t1 = Date.parse(pts[pts.length - 1].d);
  const X = (s: string) => g + ((Date.parse(s) - t0) / (t1 - t0 || 1)) * (w - g - d), Y = (y: number) => haut + (1 - (y - mi + marge) / (ma - mi + 2 * marge)) * (H - haut - bas);
  const nb = Math.min(pts.length, w < 420 ? 3 : 5), reperes = Array.from({ length: nb }, (_, k) => pts[Math.round((k * (pts.length - 1)) / (nb - 1 || 1))]);
  const court: Intl.DateTimeFormatOptions = periode === "5a" ? { month: "short", year: "numeric" } : periode === "1a" ? { month: "short", year: "2-digit" } : { day: "numeric", month: "short" };
  const long: Intl.DateTimeFormatOptions | undefined = periode === "5a" ? { month: "long", year: "numeric" } : undefined;
  const fin = pts[pts.length - 1], vu = i === null ? null : pts[Math.min(i, pts.length - 1)];
  const proche = (e: React.PointerEvent) => { const x = e.clientX - boite.current!.getBoundingClientRect().left; let m = 0; pts.forEach((p, k) => { if (Math.abs(X(p.d) - x) < Math.abs(X(pts[m].d) - x)) m = k; }); setI(m); };
  return (
    <div ref={boite} className="courbe" tabIndex={0} role="group" aria-label={t(l("Courbe du cours. Flèches gauche et droite pour lire les valeurs.", "Rate chart. Use the left and right arrows to read values."))}
      onPointerMove={proche} onPointerDown={proche} onPointerLeave={() => setI(null)} onBlur={() => setI(null)} onKeyDown={(e) => { const s = e.key === "ArrowLeft" ? -1 : e.key === "ArrowRight" ? 1 : 0; if (s) { e.preventDefault(); setI((k) => Math.max(0, Math.min(pts.length - 1, (k ?? pts.length - (s > 0 ? 2 : 0)) + s))); } }}>
      <svg width={w} height={H} aria-hidden>
        {L.map((y, k) => <g key={y}><line x1={g} x2={w - d} y1={Y(y)} y2={Y(y)} className="grille" /><text x={g - 10} y={Y(y) + 4} textAnchor="end">{et[k]}</text></g>)}
        {reperes.map((p, k) => <text key={p.d} x={X(p.d)} y={H - 8} textAnchor={k === 0 ? "start" : k === nb - 1 ? "end" : "middle"}>{jour(p.d, court)}</text>)}
        <path d={pts.map((p, k) => `${k ? "L" : "M"}${X(p.d).toFixed(1)} ${Y(p.y).toFixed(1)}`).join("")} className="trait" />
        {vu && <line x1={X(vu.d)} x2={X(vu.d)} y1={haut} y2={H - bas} className="repere" />}
        <circle cx={X((vu ?? fin).d)} cy={Y((vu ?? fin).y)} r="5" className="point" />
      </svg>
      {vu && <div className="bulle-cours" role="status" style={{ left: Math.max(72, Math.min(w - 72, X(vu.d))), top: Y(vu.y) > 96 ? Y(vu.y) - 14 : Y(vu.y) + 72 }}><b>{montant(cours(vu.y), vers, fr)}</b><span>{jour(vu.d, long)}</span></div>}
    </div>
  );
}

function Etincelle({ ys }: { ys: number[] }) {
  const a = Math.min(...ys), b = Math.max(...ys), k = b - a || 1;
  return <svg viewBox="0 0 96 28" className="etincelle" aria-hidden><path d={ys.map((y, i) => `${i ? "L" : "M"}${(2 + (i / (ys.length - 1)) * 92).toFixed(1)} ${(b === a ? 14 : 25 - ((y - a) / k) * 22).toFixed(1)}`).join("")} /></svg>;
}

export function Devises() {
  const m = useMots(), { t, fr } = m, idTable = useId();
  const [brut, setBrut] = useState("100"), [de, setDe] = useState<Code>("USD"), [vers, setVers] = useState<Code>("XOF"), [periode, setPeriode] = useState<Periode>("1m");
  const [cours, setCours] = useState<Cours>(secours), [quand, setQuand] = useState(RELEVE), [etat, setEtat] = useState<Etat>("attente"), [occupe, setOccupe] = useState(false);
  const [series, setSeries] = useState<Partial<Record<Periode, Serie>>>({}), [suivies, setSuivies] = useState<Code[]>(SUIVIES);

  const rafraichir = useCallback(async () => {
    setOccupe(true);
    try { const r = await coursDuMoment(); setCours(r.v); setQuand(r.d); setEtat(r.direct ? "direct" : "jour"); garder("ct-cours", { v: r.v, d: r.d }); }
    catch { const g = garde("ct-cours"); if (g?.d > RELEVE && g?.v?.USD) { setCours(g.v); setQuand(g.d); } setEtat("secours"); }
    setOccupe(false);
  }, []);
  useEffect(() => {
    const g = garde("ct-devises"); if (Array.isArray(g)) setSuivies(g.filter((c): c is Code => codes.includes(c) && c !== "XOF"));
    void rafraichir();
    const h = setInterval(() => { if (document.visibilityState === "visible") void rafraichir(); }, 60000);
    return () => clearInterval(h);
  }, [rafraichir]);
  const charger = useCallback(async (p: Periode) => { let s: Serie; try { s = { pts: await historique(p), sur: true }; } catch { s = { pts: historiqueDeSecours(p), sur: false }; } setSeries((x) => ({ ...x, [p]: s })); }, []);
  useEffect(() => { if (!series[periode]) void charger(periode); }, [periode, series, charger]);

  const suivre = (L: Code[]) => { setSuivies(L); garder("ct-devises", L); };
  const x = taux(cours, de, vers), n = nombre(brut, fr), serie = series[periode], mois = series["1m"];
  const pts = useMemo(() => (serie?.pts ?? []).flatMap((p) => { const y = taux(p.v, de, vers); return y ? [{ d: p.d, y }] : []; }), [serie, de, vers]);
  const ys = pts.map((p) => p.y), variation = ys.length > 1 ? (ys[ys.length - 1] / ys[0] - 1) * 100 : 0;
  const heure = etat === "direct" ? new Intl.DateTimeFormat(m.loc, { hour: "2-digit", minute: "2-digit", second: "2-digit" }).format(new Date(quand)) : m.jour(quand);
  const message = etat === "attente" ? t(l("Lecture des cours…", "Loading rates…")) : etat === "direct" ? `${t(l("En direct, à", "Live, at"))} ${heure}` : etat === "jour" ? `${t(l("Cours de référence du", "Reference rate of"))} ${heure}` : `${t(l("Hors connexion : dernier cours connu, du", "Offline: last known rate, from"))} ${heure}`;
  const choix = (v: Code, f: (c: Code) => void) => <select value={v} onChange={(e) => f(e.target.value as Code)}>{codes.map((c) => <option key={c} value={c}>{c}, {t(devises[c])}</option>)}</select>;
  const inverser = () => { setDe(vers); setVers(de); };
  return (
    <div className="change">
      <div className="change-saisie">
        <Champ nom={t(l("Montant", "Amount"))}><input inputMode="decimal" value={brut} maxLength={18} onChange={(e) => setBrut(e.target.value)} onFocus={(e) => e.target.select()} /></Champ>
        <Champ nom={t(l("De", "From"))}>{choix(de, (c) => (c === vers ? inverser() : setDe(c)))}</Champ>
        <button type="button" className="rond" onClick={inverser} aria-label={t(l("Inverser les deux devises", "Swap the two currencies"))}><Icone n="echange" /></button>
        <Champ nom={t(l("Vers", "To"))}>{choix(vers, (c) => (c === de ? inverser() : setVers(c)))}</Champ>
      </div>
      <div className="change-total">
        <p role="status"><span>{montant(m.somme(n, de), de, fr)} =</span><b>{x ? montant(m.somme(n * x, vers), vers, fr) : "…"}</b></p>
        <div><p>{x && <>{montant("1", de, fr)} = <b>{montant(m.cours(x), vers, fr)}</b><br />{montant("1", vers, fr)} = <b>{montant(m.cours(1 / x), de, fr)}</b></>}</p><p className={`fraicheur ${etat}`}><i />{message}<button type="button" className="rond" disabled={occupe} onClick={() => { void rafraichir(); if (serie && !serie.sur) void charger(periode); }} aria-label={t(l("Actualiser les cours", "Refresh rates"))}><Icone n="actualiser" /></button></p></div>
      </div>

      <section className="suivi" aria-labelledby={`${idTable}-c`}>
        <div className="suivi-tete"><h3 id={`${idTable}-c`}>{t(l("Le cours de", "The rate of"))} {montant("1", de, fr)} {t(l("en", "in"))} {vers === "XOF" ? t(l("francs CFA", "CFA francs")) : vers}</h3>{!fixe(de, vers) && <div className="segments" role="group" aria-label={t(l("Période", "Period"))}>{(Object.keys(periodes) as Periode[]).map((p) => <button key={p} type="button" aria-pressed={p === periode} onClick={() => setPeriode(p)}>{t(periodes[p].nom)}</button>)}</div>}</div>
        {fixe(de, vers) ? <p className="info">{t(l("Ce cours est fixe : le franc CFA est arrimé à l'euro, à 655,957 F CFA pour 1 €. Il n'y a donc pas de courbe à suivre.", "This rate is fixed: the CFA franc is pegged to the euro at CFA 655.957 for €1. There is no curve to follow."))}</p>
          : !serie ? <div className="courbe vide" role="status">{t(l("Lecture de l'historique…", "Loading history…"))}</div>
          : pts.length < 2 ? <p className="info">{t(l("L'historique de cette devise a besoin d'une connexion. Réessayez dans un instant.", "This currency's history needs a connection. Try again in a moment."))}</p>
          : <><Courbe pts={pts} periode={periode} vers={vers} />
            <dl className="mesures">{([[m.pct(variation), l("variation", "change")], [m.cours(Math.max(...ys)), l("plus haut", "highest")], [m.cours(Math.min(...ys)), l("plus bas", "lowest")]] as const).map(([v, nom]) => <div key={nom.fr}><dd>{v}</dd><dt>{t(nom)}</dt></div>)}</dl>
            <details><summary>{t(l("Voir les chiffres", "See the figures"))}</summary><div className="releve"><table><thead><tr><th>{t(l("Date", "Date"))}</th><th>{montant("1", de, fr)}</th></tr></thead><tbody>{[...pts].reverse().map((p) => <tr key={p.d}><td>{m.jour(p.d, periode === "5a" ? { month: "long", year: "numeric" } : undefined)}</td><td>{montant(m.cours(p.y), vers, fr)}</td></tr>)}</tbody></table></div></details></>}
      </section>

      <section className="suivi" aria-labelledby={`${idTable}-s`}>
        <div className="suivi-tete"><h3 id={`${idTable}-s`}>{t(l("Mes devises suivies, en francs CFA", "Currencies I follow, in CFA francs"))}</h3><label className="ajout"><span className="masque">{t(l("Suivre une autre devise", "Follow another currency"))}</span><select value="" onChange={(e) => { if (e.target.value) suivre([...suivies, e.target.value as Code]); }}><option value="">{t(l("Suivre une autre devise", "Follow another currency"))}</option>{codes.filter((c) => c !== "XOF" && !suivies.includes(c)).map((c) => <option key={c} value={c}>{c}, {t(devises[c])}</option>)}</select></label></div>
        {suivies.length ? <ul className="tableau-cours">{suivies.map((c) => { const y = taux(cours, c, "XOF"), S = (mois?.pts ?? []).flatMap((p) => { const z = taux(p.v, c, "XOF"); return z ? [z] : []; }); return (
          <li key={c}><button type="button" className="ligne-cours" aria-pressed={de === c && vers === "XOF"} onClick={() => { setDe(c); setVers("XOF"); }}><span className="code">{c}</span><span className="nom-devise">{t(devises[c])}</span>{S.length > 1 ? <Etincelle ys={S} /> : <span className="etincelle" />}<b>{y ? m.cours(y) : "…"}</b><span className="ecart">{fixe(c, "XOF") ? t(l("fixe", "fixed")) : S.length > 1 ? m.pct((S[S.length - 1] / S[0] - 1) * 100) : ""}</span></button><button type="button" className="rond" onClick={() => suivre(suivies.filter((k) => k !== c))} aria-label={`${t(l("Ne plus suivre", "Stop following"))} ${t(devises[c])}`}><Icone n="croix" taille={16} /></button></li>); })}</ul>
          : <p className="info">{t(l("Choisissez une devise dans la liste pour la suivre ici.", "Pick a currency from the list to follow it here."))}</p>}
      </section>
      <p className="info petit">{t(l("Variation sur un mois. Cours du moment : Coinbase, relu chaque minute. Historique : Frankfurter, à partir des cours publiés par les banques centrales. Ce sont des cours indicatifs : votre banque ou votre bureau de change ajoute ses frais. Le montant saisi reste sur votre appareil.", "Change over one month. Current rates: Coinbase, read again every minute. History: Frankfurter, from rates published by central banks. These are indicative rates: your bank or exchange office adds its own fees. The amount you type stays on your device."))}</p>
    </div>
  );
}
