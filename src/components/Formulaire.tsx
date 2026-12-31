"use client";

import { useEffect, useRef, useState } from "react";
import { l } from "@/data/langue";
import { outils, type IdOutil } from "@/data/outils";
import { ajouter, panne } from "@/lib/magasin";
import Icone from "./Icones";
import type { Demande } from "./Plateforme";
import { useReglages } from "./Reglages";
import { Copie } from "./outils/commun";

const vide = { genre: "" as "" | "ameliorer" | "creer", outil: "" as IdOutil | "", titre: "", texte: "", publier: true, signe: "" as "" | "nom" | "anonyme", nom: "", service: "", piege: "" };

export default function Formulaire({ demande, fermer, voir }: { demande: Demande; fermer: () => void; voir: () => void }) {
  const { t } = useReglages(), ref = useRef<HTMLDialogElement>(null), corps = useRef<HTMLDivElement>(null), [f, setF] = useState(vide), [essai, setEssai] = useState(false), [recu, setRecu] = useState(""), [enc, setEnc] = useState(false), [rate, setRate] = useState("");
  useEffect(() => { if (!demande) { ref.current?.close(); return; } setRecu(""); setRate(""); setEssai(false); setF((x) => ({ ...x, ...(demande.outil ? { genre: "ameliorer", outil: demande.outil } : {}) })); ref.current?.showModal(); }, [demande]);
  const pose = (x: Partial<typeof vide>) => setF((y) => ({ ...y, ...x }));
  const manque = {
    genre: !f.genre && t(l("Choisissez l'un des deux.", "Choose one of the two.")),
    outil: f.genre === "ameliorer" && !f.outil && t(l("Choisissez l'outil dans la liste.", "Choose the tool from the list.")),
    titre: f.titre.trim().length < 5 && t(l("Écrivez un titre d'au moins 5 caractères.", "Write a title of at least 5 characters.")),
    texte: f.texte.trim().length < 20 && t(l("Expliquez le besoin en 20 caractères ou plus.", "Explain the need in 20 characters or more.")),
    signe: !f.signe && t(l("Dites si vous voulez signer ou rester anonyme.", "Say whether you want to sign or stay anonymous.")),
    nom: f.signe === "nom" && f.nom.trim().length < 2 && t(l("Écrivez votre nom, ou choisissez « Anonyme ».", "Write your name, or choose “Anonymous”.")),
  };
  const note = (k: keyof typeof manque) => essai && manque[k] ? <small className="erreur" id={`e-${k}`}>{manque[k]}</small> : null, bad = (k: keyof typeof manque) => (essai && manque[k] ? { "aria-invalid": true, "aria-describedby": `e-${k}` } : {});
  const envoyer = async (e: React.FormEvent) => {
    e.preventDefault(); if (enc) return; setEssai(true); setRate("");
    if (Object.values(manque).some(Boolean)) { setTimeout(() => corps.current?.querySelector<HTMLElement>("[aria-invalid], fieldset:has(.erreur) input")?.focus()); return; }
    setEnc(true);
    try {
      // Anonyme veut dire anonyme : le nom n'est pas envoyé, même s'il a été tapé puis caché.
      const id = await ajouter({ genre: f.genre as "creer", outil: f.genre === "creer" ? "" : f.outil, titre: f.titre.trim(), texte: f.texte.trim(), publier: f.publier, ...(f.signe === "nom" ? { anonyme: false, nom: f.nom.trim(), service: f.service.trim() } : { anonyme: true }), ...(f.piege && { piege: f.piege }) });
      setRecu(id); setF(vide); setEssai(false); ref.current?.scrollTo({ top: 0 });
    } catch (x) { setRate(t(panne(x))); } finally { setEnc(false); }
  };
  const radio = (nom: string, v: string, choisi: boolean, sur: () => void, titre: string, aide: string) => <label className="option"><input type="radio" name={nom} value={v} checked={choisi} onChange={sur} /><span><b>{titre}</b><small>{aide}</small></span></label>;
  return (
    <dialog ref={ref} className="atelier proposer" aria-labelledby="t-proposer" onClose={fermer} onClick={(e) => { if (e.target === ref.current) ref.current?.close(); }}>
      <div className="atelier-boite" ref={corps}>
        <div className="atelier-tete"><div><h2 id="t-proposer">{recu ? t(l("Merci, c'est envoyé", "Thank you, it is sent")) : t(l("Proposer une idée", "Suggest an idea"))}</h2></div><button type="button" className="rond fermer" onClick={() => ref.current?.close()} aria-label={t(l("Fermer", "Close"))}><Icone n="croix" /></button></div>
        {recu ? (
          <div className="atelier-corps recu" role="status"><p>{t(l("Votre numéro de suivi :", "Your tracking number:"))}</p><p className="numero">{recu}</p><Copie texte={recu} />
            <p className="info">{t(l("Gardez-le : il vous permet de retrouver l'état de votre demande et la réponse, même anonyme. Un administrateur la relit avant de la publier.", "Keep it: it lets you find the status of your request and the reply, even if you stay anonymous. An administrator reads it before publishing."))}</p>
            <button type="button" className="bouton plein" onClick={voir}>{t(l("Voir les suggestions", "See the suggestions"))}</button></div>
        ) : (
          <form className="atelier-corps" onSubmit={envoyer} noValidate>
            <fieldset><legend>{t(l("Ma demande concerne", "My request is about"))}</legend><div className="options">{radio("genre", "ameliorer", f.genre === "ameliorer", () => pose({ genre: "ameliorer" }), t(l("Un outil existant", "An existing tool")), t(l("Pour l'améliorer", "To improve it")))}{radio("genre", "creer", f.genre === "creer", () => pose({ genre: "creer" }), t(l("Un nouvel outil", "A new tool")), t(l("Qui n'existe pas encore", "That does not exist yet")))}</div>{note("genre")}</fieldset>
            {f.genre === "ameliorer" && <label className="champ large"><span>{t(l("Outil concerné", "Tool"))}</span><select value={f.outil} onChange={(e) => pose({ outil: e.target.value as IdOutil })} {...bad("outil")}><option value="">{t(l("Choisir dans la liste", "Choose from the list"))}</option>{outils.map((o) => <option key={o.id} value={o.id}>{t(o.nom)}</option>)}</select>{note("outil")}</label>}
            <label className="champ large"><span>{t(l("Titre", "Title"))}</span><input value={f.titre} maxLength={80} onChange={(e) => pose({ titre: e.target.value })} placeholder={t(l("Voir les pages avant de fusionner", "See the pages before merging"))} {...bad("titre")} />{note("titre")}</label>
            <label className="champ large"><span>{t(l("Description du besoin", "Describe the need"))}</span><textarea rows={5} value={f.texte} maxLength={1500} onChange={(e) => pose({ texte: e.target.value })} placeholder={t(l("Dans quelle situation en avez-vous besoin ? Qu'est-ce que cela changerait ?", "When do you need it? What would it change?"))} {...bad("texte")} /><small className="reste">{f.texte.length} / 1500</small>{note("texte")}</label>
            <fieldset><legend>{t(l("Signature", "Signature"))}</legend><div className="options">{radio("signe", "nom", f.signe === "nom", () => pose({ signe: "nom" }), t(l("Avec mon nom", "With my name")), t(l("Il s'affiche avec la demande", "It shows with the request")))}{radio("signe", "anonyme", f.signe === "anonyme", () => pose({ signe: "anonyme" }), t(l("Anonyme", "Anonymous")), t(l("Aucun nom n'est enregistré", "No name is recorded")))}</div>{note("signe")}</fieldset>
            {f.signe === "nom" && <div className="paire"><label className="champ"><span>{t(l("Nom", "Name"))}</span><input value={f.nom} maxLength={60} autoComplete="name" onChange={(e) => pose({ nom: e.target.value })} {...bad("nom")} />{note("nom")}</label><label className="champ"><span>{t(l("Service, si vous voulez", "Department, optional"))}</span><input value={f.service} maxLength={60} onChange={(e) => pose({ service: e.target.value })} /></label></div>}
            <label className="coche"><input type="checkbox" checked={f.publier} onChange={(e) => pose({ publier: e.target.checked })} /><span><b>{t(l("Publier ma demande pour que mes collègues votent", "Publish my request so my colleagues can vote"))}</b><small>{t(l("Sinon, seul l'administrateur la lit.", "Otherwise, only the administrator reads it."))}</small></span></label>
            <input className="masque" tabIndex={-1} autoComplete="off" aria-hidden="true" name="site2" value={f.piege} onChange={(e) => pose({ piege: e.target.value })} />
            <p className="erreur" role="alert">{rate}</p>
            <button type="submit" className="bouton plein" aria-disabled={enc}><Icone n="fleche" />{enc ? t(l("Envoi en cours…", "Sending…")) : t(l("Envoyer ma demande", "Send my request"))}</button>
          </form>
        )}
      </div>
    </dialog>
  );
}
