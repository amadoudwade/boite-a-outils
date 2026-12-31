/* Le traducteur, dans son propre fil : la page reste fluide, et tout est rendu à la mémoire quand on l'arrête. Rien ne sort de l'appareil. */
const LIENS = { int8_prepare_a: "int8PrepareAFallback", int8_prepare_b: "int8PrepareBFallback", int8_prepare_b_from_transposed: "int8PrepareBFromTransposedFallback", int8_prepare_b_from_quantized_transposed: "int8PrepareBFromQuantizedTransposedFallback", int8_prepare_bias: "int8PrepareBiasFallback", int8_multiply_and_add_bias: "int8MultiplyAndAddBiasFallback", int8_select_columns_of_b: "int8SelectColumnsOfBFallback" };
const REGLAGES = "beam-size: 1\nnormalize: 1.0\nword-penalty: 0\ncpu-threads: 0\ngemm-precision: int8shiftAlphaAll\nskip-cost: true\nalignment: soft\nquiet: true\nquiet-translation: true\nmax-length-break: 128\nmini-batch-words: 1024\nworkspace: 128\nmax-length-factor: 2.0\n";
var Module = { print: () => {}, printErr: () => {} };
let service = null, modele = null;
const prendre = async (u, suivi) => {
  const r = await fetch(u); if (!r.ok) throw new Error("reseau"); const L = []; let n = 0; const lecteur = r.body.getReader(); for (;;) { const { done, value } = await lecteur.read(); if (done) break; L.push(value); n += value.length; suivi?.(value.length); }
  const o = new Uint8Array(n); let p = 0; for (const m of L) { o.set(m, p); p += m.length; }
  if (o[0] !== 0x1f || o[1] !== 0x8b) return o; return new Uint8Array(await new Response(new Blob([o]).stream().pipeThrough(new DecompressionStream("gzip"))).arrayBuffer());
};
const memoire = (o, pas) => { const m = new Module.AlignedMemory(o.length, pas); m.getByteArrayView().set(o); return m; };
async function charger(sens) {
  const fiche = (await (await fetch("modeles.json")).json())[sens].fichiers, total = Object.values(fiche).reduce((s, f) => s + (f.poids ?? f.taille * 0.72), 0) + 5.2e6; let lu = 0; const suivi = (n) => { lu += n; postMessage({ avance: Math.min(0.99, lu / total) }); };
  const [wasm, m, lex, voc] = await Promise.all([prendre("moteur.wasm", suivi), ...["model", "lexicalShortlist", "vocab"].map((r) => prendre(`${sens}/${fiche[r].nom}`, suivi))]);
  await new Promise((ok, non) => { Module.onRuntimeInitialized = ok; Module.onAbort = () => non(new Error("moteur")); Module.instantiateWasm = (info, suite) => { WebAssembly.instantiate(wasm, { ...info, wasm_gemm: Object.fromEntries(Object.entries(LIENS).map(([k, n]) => [k, (...a) => Module.asm[n](...a)])) }).then((r) => suite(r.instance), non); return {}; }; importScripts("moteur.js"); });
  const V = new Module.AlignedMemoryList(); V.push_back(memoire(voc, 64)); modele = new Module.TranslationModel(REGLAGES, memoire(m, 256), memoire(lex, 64), V, null); service = new Module.BlockingService({ cacheSize: 0 });
}
function traduire(T, html) {
  const I = new Module.VectorString(), O = new Module.VectorResponseOptions(); for (const t of T) { I.push_back(t); O.push_back({ alignment: html, html, qualityScores: false }); }
  const r = service.translate(modele, I, O), R = T.map((_, i) => r.get(i).getTranslatedText()); for (const o of [r, I, O]) o.delete(); return R;
}
onmessage = async ({ data }) => { try { if (data.sens) { await charger(data.sens); postMessage({ id: data.id, r: true }); } else postMessage({ id: data.id, r: traduire(data.textes, data.html) }); } catch (e) { postMessage({ id: data.id, erreur: String(e?.message ?? e) }); } };
