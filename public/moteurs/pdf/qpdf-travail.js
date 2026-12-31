// qpdf (licence Apache 2.0, https://qpdf.org), compilé pour le navigateur par @neslinesli93/qpdf-wasm 0.3.1 (licence ISC). Il tourne à part, et rien ne sort de l'appareil.
importScripts("qpdf.js");
let dit = [];
for (const k of ["log", "error", "warn"]) console[k] = (...x) => dit.push(x.join(" ")); // ses messages reviennent à la page, qui les traduit
onmessage = async ({ data: { id, args, octets } }) => {
  dit = [];
  try {
    const q = await Module({ noInitialRun: true, locateFile: () => new URL("wasm/qpdf.wasm", location.href).href });
    q.FS.writeFile("/entree.pdf", octets);
    let code; try { code = q.callMain(args); } catch { code = 2; }
    let sortie = null; try { sortie = q.FS.readFile("/sortie.pdf"); } catch { /* rien n'a été écrit */ }
    postMessage({ id, code: code ?? 0, dit: dit.join("\n"), sortie }, sortie ? [sortie.buffer] : []);
  } catch (e) { postMessage({ id, code: -1, dit: String(e), sortie: null }); }
};
