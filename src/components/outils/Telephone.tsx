"use client";

import { useEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { Langue } from "@/data/langue";
import { adresseOutil } from "@/data/pages";
import { l, type L } from "@/data/langue";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Erreur, Resultat } from "./commun";

/** ok : réussi ; souci : problème vu ; absent : l'appareil ou le navigateur ne le permet pas. */
type Etat = "ok" | "souci" | "absent";
type Note = { e: Etat; mot?: L };
type Fin = (n: Note) => void;
type Epreuve = { id: string; nom: L; aide: L; vue: (p: { fin: Fin }) => React.ReactNode };
const refus = l("Accès refusé. Autorisez-le dans le navigateur, puis recommencez.", "Access denied. Allow it in the browser, then try again.");
const adresseTest = (langue: Langue) => adresseOutil("telephone", langue);

function Question({ q, fin, oui = l("Oui", "Yes"), non = l("Non", "No"), bon = true, mot }: { q: L; fin: Fin; oui?: L; non?: L; bon?: boolean; mot?: L }) {
  const { t } = useReglages();
  return <div className="question-test"><b>{t(q)}</b><div className="actions"><button type="button" className="bouton" onClick={() => fin({ e: bon ? "ok" : "souci", mot })}>{t(oui)}</button><button type="button" className="bouton" onClick={() => fin({ e: bon ? "souci" : "ok", mot })}>{t(non)}</button></div></div>;
}
/** Plein écran pour les épreuves d'affichage et de toucher, au-dessus de la fenêtre des outils. */
function Plein({ children, fermer, nom }: { children: React.ReactNode; fermer: () => void; nom: string }) {
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => { const d = ref.current; d?.showModal(); d?.requestFullscreen?.().catch(() => {}); return () => { if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); }; }, []);
  return createPortal(<dialog ref={ref} className="plein-test" aria-label={nom} onCancel={(e) => { e.preventDefault(); fermer(); }}>{children}</dialog>, document.body);
}

const teintes: [string, L][] = [["#ff0000", l("rouge", "red")], ["#00ff00", l("vert", "green")], ["#0000ff", l("bleu", "blue")], ["#ffffff", l("blanc", "white")], ["#000000", l("noir", "black")]];
function Ecran({ fin }: { fin: Fin }) {
  const { t } = useReglages();
  const [k, setK] = useState(-1);
  if (k >= 0 && k < teintes.length) return <Plein nom={t(l("Test de l'écran", "Screen test"))} fermer={() => setK(-1)}><button type="button" className="teinte" autoFocus style={{ background: teintes[k][0], color: k === 4 ? "#fff" : k === 3 || k === 1 ? "#000" : "#fff" }} onClick={() => setK(k + 1)}><span>{t(l(`${k + 1} sur 5. Cherchez un point ou une tache, puis touchez l'écran.`, `${k + 1} of 5. Look for a dot or stain, then tap the screen.`))}</span></button></Plein>;
  return k < 0 ? <button type="button" className="bouton plein" onClick={() => setK(0)}>{t(l("Afficher les couleurs", "Show the colours"))}</button> : <Question q={l("Avez-vous vu un point fixe, une ligne ou une tache ?", "Did you see a fixed dot, a line or a stain?")} bon={false} fin={fin} />;
}

