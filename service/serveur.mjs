/* Le service des suggestions : demandes, votes, gestion, compteurs et direct. Il n'écoute que sur le serveur lui-même ; Nginx lui transmet /api/.
   Rien de ce que les visiteurs écrivent n'est mis dans les journaux. */
import { createServer } from "node:http";
import { createHash, randomBytes, randomInt, randomUUID, timingSafeEqual } from "node:crypto";
import { readFile } from "node:fs/promises";
import pg from "pg";

const { PORT = "3100", SITE = "https://outils.exemple.sn", ADMINS = "", RESEND_API_KEY = "", EXPEDITEUR = "Boîte à outils <ne-pas-repondre@outils.exemple.sn>", BASE = "postgresql:///boite_a_outils?host=/var/run/postgresql" } = process.env;
const admins = ADMINS.toLowerCase().split(",").map((x) => x.trim()).filter(Boolean);
const outils = new Set(JSON.parse(await readFile(new URL("outils.json", import.meta.url), "utf8")));
pg.types.setTypeParser(1082, (x) => x); // une date reste « 2026-12-30 »
const base = new pg.Pool({ connectionString: BASE, max: 8, connectionTimeoutMillis: 5000, statement_timeout: 8000 });
base.on("error", (e) => console.error("Base :", e.code ?? "connexion perdue"));
const sql = async (texte, valeurs) => (await base.query(texte, valeurs)).rows;

class Refus extends Error { constructor(code) { super(String(code)); this.code = code; } }
const publics = ["vote", "retenue", "encours", "livree", "refusee"], votables = ["vote", "retenue", "encours"], etats = [...publics, "privee", "masquee"];
const uuid = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/;
const empreinte = (x) => createHash("sha256").update(x).digest("hex");
const entier = (x) => { const n = Number(x); if (!Number.isInteger(n) || n < 1 || n > 2147483647) throw new Refus(400); return n; };
/** Un texte reçu : les caractères invisibles sont retirés, la longueur est contrôlée. */
const texte = (x, min, max) => { if (typeof x !== "string") throw new Refus(400); const s = x.replace(/\r\n?/g, "\n").replace(/[\u0000-\u0009\u000b-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2060-\u2069\ufeff]/g, "").trim(); if ([...s].length < min || s.length > max) throw new Refus(400); return s; };

/* Freins : l'adresse Internet devient une empreinte, gardée en mémoire un quart d'heure et jamais écrite. */
const sel = randomBytes(32), freins = new Map(), QUART = 15 * 60 * 1000;
function frein(req, quoi, max) {
  const cle = quoi + createHash("sha256").update(sel).update(String(req.headers["x-real-ip"] ?? "")).digest("base64"), t = Date.now(), f = freins.get(cle);
  if (!f || t > f.fin) { freins.set(cle, { n: 1, fin: t + QUART }); return; }
  if (++f.n > max) throw new Refus(429);
}
setInterval(() => { const t = Date.now(); for (const [k, f] of freins) if (t > f.fin) freins.delete(k); }, 60_000).unref();

/** Sans clé Resend, le message s'écrit dans le journal du serveur, que seul un administrateur du serveur peut lire. */
async function mail(a, sujet, corps) {
  if (!RESEND_API_KEY) { console.log(`[mail non envoyé, clé absente] ${a} | ${sujet} | ${corps.replace(/\n+/g, " ")}`); return; }
  const r = await fetch("https://api.resend.com/emails", { method: "POST", headers: { Authorization: `Bearer ${RESEND_API_KEY}`, "Content-Type": "application/json" }, body: JSON.stringify({ from: EXPEDITEUR, to: [a], subject: sujet, text: corps }), signal: AbortSignal.timeout(10_000) });
  if (!r.ok) throw new Error(`Resend a répondu ${r.status}`);
}
let avis = 0;
const enFond = (p) => p.catch((e) => console.error("Mail :", e.message));

const signes = "ABCDEFGHJKMNPQRSTUVWXYZ23456789";
const numero = () => { const s = Array.from({ length: 7 }, () => signes[randomInt(signes.length)]).join(""); return `CT-${s.slice(0, 4)}-${s.slice(4)}`; };
const champs = `s.id::text, s.genre, s.outil, s.titre, s.texte, s.publier, s.anonyme, s.nom, s.service, s.jour, s.etat, s.reponse, s.modifiee,
  (select count(*)::int from votes v where v.suggestion = s.id and v.sens = 1) as haut, (select count(*)::int from votes v where v.suggestion = s.id and v.sens = -1) as bas`;

