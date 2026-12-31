"use client";

import { useMemo, useState } from "react";
import { l, type L } from "@/data/langue";
import { liens, lirePdf, message, pire, type Indice, type Lien, type Pdf } from "@/outils/prudence";
import Icone from "../Icones";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, poids } from "./commun";

const exemple = l("Félicitations ! Vous avez gagné 50 000 F. Cliquez vite : http://wave-bonus.top/verif-compte et envoyez votre code secret.", "Congratulations! You won 50,000 F. Click fast: http://wave-bonus.top/verify-account and send your secret code.");
const avis: [L, L][] = [
  [l("Rien d'anormal à première vue", "Nothing unusual at first sight"), l("Cela ne garantit pas que le contenu est honnête. En cas de doute, demandez à la personne par un autre moyen.", "This does not guarantee the content is honest. If in doubt, ask the person another way.")],
  [l("Rien d'anormal à première vue", "Nothing unusual at first sight"), l("Cela ne garantit pas que le contenu est honnête. En cas de doute, demandez à la personne par un autre moyen.", "This does not guarantee the content is honest. If in doubt, ask the person another way.")],
  [l("Prudence, des points à vérifier", "Careful, some points to check"), l("N'ouvrez pas avant d'avoir confirmé avec l'expéditeur, par téléphone de préférence.", "Do not open it before confirming with the sender, preferably by phone.")],
  [l("Ne l'ouvrez pas : signes forts de piège", "Do not open it: strong signs of a trap"), l("Ne cliquez pas, ne répondez pas et supprimez le message.", "Do not click, do not reply, and delete the message.")],
];
const marque = ["ok", "ok", "chercher", "croix"];

export function Verdict({ n }: { n: number }) {
  const { t } = useReglages();
  return <div className={`verdict n${n}`} role="status"><Icone n={marque[n]} taille={26} /><div><b>{t(avis[n][0])}</b><p>{t(avis[n][1])}</p></div></div>;
}
function Indices({ i }: { i: Indice[] }) {
  const { t } = useReglages();
  return <ul className="indices">{i.map((x) => <li key={x.titre.fr} className={`n${x.n}`}><b>{t(x.titre)}</b><p>{t(x.texte)}</p></li>)}</ul>;
}
function Fiche({ x }: { x: Lien }) {
  const { t } = useReglages();
  return <li className="lien-lu"><p>{t(l("Vrai site", "Real site"))}</p><b className="vrai-site">{x.site}</b><small>{x.brut.length > 160 ? x.brut.slice(0, 160) + "…" : x.brut}</small>{x.indices.length > 0 ? <Indices i={x.indices} /> : <p>{t(l("Aucun signe de piège dans cette adresse.", "No sign of a trap in this address."))}</p>}</li>;
}

export function Prudence() {
  const { t } = useReglages();
  const [s, setS] = useState(""), [pdf, setPdf] = useState<{ f: File; r: Pdf } | null>(null), [e, setE] = useState("");
  const V = useMemo(() => (s.trim() ? liens(s) : []), [s]), M = useMemo(() => (s.trim() ? message(s) : []), [s]);
  const n = Math.max(pire(M), ...V.map((x) => pire(x.indices)), 0), np = pdf ? Math.max(pire(pdf.r.indices), ...pdf.r.liens.map((x) => pire(x.indices)), 0) : 0;
  const ouvrir = async (f: File) => { setE(""); setS(""); if (f.size > 80e6) { setPdf(null); setE(t(l("Fichier trop lourd : 80 Mo au maximum.", "File too large: 80 MB at most."))); return; } try { setPdf({ f, r: await lirePdf(f) }); } catch { setPdf(null); setE(t(l("Ce fichier n'a pas pu être lu.", "This file could not be read."))); } };
  return (
    <>
      <Champ nom={t(l("Collez le lien, ou tout le message reçu", "Paste the link, or the whole message"))} large><textarea rows={4} value={s} placeholder="https://…" spellCheck={false} onChange={(x) => { setS(x.target.value); setPdf(null); setE(""); }} /></Champ>
      {!s && !pdf && <button type="button" className="bouton petit" onClick={() => setS(t(exemple))}>{t(l("Voir un exemple", "Show an example"))}</button>}
      {s.trim() && (V.length || M.length ? <><Verdict n={n} />{M.length > 0 && <Indices i={M} />}{V.length > 0 && <ul className="liens-lus">{V.map((x) => <Fiche key={x.brut} x={x} />)}</ul>}</> : <p className="info">{t(l("Aucun lien dans ce texte.", "No link in this text."))}</p>)}
      <Depot accept="application/pdf,.pdf" surFichiers={(x) => ouvrir(x[0])} texte={t(l("Vérifier un PDF", "Check a PDF"))} />
      <Erreur>{e}</Erreur>
      {pdf && <><p className="info"><b>{pdf.f.name}</b>, {poids(pdf.f.size)}{pdf.r.pages > 0 && `, ${pdf.r.pages} page${pdf.r.pages > 1 ? "s" : ""}`}</p><Verdict n={np} /><Indices i={pdf.r.indices} />{pdf.r.liens.length > 0 && <><h3 className="sous-titre">{t(l(`Liens dans le document (${pdf.r.liens.length})`, `Links in the document (${pdf.r.liens.length})`))}</h3><ul className="liens-lus">{pdf.r.liens.map((x) => <Fiche key={x.brut} x={x} />)}</ul></>}</>}
      <p className="info petit">{t(l("L'outil lit l'adresse et la structure du PDF sur votre appareil, sans ouvrir le lien. Il repère des signes, il ne remplace pas un antivirus.", "The tool reads the address and the PDF structure on your device, without opening the link. It spots signs; it does not replace an antivirus."))}</p>
    </>
  );
}