function Tactile({ fin }: { fin: Fin }) {
  const { t } = useReglages();
  const [ouvert, setOuvert] = useState(false), [pct, setPct] = useState(0), [fini, setFini] = useState<number | null>(null), toile = useRef<HTMLCanvasElement>(null), doigts = useRef(0);
  useEffect(() => {
    if (!ouvert) return;
    const c = toile.current!, g = c.getContext("2d")!; let NX = 0, NY = 0, vus: Uint8Array = new Uint8Array(0), n = 0; const actifs = new Set<number>();
    const mesure = () => { const L = innerWidth, H = innerHeight, d = devicePixelRatio; c.width = L * d; c.height = H * d; g.setTransform(d, 0, 0, d, 0, 0); NX = Math.max(5, Math.round(L / 44)); NY = Math.max(5, Math.round(H / 44)); vus = new Uint8Array(NX * NY); n = 0; g.fillStyle = "#e6ecf5"; g.fillRect(0, 0, L, H); g.strokeStyle = "#b9c6d8"; g.beginPath(); for (let i = 1; i < NX; i++) { g.moveTo((i * L) / NX, 0); g.lineTo((i * L) / NX, H); } for (let i = 1; i < NY; i++) { g.moveTo(0, (i * H) / NY); g.lineTo(L, (i * H) / NY); } g.stroke(); setPct(0); };
    const point = (x: number, y: number) => { const L = innerWidth, H = innerHeight, i = Math.min(NX - 1, Math.max(0, Math.floor((x / L) * NX))), j = Math.min(NY - 1, Math.max(0, Math.floor((y / H) * NY))), k = j * NX + i; if (vus[k]) return; vus[k] = 1; n++; g.fillStyle = "#2563eb"; g.fillRect((i * L) / NX + 1, (j * H) / NY + 1, L / NX - 2, H / NY - 2); const p = Math.round((100 * n) / vus.length); setPct(p); if (n === vus.length) { setFini(100); setOuvert(false); } };
    const touche = (e: PointerEvent) => { if ((e.target as HTMLElement).closest("button")) return; if (e.type === "pointerdown") { actifs.add(e.pointerId); doigts.current = Math.max(doigts.current, actifs.size); } if (e.pointerType === "mouse" && !e.buttons) return; for (const x of e.getCoalescedEvents?.().length ? e.getCoalescedEvents() : [e]) point(x.clientX, x.clientY); }, leve = (e: PointerEvent) => actifs.delete(e.pointerId);
    mesure(); addEventListener("resize", mesure); const d = c.parentElement!; d.addEventListener("pointerdown", touche); d.addEventListener("pointermove", touche); d.addEventListener("pointerup", leve); d.addEventListener("pointercancel", leve);
    return () => { removeEventListener("resize", mesure); d.removeEventListener("pointerdown", touche); d.removeEventListener("pointermove", touche); d.removeEventListener("pointerup", leve); d.removeEventListener("pointercancel", leve); };
  }, [ouvert]);
  const mot = l(`${fini ?? 0} % de l'écran répond${doigts.current > 1 ? `, ${doigts.current} doigts reconnus` : ""}`, `${fini ?? 0}% of the screen responds${doigts.current > 1 ? `, ${doigts.current} fingers detected` : ""}`);
  if (ouvert) return <Plein nom={t(l("Test du tactile", "Touch test"))} fermer={() => { setFini(pct); setOuvert(false); }}><canvas ref={toile} className="grille-tactile" /><p className="tactile-info">{t(l("Passez le doigt partout, bords compris", "Slide your finger everywhere, edges included"))} : {pct} %</p><button type="button" className="bouton tactile-fin" onClick={() => { setFini(pct); setOuvert(false); }}>{t(l("Terminer", "Finish"))}</button></Plein>;
  return fini === null ? <button type="button" className="bouton plein" onClick={() => setOuvert(true)}>{t(l("Colorier l'écran", "Colour the screen"))}</button>
    : fini >= 97 ? <div className="question-test"><b>{t(l("Tout l'écran répond.", "The whole screen responds."))}</b><div className="actions"><button type="button" className="bouton plein" onClick={() => fin({ e: "ok", mot })}>{t(l("Continuer", "Continue"))}</button></div></div>
      : <Question q={l(`${fini} % de l'écran colorié. Des carrés sont-ils restés gris malgré vos passages ?`, `${fini}% of the screen coloured. Did some squares stay grey although you went over them?`)} bon={false} mot={mot} fin={fin} />;
}