/** Huit heures sans activité ferment la session ; chaque action de l'administrateur (rep donné) les fait repartir de zéro. */
const REPOS = 8 * 3600;
async function session(req, rep) {
  const c = /(?:^|;\s*)ct_gestion=([A-Za-z0-9_-]{43})(?:;|$)/.exec(req.headers.cookie ?? "")?.[1];
  const [s] = c ? await sql("select mail from sessions where empreinte = $1 and expire > now()", [empreinte(c)]) : [];
  // Une adresse retirée de la liste perd son accès tout de suite.
  if (!s || !admins.includes(s.mail)) throw new Refus(401);
  if (rep) { await sql("update sessions set expire = now() + make_interval(secs => $2) where empreinte = $1", [empreinte(c), REPOS]); rep.setHeader("Set-Cookie", biscuit(c, REPOS)); }
  return empreinte(c);
}
const biscuit = (valeur, duree) => `ct_gestion=${valeur}; Path=/api/gestion; Max-Age=${duree}; HttpOnly; Secure; SameSite=Strict`;
const une = async (id) => { const [s] = await sql(`select ${champs}, s.numero from suggestions s where s.id = $1`, [id]); if (!s) throw new Refus(404); return s; };

/* Le direct. Qui est en ligne ne tient qu'en mémoire : un numéro tiré au sort chaque jour par le navigateur, oublié 70 secondes après son dernier signe. */
const presents = new Map(), VIE = 70_000, heure = [], recents = [], enLigne = () => { const t = Date.now(); for (const [k, v] of presents) if (t - v > VIE) presents.delete(k); return presents.size; };
const minute = () => { heure.push({ t: Math.floor(Date.now() / 60_000) * 60_000, n: enLigne() }); if (heure.length > 60) heure.shift(); }; setInterval(minute, 60_000).unref();
let photo = null, prise = 0;
/** Une seule lecture de la base toutes les deux secondes, quel que soit le nombre d'écrans qui regardent. */
function statistiques() {
  if (photo && Date.now() - prise < 2000) return photo; prise = Date.now();
  photo = Promise.all([
    sql("select outil, coalesce(sum(n) filter (where jour = current_date), 0)::int as jour, coalesce(sum(n) filter (where jour > current_date - 7), 0)::int as semaine, sum(n)::int as mois from ouvertures where jour > current_date - 30 group by outil"),
    sql("select g::date as j, coalesce(sum(o.n), 0)::int as n from generate_series(current_date - 29, current_date, interval '1 day') g left join ouvertures o on o.jour = g::date group by g order by g"),
    sql("select outil, sum(n)::int as n, coalesce(sum(n) filter (where jour = current_date), 0)::int as jour from documents group by outil"),
    sql("select (select count(*)::int from suggestions where etat = any($1)) as idees, (select count(*)::int from votes v join suggestions s on s.id = v.suggestion where s.etat = any($1)) as votes, (select count(*)::int from suggestions where etat = 'livree') as livrees, (select min(jour) from documents) as depuis", [publics]), // page publique : seulement ce qui est déjà publié
  ]).then(([usages, jours, documents, [s]]) => ({ usages, jours, documents, ...s })); photo.catch(() => { photo = null; }); return photo;
}
const routes = {
  "GET statistiques": async (req) => { frein(req, "direct", 60_000); return { ...(await statistiques()), enligne: enLigne(), heure, recents, maintenant: Date.now() }; },
  "POST presence": async (req, x) => { frein(req, "presence", 30_000); if (!uuid.test(x.id)) throw new Refus(400); if (presents.has(x.id) || presents.size < 5000) presents.set(x.id, Date.now()); return { enligne: enLigne() }; },
  "POST documents": async (req, x) => { frein(req, "document", 3000); if (!outils.has(x.outil)) throw new Refus(400); await sql("insert into documents (outil) values ($1) on conflict (jour, outil) do update set n = documents.n + 1", [x.outil]); return {}; },
  "GET sante": async () => { await sql("select 1"); return { ok: true }; },
  "GET suggestions": async () => ({ liste: await sql(`select ${champs} from suggestions s where s.etat = any($1) order by s.id desc limit 500`, [publics]) }),
  "POST suggestions": async (req, x) => {
    frein(req, "envoi", 20);
    if (x.piege) return { numero: numero() }; // un robot a rempli le champ caché : on le laisse croire
    if (!["ameliorer", "creer"].includes(x.genre) || typeof x.publier !== "boolean" || typeof x.anonyme !== "boolean") throw new Refus(400);
    const outil = x.genre === "ameliorer" ? x.outil : ""; if (outil !== "" && !outils.has(outil) || (x.genre === "ameliorer" && !outil)) throw new Refus(400);
    const v = [x.genre, outil, texte(x.titre, 5, 80).replace(/\n/g, " "), texte(x.texte, 20, 1500), x.publier, x.anonyme, x.anonyme ? "" : texte(x.nom, 2, 60).replace(/\n/g, " "), x.anonyme ? "" : texte(x.service ?? "", 0, 60).replace(/\n/g, " ")], n = numero();
    await sql("insert into suggestions (numero, genre, outil, titre, texte, publier, anonyme, nom, service) values ($1, $2, $3, $4, $5, $6, $7, $8, $9)", [n, ...v]);
    // Ni le nom, ni le texte ne partent par mail.
    // Un seul avis par quart d'heure : dix demandes d'affilée ne remplissent pas la boîte.
    if (Date.now() - avis > QUART) { avis = Date.now(); for (const a of admins) enFond(mail(a, "Boîte à outils : une demande à relire", `Au moins une nouvelle demande attend votre relecture.\n\n${SITE}/admin`)); }
    return { numero: n };
  },
  "POST suivi": async (req, x) => {
    frein(req, "suivi", 60); if (typeof x.numero !== "string") throw new Refus(400);
    const n = x.numero.toUpperCase().replace(/[^A-Z0-9]/g, "").slice(0, 12), [s] = await sql("select titre, etat, reponse from suggestions where replace(numero, '-', '') = $1", [n]);
    return { trouve: s ?? null };
  },
  "POST votes": async (req, x) => {
    frein(req, "vote", 200); const id = entier(x.id); if (![1, -1, 0].includes(x.sens) || !uuid.test(x.votant)) throw new Refus(400);
    const [s] = await sql("select etat from suggestions where id = $1", [id]); if (!s || !publics.includes(s.etat)) throw new Refus(404); if (!votables.includes(s.etat)) throw new Refus(409);
    if (x.sens) await sql("insert into votes (suggestion, votant, sens) values ($1, $2, $3) on conflict (suggestion, votant) do update set sens = excluded.sens", [id, x.votant, x.sens]);
    else await sql("delete from votes where suggestion = $1 and votant = $2", [id, x.votant]);
    return (await sql("select count(*) filter (where sens = 1)::int as haut, count(*) filter (where sens = -1)::int as bas from votes where suggestion = $1", [id]))[0];
  },
  "POST ouvertures": async (req, x) => { frein(req, "ouverture", 1500); if (!outils.has(x.outil)) throw new Refus(400); await sql("insert into ouvertures (outil) values ($1) on conflict (jour, outil) do update set n = ouvertures.n + 1", [x.outil]); recents.unshift({ outil: x.outil, t: Date.now() }); if (recents.length > 8) recents.pop(); return {}; },

  "POST gestion/code": async (req, x) => {
    frein(req, "code", 8); if (typeof x.mail !== "string") throw new Refus(400);
    const a = x.mail.trim().toLowerCase().slice(0, 200), demande = randomUUID();
    // La réponse est la même pour une adresse inconnue : on ne dit pas qui est administrateur.
    if (admins.includes(a) && (await sql("select count(*)::int as n from codes where mail = $1", [a]))[0].n < 10) {
      const code = String(randomInt(100_000_000)).padStart(8, "0");
      await sql("insert into codes (demande, mail, empreinte, expire) values ($1, $2, $3, now() + interval '10 minutes')", [demande, a, empreinte(demande + code)]);
      enFond(mail(a, `${code.slice(0, 4)} ${code.slice(4)} : votre code Boîte à outils`, `Votre code pour la gestion des suggestions : ${code.slice(0, 4)} ${code.slice(4)}\n\nIl est valable 10 minutes et ne sert qu'une fois. Si vous n'avez rien demandé, ignorez ce message et ne donnez ce code à personne.`));
    }
    return { demande };
  },
  "POST gestion/entrer": async (req, x, rep) => {
    frein(req, "entree", 20); if (!uuid.test(x.demande) || typeof x.code !== "string") throw new Refus(400);
    const [c] = await sql("update codes set essais = essais + 1 where demande = $1 and expire > now() and essais < 5 returning mail, empreinte", [x.demande]);
    if (!c || !timingSafeEqual(Buffer.from(c.empreinte), Buffer.from(empreinte(x.demande + x.code.replace(/\D/g, ""))))) throw new Refus(403);
    if (!(await sql("delete from codes where demande = $1 returning 1", [x.demande])).length) throw new Refus(403); // déjà utilisé
    const jeton = randomBytes(32).toString("base64url");
    await sql("insert into sessions (empreinte, mail, expire) values ($1, $2, now() + make_interval(secs => $3))", [empreinte(jeton), c.mail, REPOS]);
    rep.setHeader("Set-Cookie", biscuit(jeton, REPOS)); return {};
  },
  "POST gestion/sortir": async (req, x, rep) => { await sql("delete from sessions where empreinte = $1", [await session(req)]); rep.setHeader("Set-Cookie", biscuit("", 0)); return {}; },
  /** La page demande combien de secondes il reste (GET), ou signale que quelqu'un travaille (POST). */
  "GET gestion/presence": async (req) => { const [s] = await sql("select ceil(extract(epoch from expire - now()))::int as reste from sessions where empreinte = $1", [await session(req)]); return { reste: s?.reste ?? 0 }; },
  "POST gestion/presence": async (req, x, rep) => { await session(req, rep); return { reste: REPOS }; },
  "GET gestion": async (req, x, rep) => {
    await session(req, rep);
    return { liste: await sql(`select ${champs}, s.numero from suggestions s order by s.id desc limit 1000`), ouvertures: Object.fromEntries((await sql("select outil, sum(n)::int as n from ouvertures where jour > current_date - 30 group by outil")).map((o) => [o.outil, o.n])) };
  },
  "POST gestion/regler": async (req, x, rep) => {
    await session(req, rep); const id = entier(x.id), avant = await une(id), v = { ...avant };
    if (x.etat !== undefined) { if (!etats.includes(x.etat)) throw new Refus(400); v.etat = x.etat; }
    if (publics.includes(v.etat) && !avant.publier) throw new Refus(409); // l'auteur ne veut pas être publié
    if (x.reponse !== undefined) v.reponse = texte(x.reponse, 0, 600);
    if (x.titre !== undefined) v.titre = texte(x.titre, 5, 80).replace(/\n/g, " ");
    if (x.texte !== undefined) v.texte = texte(x.texte, 20, 1500);
    if (x.sansNom === true) { v.nom = ""; v.service = ""; v.anonyme = true; }
    const modifiee = avant.modifiee || v.titre !== avant.titre || v.texte !== avant.texte;
    await sql("update suggestions set etat = $2, reponse = $3, titre = $4, texte = $5, modifiee = $6, nom = $7, service = $8, anonyme = $9 where id = $1", [id, v.etat, v.reponse, v.titre, v.texte, modifiee, v.nom, v.service, v.anonyme]);
    return une(id);
  },
  "POST gestion/supprimer": async (req, x, rep) => { await session(req, rep); await sql("delete from suggestions where id = $1", [entier(x.id)]); return {}; },
};

