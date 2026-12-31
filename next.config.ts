import type { NextConfig } from "next";

// Pages entièrement statiques : le dossier « out » est servi tel quel par le serveur. Le service des suggestions est à part.
const nextConfig: NextConfig = { output: "export", images: { unoptimized: true }, poweredByHeader: false,
  // Écrit la valeur dans le code, même vide : les demandes inventées disparaissent alors du site construit.
  env: { NEXT_PUBLIC_SUGGESTIONS: process.env.NEXT_PUBLIC_SUGGESTIONS ?? "" },
  // Chaque langue a son propre cadre de page : la page d'erreur, commune, a besoin de ce réglage.
  experimental: { globalNotFound: true } };

export default nextConfig;
