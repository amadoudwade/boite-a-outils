"use client";

import { useState } from "react";
import { l, type L } from "@/data/langue";
import { deverrouiller, etatPdf, proteger, type Limites } from "@/outils/qpdf";
import { useReglages } from "../Reglages";
import { Champ, Depot, Erreur, Resultat, poids } from "./commun";

type Etat = Awaited<ReturnType<typeof etatPdf>>;
const interdits: [keyof Limites, L][] = [["impression", l("Interdire l'impression", "Prevent printing")], ["copie", l("Interdire la copie du texte", "Prevent copying text")], ["modification", l("Interdire les modifications", "Prevent changes")]];

/** Un seul outil : il voit si le PDF est déjà protégé, et propose alors de le déverrouiller. */
export function Proteger() {
  const { t } = useReglages();
  const [f, setF] = useState<File | null>(null), [etat, setEtat] = useState<Etat | null>(null), [m, setM] = useState(""), [m2, setM2] = useState(""), [voir, setVoir] = useState(false), [non, setNon] = useState<Limites>({ impression: false, copie: false, modification: false }), [r, setR] = useState<Blob | null>(null), [e, setE] = useState<L | null>(null), [enc, setEnc] = useState(false);
  const panne = l("Le moteur n'a pas pu se charger. Vérifiez votre connexion, puis recommencez.", "The engine could not load. Check your connection, then try again.");
  const ouvrir = async (x: File) => { setF(x); setEtat(null); setR(null); setE(null); setM(""); setM2(""); setEnc(true); try { const q = await etatPdf(x); setEtat(q); if (q === "abime") setE(l("Ce fichier n'est pas un PDF lisible. Essayez de le réparer avec l'outil « Alléger ou réparer un PDF ».", "This file is not a readable PDF. Try repairing it with the “Compress or repair a PDF” tool.")); } catch { setF(null); setE(panne); } setEnc(false); };
  const ferme = etat === "ouverture" || etat === "limites", pareil = voir || m === m2;
  const lancer = async (x: React.FormEvent) => {
    x.preventDefault(); if (!f || enc) return; setEnc(true); setE(null); setR(null);
    try { if (ferme) { const q = await deverrouiller(f, m, etat === "limites"); if (q) setR(q); else setE(etat === "limites" ? l("Ce n'est pas le mot de passe de l'auteur. Demandez-le à la personne qui a créé ce PDF.", "This is not the author's password. Ask the person who created this PDF.") : l("Ce mot de passe n'ouvre pas ce PDF. Vérifiez les majuscules, puis recommencez.", "This password does not open this PDF. Check capital letters, then try again.")); } else setR(await proteger(f, m, non)); } catch { setE(panne); }
    setEnc(false);
  };
  const cas = etat === "ouverture" ? l("Ce PDF demande un mot de passe. Tapez-le pour obtenir une copie sans protection.", "This PDF asks for a password. Type it to get an unprotected copy.") : etat === "limites" ? l("Ce PDF s'ouvre librement, mais son auteur a interdit certaines actions. Pour les autoriser, il faut son mot de passe.", "This PDF opens freely, but its author has blocked some actions. To allow them, you need the author's password.") : l("Ce PDF n'est pas protégé. Choisissez le mot de passe qu'il faudra taper pour l'ouvrir.", "This PDF is not protected. Choose the password needed to open it.");
  return (
    <>
      <Depot accept="application/pdf,.pdf" surFichiers={(x) => ouvrir(x[0])} texte={f ? t(l("Un autre PDF", "Another PDF")) : t(l("Choisir un PDF", "Choose a PDF"))} />
      {!f && <ul className="deux-sens"><li><b>{t(l("Protéger", "Protect"))}</b><p>{t(l("Un mot de passe sera demandé à chaque ouverture.", "A password will be required each time it is opened."))}</p></li><li><b>{t(l("Déverrouiller", "Unlock"))}</b><p>{t(l("Retirer un mot de passe que vous connaissez.", "Remove a password that you know."))}</p></li></ul>}
      {f && <p className="info"><b>{f.name}</b>, {poids(f.size)}{enc && !etat && `. ${t(l("Lecture…", "Reading…"))}`}</p>}
      {f && etat && etat !== "abime" && !r && <form onSubmit={lancer} className="proteger">
        <p>{t(cas)}</p>
        <div className={ferme ? "" : "paire"}><Champ nom={ferme ? (etat === "limites" ? t(l("Mot de passe de l'auteur", "Author's password")) : t(l("Mot de passe du PDF", "PDF password"))) : t(l("Mot de passe, 8 caractères au moins", "Password, at least 8 characters"))} large><input type={voir ? "text" : "password"} value={m} maxLength={100} autoComplete={ferme ? "off" : "new-password"} onChange={(x) => { setM(x.target.value); setE(null); }} /></Champ>
          {!ferme && !voir && <Champ nom={t(l("Le même, une seconde fois", "The same, once more"))} large><input type="password" value={m2} maxLength={100} autoComplete="new-password" onChange={(x) => setM2(x.target.value)} /></Champ>}</div>
        <label className="coche"><input type="checkbox" checked={voir} onChange={(x) => setVoir(x.target.checked)} />{t(l("Afficher le mot de passe", "Show the password"))}</label>
        {!ferme && <fieldset className="interdits"><legend>{t(l("En plus, si vous voulez", "Optional extras"))}</legend>{interdits.map(([k, n]) => <label key={k} className="coche"><input type="checkbox" checked={non[k]} onChange={(x) => setNon({ ...non, [k]: x.target.checked })} />{t(n)}</label>)}<p className="info petit">{t(l("La plupart des lecteurs respectent ces interdictions, mais pas tous. Seul le mot de passe d'ouverture protège vraiment.", "Most readers respect these restrictions, but not all. Only the opening password truly protects the file."))}</p></fieldset>}
        {!ferme && !pareil && m2 && <Erreur>{t(l("Les deux mots de passe sont différents.", "The two passwords are different."))}</Erreur>}
        <button type="submit" className="bouton plein" disabled={enc || (ferme ? !m : m.length < 8 || !pareil)}>{enc ? t(l("Un instant…", "One moment…")) : ferme ? t(l("Déverrouiller", "Unlock")) : t(l("Protéger", "Protect"))}</button>
      </form>}
      <Erreur>{e && t(e)}</Erreur>
      {f && <Resultat blob={r} nom={`${f.name.replace(/\.pdf$/i, "")}${ferme ? "-deverrouille" : "-protege"}.pdf`}><p>{ferme ? t(l("Cette copie s'ouvre sans mot de passe. L'original n'a pas changé.", "This copy opens without a password. The original is unchanged.")) : t(l("Notez bien le mot de passe : personne ne peut le retrouver, pas même nous. Envoyez-le par un autre moyen que le fichier.", "Write the password down: no one can recover it, not even us. Send it by a different channel from the file."))}</p></Resultat>}
    </>
  );
}