async function corps(req) {
  if (req.method === "GET") return {};
  // Seules les pages du site peuvent écrire.
  if (req.headers.origin !== SITE || !(req.headers["content-type"] ?? "").startsWith("application/json")) throw new Refus(403);
  const L = []; let n = 0; for await (const m of req) { if ((n += m.length) > 12_000) throw new Refus(413); L.push(m); }
  let x; try { x = JSON.parse(Buffer.concat(L).toString("utf8")); } catch { throw new Refus(400); }
  if (!x || typeof x !== "object" || Array.isArray(x)) throw new Refus(400); return x;
}
const serveur = createServer(async (req, rep) => {
  let code = 200, r;
  try {
    const f = Object.hasOwn(routes, `${req.method} ${req.url.replace(/^\/api\//, "")}`) ? routes[`${req.method} ${req.url.replace(/^\/api\//, "")}`] : null; if (!f) throw new Refus(404);
    r = await f(req, await corps(req), rep);
  } catch (e) { code = e instanceof Refus ? e.code : 500; if (code === 500) console.error("Erreur :", e.code ?? e.name); r = { erreur: code }; if (code === 413) rep.setHeader("Connection", "close"); }
  rep.writeHead(code, { "Content-Type": "application/json; charset=utf-8" }); rep.end(JSON.stringify(r));
});
serveur.requestTimeout = 15_000;

/** Chaque heure : les codes et les sessions finis, et les ouvertures de plus de 24 mois, sont effacés. */
const menage = () => sql("delete from codes where expire < now()").then(() => sql("delete from sessions where expire < now()")).then(() => sql("delete from ouvertures where jour < current_date - interval '24 months'")).then(() => sql("delete from documents where jour < current_date - interval '24 months'")).catch((e) => console.error("Ménage :", e.code ?? e.name));
await base.query(await readFile(new URL("base.sql", import.meta.url), "utf8")); await menage(); minute(); setInterval(menage, 3_600_000).unref();
serveur.listen(Number(PORT), "127.0.0.1", () => console.log(`Service prêt sur le port ${PORT}, ${admins.length} administrateur(s), mails ${RESEND_API_KEY ? "par Resend" : "dans ce journal"}.`));
for (const s of ["SIGTERM", "SIGINT"]) process.on(s, () => serveur.close(() => base.end().then(() => process.exit(0))));
