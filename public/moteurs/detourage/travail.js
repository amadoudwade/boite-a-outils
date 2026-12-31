// Le détourage tourne ici, à part, pour que la page reste fluide. Rien ne sort de l'appareil : seuls les modèles sont téléchargés, une fois.
import * as ort from "./ort.js";

const noms = { personne: 6020103, objet: 2138047 }, moteur = 3799585, sessions = {};
let pret = null;
async function lire(f, note) {
  const r = await fetch(new URL(f, import.meta.url)); if (!r.ok) throw new Error("telechargement");
  const L = r.body.getReader(), B = []; let n = 0; for (;;) { const { done, value } = await L.read(); if (done) break; B.push(value); n += value.length; note(n); }
  const b = new Blob(B), t = new Uint8Array(await b.slice(0, 2).arrayBuffer());
  return t[0] === 31 && t[1] === 139 ? new Response(b.stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer() : b.arrayBuffer();
}
onmessage = async ({ data: { modele, x, l, h } }) => {
  try {
    if (!sessions[modele]) {
      const total = noms[modele] + (pret ? 0 : moteur); let a = 0, b = 0; const note = () => postMessage({ avance: Math.min(1, (a + b) / total), octets: total });
      note(); const m = lire(`${modele}.bin`, (n) => { a = n; note(); });
      if (!pret) { ort.env.wasm.numThreads = 1; ort.env.logLevel = "error"; ort.env.wasm.wasmBinary = await lire("ort.bin", (n) => { b = n; note(); }); pret = true; }
      sessions[modele] = await ort.InferenceSession.create(new Uint8Array(await m), { executionProviders: ["wasm"], graphOptimizationLevel: "all", logSeverityLevel: 3 });
    }
    postMessage({ calcul: true });
    const s = sessions[modele], r = await s.run({ [s.inputNames[0]]: new ort.Tensor("float32", x, [1, 3, h, l]) }), m = r[s.outputNames[0]];
    postMessage({ masque: m.data, l: m.dims[3], h: m.dims[2] });
  } catch (e) { postMessage({ erreur: String(e?.message ?? e) }); }
};
