import type { Metadata } from "next";
import Perdue from "@/components/Perdue";
import Plateforme from "@/components/Plateforme";
import Racine from "@/components/Racine";

export { viewport } from "@/data/pages";
export const metadata: Metadata = { title: "Page introuvable | Boîte à outils", robots: { index: false, follow: false } };

export default function Introuvable() { return <Racine langue="fr" erreur><Plateforme page={null}><Perdue /></Plateforme></Racine>; }
