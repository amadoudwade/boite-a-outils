/* Récupère les modèles de traduction de Firefox (Mozilla, licence MPL 2.0), français et anglais. À lancer une fois : node outillage/modeles-traduction.mjs */
import { createHash } from "node:crypto";
import { mkdir, writeFile } from "node:fs/promises";
import { gunzipSync } from "node:zlib";

const REGISTRE = process.env.REGISTRE ?? "https://storage.googleapis.com/moz-fx-translations-data--303e-prod-translations-data/db/models.json", ici = new URL("../public/moteurs/traduction/", import.meta.url), notes = {}; let total = 0;
const prendre = async (u) => { const r = await fetch(u); if (!r.ok) throw new Error(`Mozilla a répondu ${r.status} pour ${u}`); return Buffer.from(await r.arrayBuffer()); };
try {
  const R = JSON.parse(await prendre(REGISTRE)), base = R.baseUrl.replace(/\/$/, "");
  for (const paire of ["fr-en", "en-fr"]) {
    const L = (R.models[paire] ?? []).filter((m) => /^release/i.test(m.releaseStatus ?? "")), m = L.find((x) => /memory/.test(x.architecture)) ?? L[0]; if (!m) throw new Error(`Aucun modèle publié pour ${paire}`);
    await mkdir(new URL(`${paire}/`, ici), { recursive: true }); notes[paire] = { type: m.architecture, fichiers: {} };
    for (const [role, f] of Object.entries(m.files)) {
      if (!f?.path) continue; const nom = f.path.split("/").pop(), o = await prendre(`${base}/${f.path}`), clair = nom.endsWith(".gz") ? gunzipSync(o) : o;
      if (f.uncompressedSize && clair.length !== f.uncompressedSize) throw new Error(`${nom} est incomplet, relancez la commande`); if (f.uncompressedHash && createHash("sha256").update(clair).digest("hex") !== f.uncompressedHash) throw new Error(`${nom} ne correspond pas à l'empreinte de Mozilla`);
      await writeFile(new URL(`${paire}/${nom}`, ici), o); notes[paire].fichiers[role] = { nom, taille: clair.length, poids: o.length }; total += o.length; console.log(`${paire}  ${nom}  ${(o.length / 1e6).toFixed(1)} Mo`);
    }
  }
  await writeFile(new URL("modeles.json", ici), JSON.stringify({ source: REGISTRE, licence: "MPL-2.0", ...notes }, null, 1) + "\n"); console.log(`\nTerminé : ${(total / 1e6).toFixed(1)} Mo dans public/moteurs/traduction`);
} catch (e) { console.error(`\nArrêt : ${e.message}`); process.exit(1); }