function Haut({ fin }: { fin: Fin }) {
  const { t } = useReglages();
  const [joue, setJoue] = useState(false), [fait, setFait] = useState(false), ctx = useRef<AudioContext | null>(null);
  useEffect(() => () => { ctx.current?.close().catch(() => {}); }, []);
  const jouer = async () => { const a = (ctx.current ??= new AudioContext()); await a.resume(); setJoue(true); [262, 330, 392, 523, 784].forEach((f, i) => { const o = a.createOscillator(), g = a.createGain(), p = a.createStereoPanner(), d = a.currentTime + i * 0.42; o.type = "triangle"; o.frequency.value = f; p.pan.value = i / 2 - 1; g.gain.setValueAtTime(0, d); g.gain.linearRampToValueAtTime(0.5, d + 0.03); g.gain.exponentialRampToValueAtTime(0.001, d + 0.4); o.connect(g).connect(p).connect(a.destination); o.start(d); o.stop(d + 0.42); }); setTimeout(() => { setJoue(false); setFait(true); }, 2200); };
  return <><button type="button" className={`bouton ${fait ? "" : "plein"}`} disabled={joue} onClick={jouer}><Icone n="son" />{joue ? t(l("Écoutez…", "Listen…")) : fait ? t(l("Réécouter", "Play again")) : t(l("Jouer cinq notes", "Play five notes"))}</button>{fait && <Question q={l("Le son est-il clair, sans grésillement ?", "Is the sound clear, without crackling?")} fin={fin} />}</>;
}

function Micro({ fin }: { fin: Fin }) {
  const { t } = useReglages();
  const [etat, setEtat] = useState<"" | "ecoute" | "pret">(""), [niveau, setNiveau] = useState(0), [url, setUrl] = useState(""), [pic, setPic] = useState(0), [e, setE] = useState<L | null>(null), arret = useRef(() => {});
  useEffect(() => () => arret.current(), []);
  useEffect(() => () => { if (url) URL.revokeObjectURL(url); }, [url]);
  const lancer = async () => {
    setE(null); let flux: MediaStream; try { flux = await navigator.mediaDevices.getUserMedia({ audio: true }); } catch (x) { setE(String((x as Error)?.name).includes("NotFound") ? l("Aucun micro trouvé.", "No microphone found.") : refus); return; }
    setEtat("ecoute"); const a = new AudioContext(), s = a.createMediaStreamSource(flux), v = a.createAnalyser(), d = new Uint8Array(v.fftSize); s.connect(v); let max = 0, im = 0; const morceaux: Blob[] = [], r = typeof MediaRecorder === "undefined" ? null : new MediaRecorder(flux);
    const pas = () => { v.getByteTimeDomainData(d); let m = 0; for (const x of d) m = Math.max(m, Math.abs(x - 128) / 128); max = Math.max(max, m); setNiveau(m); im = requestAnimationFrame(pas); }; pas();
    const fini = () => { cancelAnimationFrame(im); flux.getTracks().forEach((x) => x.stop()); a.close().catch(() => {}); arret.current = () => {}; }; arret.current = fini;
    if (r) { r.ondataavailable = (x) => morceaux.push(x.data); r.onstop = () => { if (morceaux.length) setUrl(URL.createObjectURL(new Blob(morceaux, { type: r.mimeType }))); }; r.start(); }
    setTimeout(() => { if (arret.current !== fini) return; r?.stop(); setPic(max); setNiveau(0); setEtat("pret"); setTimeout(fini, 100); }, 4000);
  };
  return <><button type="button" className={`bouton ${etat ? "" : "plein"}`} disabled={etat === "ecoute"} onClick={lancer}>{etat === "ecoute" ? t(l("Parlez…", "Speak…")) : etat ? t(l("Recommencer", "Try again")) : t(l("Parler quatre secondes", "Speak for four seconds"))}</button>
    {etat === "ecoute" && <div className="force"><i style={{ width: `${Math.min(100, niveau * 160)}%`, transition: "none" }} /></div>}
    {etat === "pret" && <>{pic < 0.03 && <p className="info">{t(l("Presque aucun son capté.", "Hardly any sound picked up."))}</p>}{url && <audio controls src={url} aria-label={t(l("Votre enregistrement", "Your recording"))} />}<Question q={l("Entendez-vous bien votre voix ?", "Can you hear your voice clearly?")} fin={fin} /></>}<Erreur>{e && t(e)}</Erreur>{e && <button type="button" className="bouton petit" onClick={() => fin({ e: "absent" })}>{t(l("Passer ce contrôle", "Skip this check"))}</button>}</>;
}

