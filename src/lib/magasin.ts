"use client";
/* Les suggestions et les votes, tels que les pages les voient. Tout passe par le service du serveur (/api/) ;
   en version d'essai, tout reste dans ce navigateur, avec des demandes inventées. */
import { useSyncExternalStore } from "react";
import { l, type L } from "@/data/langue";
import type { IdOutil } from "@/data/outils";
import { essai } from "@/data/pages";
import { exemples, numero, publics, type Etat, type Suggestion } from "@/data/suggestions";

type Votes = Record<string, 1 | -1>;
type Boite = { etat: "attente" | "pret" | "panne"; liste: Suggestion[]; votes: Votes };
export type Nouvelle = Pick<Suggestion, "genre" | "outil" | "titre" | "texte" | "publier" | "anonyme"> & { nom?: string; service?: string; piege?: string };
export type Suivi = Pick<Suggestion, "titre" | "etat" | "reponse">;
export type Reglage = Partial<Pick<Suggestion, "etat" | "reponse" | "titre" | "texte">> & { sansNom?: true };
export type Tableau = { liste: Suggestion[]; ouvertures: Partial<Record<IdOutil, number>> };

export class Refus extends Error { constructor(public code: number) { super(String(code)); } }
/** Ce que l'on dit quand un envoi ne passe pas. */
export const panne = (e: unknown): L => (e instanceof Refus && e.code === 429 ? l("Trop d'envois depuis votre réseau. Réessayez dans un quart d'heure.", "Too many requests from your network. Try again in fifteen minutes.")
  : e instanceof Refus && e.code === 409 ? l("Le vote est terminé pour cette demande.", "Voting has ended for this request.") : l("L'envoi n'est pas passé. Vérifiez votre connexion, puis réessayez.", "It did not go through. Check your connection, then try again."));
export async function api<T>(chemin: string, corps?: object): Promise<T> {
  const r = await fetch(`/api/${chemin}`, { ...(corps && { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(corps) }), signal: AbortSignal.timeout(15000) });
  if (!r.ok) throw new Refus(r.status); return r.json();
}

const lireLocal = <T,>(k: string, defaut: T): T => { try { return JSON.parse(localStorage.getItem(k) ?? "null") ?? defaut; } catch { return defaut; } };
const garder = (k: string, v: unknown) => { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* sans mémoire */ } };
const depart: Boite = { etat: "attente", liste: [], votes: {} };
let boite = depart, votant = "";
const abonnes = new Set<() => void>(), poser = (x: Partial<Boite>) => { boite = { ...boite, ...x }; abonnes.forEach((f) => f()); };
export const useBoite = () => useSyncExternalStore((f) => { abonnes.add(f); return () => { abonnes.delete(f); }; }, () => boite, () => depart);

/* La version d'essai */
const ESSAI = "ct-essai", toutes = () => lireLocal<Suggestion[]>(ESSAI, exemples), noter = (L: Suggestion[]) => { garder(ESSAI, L); poser({ liste: L.filter((s) => publics.includes(s.etat)) }); };

export async function charger() {
  const votes = lireLocal<Votes>("ct-votes", {}); poser({ etat: "attente", votes });
  try { poser({ liste: essai ? toutes().filter((s) => publics.includes(s.etat)) : (await api<{ liste: Suggestion[] }>("suggestions")).liste, etat: "pret" }); } catch { poser({ etat: "panne" }); }
}
export async function ajouter(x: Nouvelle) {
  if (!essai) return (await api<{ numero: string }>("suggestions", x)).numero;
  const n = numero(); noter([{ nom: "", service: "", ...x, id: n, numero: n, jour: new Date().toISOString().slice(0, 10), etat: "relire", haut: 0, bas: 0, reponse: "" }, ...toutes()]); return n;
}
export async function suivre(n: string): Promise<Suivi | null> {
  if (!essai) return (await api<{ trouve: Suivi | null }>("suivi", { numero: n })).trouve;
  const plat = (x: string) => x.toUpperCase().replace(/[^A-Z0-9]/g, ""); return toutes().find((s) => plat(s.id) === plat(n)) ?? null;
}
/** Un seul vote par navigateur : revoter change l'avis, retoucher le même pouce le retire. Le compte change tout de suite, puis suit la réponse du serveur. */
export async function voter(id: string, sens: 1 | -1) {
  const avant = boite, a = avant.votes[id] ?? 0, b = a === sens ? 0 : sens, votes = { ...avant.votes }; if (b) votes[id] = b; else delete votes[id];
  const compter = (L: Suggestion[]) => L.map((s) => (s.id === id ? { ...s, haut: s.haut - +(a === 1) + +(b === 1), bas: s.bas - +(a === -1) + +(b === -1) } : s));
  poser({ votes, liste: compter(avant.liste) });
  if (essai) { garder("ct-votes", votes); noter(compter(toutes())); return; }
  votant ||= lireLocal("ct-votant", "") || crypto.randomUUID(); garder("ct-votant", votant);
  try { const r = await api<{ haut: number; bas: number }>("votes", { id, sens: b, votant }); garder("ct-votes", votes); poser({ liste: boite.liste.map((s) => (s.id === id ? { ...s, ...r } : s)) }); }
  catch (e) { const v = { ...boite.votes }; if (a) v[id] = a; else delete v[id]; poser({ votes: v, liste: boite.liste.map((s) => (s.id === id ? avant.liste.find((y) => y.id === id)! : s)) }); throw e; }
}
/** Compte une ouverture d'outil, sans dire de qui. */
export const ouvert = (outil: IdOutil) => { if (!essai) api("ouvertures", { outil }).catch(() => { /* le compteur n'empêche jamais un outil de s'ouvrir */ }); };

/* La gestion. « null » veut dire : pas connecté. */
export async function tableau(): Promise<Tableau | null> {
  if (essai) return { liste: toutes(), ouvertures: { fusion: 46, signature: 38, "compresser-pdf": 31, "pdf-word": 27, facture: 19, qr: 14 } };
  try { return await api<Tableau>("gestion"); } catch (e) { if (e instanceof Refus && e.code === 401) return null; throw e; }
}
export const demanderCode = async (mail: string) => (await api<{ demande: string }>("gestion/code", { mail })).demande;
export const entrer = (demande: string, code: string) => api("gestion/entrer", { demande, code });
/** Secondes restantes avant la déconnexion ; avec « actif », le service les fait repartir de zéro. */
export const presence = async (actif: boolean) => (await api<{ reste: number }>("gestion/presence", actif ? {} : undefined)).reste;
export const sortir = () => api("gestion/sortir", {});
export async function regler(id: string, x: Reglage): Promise<Suggestion> {
  if (!essai) return api<Suggestion>("gestion/regler", { id, ...x });
  const { sansNom, ...reste } = x, L = toutes().map((s) => (s.id === id ? { ...s, ...reste, modifiee: s.modifiee || (reste.titre ?? s.titre) !== s.titre || (reste.texte ?? s.texte) !== s.texte, ...(sansNom && { nom: "", service: "", anonyme: true }) } : s)); noter(L); return L.find((s) => s.id === id)!;
}
export async function supprimer(id: string) { if (essai) noter(toutes().filter((s) => s.id !== id)); else await api("gestion/supprimer", { id }); }
export const etatsGestion: Etat[] = ["vote", "retenue", "encours", "livree", "refusee", "privee", "masquee"];
