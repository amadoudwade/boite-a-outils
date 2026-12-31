/* Après la construction : n'autorise, dans chaque page, que les scripts qu'elle contient déjà. Un script ajouté par quelqu'un d'autre ne s'exécute pas.
   Le reste des protections est dans les en-têtes de Nginx (outillage/serveur). */
import { createHash } from "node:crypto";
import { readdir, readFile, writeFile } from "node:fs/promises";
import { join } from "node:path";

// Le service du serveur n'accepte que ces outils : les deux listes doivent être identiques.
const ici = [...(await readFile(new URL("../src/data/outils.ts", import.meta.url), "utf8")).matchAll(/^  \{ id: "([a-z-]+)", f:/gm)].map((m) => m[1]).sort(), la = JSON.parse(await readFile(new URL("../service/outils.json", import.meta.url), "utf8")).sort();
if (JSON.stringify(ici) !== JSON.stringify(la)) throw new Error("service/outils.json ne correspond plus à src/data/outils.ts");

const dossier = new URL("../out/", import.meta.url).pathname;
let pages = 0;
for (const f of (await readdir(dossier, { recursive: true })).filter((x) => x.endsWith(".html"))) {
  const chemin = join(dossier, f), html = await readFile(chemin, "utf8");
  if (html.includes("Content-Security-Policy")) continue;
  const empreintes = new Set([...html.matchAll(/<script(?![^>]*\ssrc=)[^>]*>([\s\S]*?)<\/script>/g)].filter((m) => m[1]).map((m) => `'sha256-${createHash("sha256").update(m[1]).digest("base64")}'`));
  const regle = `script-src 'self' 'wasm-unsafe-eval' blob: ${[...empreintes].join(" ")}`;
  if (!/<head[^>]*>/.test(html)) throw new Error(`Pas d'en-tête dans ${f}`);
  await writeFile(chemin, html.replace(/<head[^>]*>/, (h) => `${h}<meta http-equiv="Content-Security-Policy" content="${regle}"/>`));
  pages++;
}
console.log(`Politique de sécurité posée sur ${pages} pages.`);