function Camera({ fin, face }: { fin: Fin; face: "user" | "environment" }) {
  const { t } = useReglages();
  const v = useRef<HTMLVideoElement>(null), flux = useRef<MediaStream | null>(null), [vu, setVu] = useState(""), [e, setE] = useState<L | null>(null);
  const couper = () => { flux.current?.getTracks().forEach((x) => x.stop()); flux.current = null; };
  useEffect(() => couper, []);
  const lancer = async () => { setE(null); try { couper(); const f = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: face }, width: { ideal: 1920 }, height: { ideal: 1080 } } }); flux.current = f; if (!v.current) { couper(); return; } v.current.srcObject = f; await v.current.play(); const s = f.getVideoTracks()[0].getSettings(); setVu(`${s.width ?? v.current.videoWidth} × ${s.height ?? v.current.videoHeight}`); } catch (x) { setE(String((x as Error)?.name).includes("NotFound") ? l("Aucune caméra trouvée.", "No camera found.") : refus); } };
  return <>{!vu && <button type="button" className="bouton plein" onClick={lancer}>{t(l("Ouvrir la caméra", "Open the camera"))}</button>}<video ref={v} className="camera-test" playsInline muted hidden={!vu} style={face === "user" ? { transform: "scaleX(-1)" } : undefined} />{vu && <Question q={l("L'image est-elle nette, sans tache ni voile ?", "Is the image sharp, with no spot or haze?")} mot={l(`Vidéo ${vu}`, `Video ${vu}`)} fin={(n) => { couper(); fin(n); }} />}<Erreur>{e && t(e)}</Erreur>{e && <button type="button" className="bouton petit" onClick={() => fin({ e: "absent" })}>{t(l("Passer ce contrôle", "Skip this check"))}</button>}</>;
}

function Vibreur({ fin }: { fin: Fin }) {
  const { t } = useReglages();
  const [fait, setFait] = useState(false), sait = typeof navigator !== "undefined" && "vibrate" in navigator;
  if (!sait) return <><p className="info">{t(l("Ce navigateur ne commande pas le vibreur, c'est le cas de tous les iPhone. Testez-le avec le bouton Silence.", "This browser cannot control vibration, which is true of every iPhone. Test it with the silent switch."))}</p><button type="button" className="bouton" onClick={() => fin({ e: "absent" })}>{t(l("Continuer", "Continue"))}</button></>;
  return <><button type="button" className={`bouton ${fait ? "" : "plein"}`} onClick={() => { navigator.vibrate([250, 120, 250, 120, 500]); setFait(true); }}>{t(l("Faire vibrer", "Vibrate"))}</button>{fait && <Question q={l("L'appareil a-t-il vibré ?", "Did the device vibrate?")} fin={fin} />}</>;
}

function Mouvement({ fin }: { fin: Fin }) {
  const { t } = useReglages();
  const [etat, setEtat] = useState<"" | "attend" | "muet">(""), [xy, setXy] = useState([0, 0]), ok = useRef(false), arret = useRef(() => {}), dire = useRef(fin); dire.current = fin;
  useEffect(() => () => arret.current(), []);
  const lancer = async () => {
    const D = window.DeviceOrientationEvent as unknown as { requestPermission?: () => Promise<string> } | undefined; try { if (D?.requestPermission && (await D.requestPermission()) !== "granted") { setEtat("muet"); return; } } catch { setEtat("muet"); return; }
    setEtat("attend"); let min = 999, max = -999, recu = false; const lit = (e: DeviceOrientationEvent) => { if (e.beta === null || e.gamma === null) return; recu = true; setXy([Math.max(-45, Math.min(45, e.gamma)), Math.max(-45, Math.min(45, e.beta - 30))]); min = Math.min(min, e.gamma); max = Math.max(max, e.gamma); if (max - min > 50 && !ok.current) { ok.current = true; arret.current(); dire.current({ e: "ok" }); } };
    addEventListener("deviceorientation", lit); const m = setTimeout(() => { if (!recu) { arret.current(); setEtat("muet"); } }, 3000); arret.current = () => { removeEventListener("deviceorientation", lit); clearTimeout(m); };
  };
  return <>{!etat && <button type="button" className="bouton plein" onClick={lancer}>{t(l("Commencer", "Start"))}</button>}{etat === "attend" && <><div className="niveau-bulle" aria-hidden="true"><i style={{ transform: `translate(${xy[0] * 1.1}px, ${xy[1] * 1.1}px)` }} /></div><p className="info">{t(l("Penchez le téléphone à gauche, puis à droite.", "Tilt the phone left, then right."))}</p><button type="button" className="bouton petit" onClick={() => { arret.current(); fin({ e: "souci" }); }}>{t(l("La bille ne suit pas", "The ball does not follow"))}</button></>}{etat === "muet" && <><p className="info">{t(l("Aucun capteur ne répond : appareil sans capteur, ou accès refusé.", "No sensor responds: device without sensors, or access denied."))}</p><button type="button" className="bouton" onClick={() => fin({ e: "absent" })}>{t(l("Continuer", "Continue"))}</button></>}</>;
}

type Pile = EventTarget & { level: number; charging: boolean };
function Charge({ fin }: { fin: Fin }) {
  const { t } = useReglages();
  const [b, setB] = useState<{ n: number; c: boolean } | null | undefined>(undefined);
  useEffect(() => { let p: Pile | null = null; const lit = () => p && setB({ n: Math.round(p.level * 100), c: p.charging }), g = (navigator as Navigator & { getBattery?: () => Promise<Pile> }).getBattery; if (!g) { setB(null); return; } g.call(navigator).then((x) => { p = x; lit(); x.addEventListener("chargingchange", lit); x.addEventListener("levelchange", lit); }).catch(() => setB(null)); return () => { p?.removeEventListener("chargingchange", lit); p?.removeEventListener("levelchange", lit); }; }, []);
  if (b === undefined) return null;
  if (b === null) return <><p className="info">{t(l("Ce navigateur ne donne pas l'état de la charge. Branchez le chargeur et regardez l'icône de la batterie.", "This browser does not report charging. Plug in the charger and watch the battery icon."))}</p><Question q={l("La charge démarre-t-elle ?", "Does charging start?")} fin={fin} /></>;
  const mot = l(`Batterie à ${b.n} %`, `Battery at ${b.n}%`);
  return <><p className="info"><b>{b.n} %</b>, {b.c ? t(l("en charge", "charging")) : t(l("non branché. Branchez le chargeur.", "not plugged in. Plug in the charger."))}</p>{b.c ? <button type="button" className="bouton plein" onClick={() => fin({ e: "ok", mot })}>{t(l("La prise marche, continuer", "The port works, continue"))}</button> : <div className="actions"><button type="button" className="bouton petit" onClick={() => fin({ e: "souci", mot })}>{t(l("Branché, mais rien ne se passe", "Plugged in, but nothing happens"))}</button><button type="button" className="bouton petit" onClick={() => fin({ e: "absent", mot })}>{t(l("Pas de chargeur ici", "No charger here"))}</button></div>}</>;
}

function Position({ fin }: { fin: Fin }) {
  const { t } = useReglages();
  const [enc, setEnc] = useState(false), [m, setM] = useState(0), [e, setE] = useState<L | null>(null);
  const lancer = () => { setEnc(true); setE(null); if (!navigator.geolocation) { setEnc(false); setE(l("Cet appareil ne donne pas sa position.", "This device does not report its position.")); return; } navigator.geolocation.getCurrentPosition((p) => { setEnc(false); setM(Math.max(1, Math.round(p.coords.accuracy))); }, (x) => { setEnc(false); setE(x.code === 1 ? refus : l("Position introuvable. Essayez près d'une fenêtre.", "Position not found. Try near a window.")); }, { enableHighAccuracy: true, timeout: 20000, maximumAge: 0 }); };
  const mot = l(`Précision de ${m} m`, `Accuracy of ${m} m`);
  return <>{!m && <button type="button" className="bouton plein" disabled={enc} onClick={lancer}>{enc ? t(l("Recherche…", "Searching…")) : t(l("Chercher la position", "Find the position"))}</button>}{m > 0 && <><p className="info"><b>{t(mot)}</b>. {m <= 50 ? t(l("Le GPS répond bien.", "GPS works well.")) : t(l("Peu précis : normal à l'intérieur, à refaire dehors.", "Not very accurate: normal indoors, try again outside."))}</p><button type="button" className="bouton plein" onClick={() => fin({ e: "ok", mot })}>{t(l("Continuer", "Continue"))}</button></>}<Erreur>{e && t(e)}</Erreur>{e && <button type="button" className="bouton petit" onClick={() => fin({ e: "absent" })}>{t(l("Passer ce contrôle", "Skip this check"))}</button>}</>;
}

const epreuves: Epreuve[] = [
  { id: "ecran", nom: l("Écran", "Screen"), aide: l("Cinq couleurs en plein écran, pour voir les points morts et les taches.", "Five full-screen colours, to spot dead pixels and stains."), vue: Ecran },
  { id: "tactile", nom: l("Tactile", "Touch"), aide: l("Passez le doigt sur tout l'écran : les carrés touchés deviennent bleus.", "Slide your finger over the whole screen: touched squares turn blue."), vue: Tactile },
  { id: "son", nom: l("Haut-parleur", "Speaker"), aide: l("Montez le volume. Cinq notes passent de gauche à droite.", "Turn up the volume. Five notes move from left to right."), vue: Haut },
  { id: "micro", nom: l("Micro", "Microphone"), aide: l("Parlez, puis écoutez-vous. L'enregistrement reste sur l'appareil.", "Speak, then listen to yourself. The recording stays on the device."), vue: Micro },
  { id: "arriere", nom: l("Caméra arrière", "Rear camera"), aide: l("Visez un texte, de près puis de loin.", "Point at some text, close up then from afar."), vue: ({ fin }) => <Camera fin={fin} face="environment" /> },
  { id: "avant", nom: l("Caméra avant", "Front camera"), aide: l("Regardez-vous, face à la lumière.", "Look at yourself, facing the light."), vue: ({ fin }) => <Camera fin={fin} face="user" /> },
  { id: "vibreur", nom: l("Vibreur", "Vibration"), aide: l("Tenez l'appareil dans la main.", "Hold the device in your hand."), vue: Vibreur },
  { id: "capteurs", nom: l("Capteurs de mouvement", "Motion sensors"), aide: l("Ils servent à tourner l'écran et à compter les pas.", "They rotate the screen and count steps."), vue: Mouvement },
  { id: "charge", nom: l("Prise de charge", "Charging port"), aide: l("Ayez un chargeur à portée de main.", "Have a charger within reach."), vue: Charge },
  { id: "gps", nom: l("GPS", "GPS"), aide: l("On regarde la précision, pas l'endroit où vous êtes.", "We look at the accuracy, not where you are."), vue: Position },
];
const mots: Record<Etat, L> = { ok: l("Marche", "Works"), souci: l("Problème", "Problem"), absent: l("Non testé", "Not tested") };

export function Telephone() {
  const { t, langue } = useReglages();
  const [n, setN] = useState<Record<string, Note>>({}), [k, setK] = useState(-1), [tour, setTour] = useState(0), [app, setApp] = useState(""), [mobile, setMobile] = useState(true), [qr, setQr] = useState(""), [pdf, setPdf] = useState<Blob | null>(null);
  useEffect(() => {
    const m = matchMedia("(pointer: coarse)").matches; setMobile(m); const a = navigator as Navigator & { userAgentData?: { getHighEntropyValues: (x: string[]) => Promise<{ model?: string; platform?: string; platformVersion?: string }> } }, s = navigator.userAgent, simple = /iPhone/.test(s) ? "iPhone" : /iPad/.test(s) ? "iPad" : /Android ([\d.]+)/.exec(s)?.[0] ?? /Windows|Mac OS X|Linux|CrOS/.exec(s)?.[0].replace("Mac OS X", "Mac") ?? "";
    setApp(simple); a.userAgentData?.getHighEntropyValues(["model", "platform", "platformVersion"]).then((x) => { const v = [x.model, x.platform && `${x.platform} ${x.platform === "Android" ? x.platformVersion?.split(".")[0] ?? "" : ""}`.trim()].filter(Boolean).join(", "); if (v) setApp(v); }).catch(() => {});
    if (!m) import("qrcode").then((q) => q.default.toString(adresseTest(langue), { type: "svg", margin: 1, color: { dark: "#0f172a", light: "#ffffff" } })).then(setQr).catch(() => {});
  }, []);
  const faits = epreuves.filter((x) => n[x.id]), bons = faits.filter((x) => n[x.id].e === "ok").length, soucis = faits.filter((x) => n[x.id].e === "souci"), testes = bons + soucis.length, x = epreuves[k], Vue = x?.vue;
  const fin = (r: Note) => { const y = { ...n, [x.id]: r }; setN(y); setPdf(null); setK(epreuves.findIndex((z) => !y[z.id])); setTour(tour + 1); };
  const ouvre = (i: number) => { setK(i); setTour(tour + 1); };
  const faire = async () => {
    const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib"), d = await PDFDocument.create(), p = d.addPage([595.28, 841.89]), f = await d.embedFont(StandardFonts.Helvetica), g = await d.embedFont(StandardFonts.HelveticaBold), encre = rgb(0.06, 0.09, 0.16), doux = rgb(0.28, 0.33, 0.41), net = (s: string) => s.replace(/\u202f|\u00a0/g, " ").replace(/’/g, "'").replace(/[^\x20-\x7e\u00a1-\u00ff×]/g, "");
    const date = new Intl.DateTimeFormat(langue === "fr" ? "fr-FR" : "en-GB", { dateStyle: "long", timeStyle: "short" }).format(new Date()); let y = 770;
    const ecrit = (s: string, X: number, taille: number, gras = false, c = encre) => p.drawText(net(s), { x: X, y, size: taille, font: gras ? g : f, color: c });
    ecrit(t(l("Contrôle du téléphone", "Phone check-up")), 56, 24, true); y -= 24; ecrit(`${app || t(l("Appareil non reconnu", "Unrecognised device"))}. ${date}`, 56, 11, false, doux); y -= 40;
    ecrit(t(l(`${bons} contrôles réussis sur ${testes}`, `${bons} checks passed out of ${testes}`)), 56, 16, true); y -= 34;
    for (const z of epreuves) { const r = n[z.id]; p.drawLine({ start: { x: 56, y: y + 20 }, end: { x: 539, y: y + 20 }, thickness: 0.6, color: rgb(0.82, 0.86, 0.91) }); ecrit(t(z.nom), 56, 12, true); ecrit(r ? t(mots[r.e]) : t(mots.absent), 236, 12, r?.e === "souci", r?.e === "souci" ? rgb(0.72, 0.13, 0.1) : r?.e === "ok" ? rgb(0.04, 0.45, 0.25) : doux); if (r?.mot) ecrit(t(r.mot), 330, 10.5, false, doux); y -= 30; }
    y -= 12; for (const s of [l("À vérifier à la main : boutons, appels, lecteur d'empreinte, prise casque, traces d'eau ou de choc.", "Check by hand: buttons, calls, fingerprint reader, headphone jack, signs of water or impact."), l("L'usure de la batterie se lit dans les réglages du téléphone, un navigateur n'y a pas accès.", "Battery wear is shown in the phone's settings; a browser cannot read it."), l("Fait avec Boîte à outils, outils.exemple.sn", "Made with Boîte à outils, outils.exemple.sn")]) { ecrit(t(s), 56, 10, false, doux); y -= 17; }
    setPdf(new Blob([(await d.save()) as BlobPart], { type: "application/pdf" }));
  };
  return (
    <>
      {!mobile && <div className="sur-telephone">{qr && <div role="img" aria-label={t(l("QR code vers cet outil", "QR code to this tool"))} dangerouslySetInnerHTML={{ __html: qr }} />}<p><b>{t(l("Vous êtes sur un ordinateur.", "You are on a computer."))}</b> {t(l("Pour tester un téléphone, scannez ce code avec lui. Vous pouvez aussi tester cet appareil ici.", "To test a phone, scan this code with it. You can also test this device here."))}</p></div>}
      {app && <p className="info">{t(l("Appareil", "Device"))} : <b>{app}</b></p>}
      <ol className="epreuves">{epreuves.map((z, i) => { const r = n[z.id], vu = i === k; return (
        <li key={z.id} className={`${r?.e ?? ""} ${vu ? "ouvert" : ""}`}><h3><button type="button" aria-expanded={vu} onClick={() => ouvre(vu ? -1 : i)}><span className="etape-n">{r?.e === "ok" ? <Icone n="ok" taille={18} /> : r?.e === "souci" ? <Icone n="croix" taille={18} /> : r ? <Icone n="moins" taille={18} /> : i + 1}</span>{t(z.nom)}{r && <small>{t(mots[r.e])}{r.mot ? `, ${t(r.mot).toLowerCase()}` : ""}</small>}<Icone n={vu ? "haut" : "bas"} /></button></h3>
          {vu && Vue && <div><p className="info">{t(z.aide)}</p><Vue key={tour} fin={fin} /></div>}</li>
      ); })}</ol>
      {k < 0 && !faits.length && <button type="button" className="bouton plein" onClick={() => ouvre(0)}>{t(l("Commencer les dix contrôles", "Start the ten checks"))}</button>}
      {testes > 0 && <div className={`verdict n${soucis.length ? 2 : 0}`} role="status"><Icone n={soucis.length ? "chercher" : "ok"} taille={26} /><div><b>{t(l(`${bons} contrôle${bons > 1 ? "s" : ""} réussi${bons > 1 ? "s" : ""} sur ${testes}`, `${bons} check${bons === 1 ? "" : "s"} passed out of ${testes}`))}</b><p>{soucis.length ? `${t(l("À regarder de près", "Look closely at"))} : ${soucis.map((z) => t(z.nom).toLowerCase()).join(", ")}.` : faits.length < epreuves.length ? t(l(`Encore ${epreuves.length - faits.length} à faire.`, `${epreuves.length - faits.length} left to do.`)) : t(l("Aucun problème vu. Vérifiez aussi les boutons, les appels et l'empreinte.", "No problem seen. Also check the buttons, calls and fingerprint."))}</p></div></div>}
      {testes > 0 && !pdf && <button type="button" className="bouton" onClick={faire}><Icone n="pdf" />{t(l("Créer le bilan en PDF", "Create the PDF report"))}</button>}
      <Resultat blob={pdf} nom="controle-telephone.pdf" />
      <p className="info petit">{t(l("Le son, l'image et la position restent sur l'appareil. L'usure de la batterie n'est pas lisible depuis un navigateur : regardez dans les réglages du téléphone.", "Sound, image and position stay on the device. A browser cannot read battery wear: look in the phone's settings."))}</p>
    </>
  );
}
