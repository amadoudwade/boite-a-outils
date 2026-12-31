/* Heures de prière, calculées sur l'appareil à partir de la position du soleil. Aucune connexion nécessaire. */
export type Ville = { nom: string; lat: number; lon: number; tz: string; sn?: boolean };
const s = (nom: string, lat: number, lon: number): Ville => ({ nom, lat, lon, tz: "Africa/Dakar", sn: true }), d = (nom: string, lat: number, lon: number, tz: string): Ville => ({ nom, lat, lon, tz });
export const villes: Ville[] = [s("Dakar", 14.6937, -17.4441), s("Pikine", 14.7549, -17.3943), s("Rufisque", 14.7158, -17.273), s("Thiès", 14.791, -16.9359), s("Mbour", 14.422, -16.9636), s("Tivaouane", 14.9516, -16.8128), s("Touba", 14.8667, -15.8833), s("Mbacké", 14.7903, -15.9083), s("Diourbel", 14.655, -16.2314), s("Bambey", 14.6985, -16.4574), s("Louga", 15.6187, -16.2244), s("Saint-Louis", 16.0179, -16.4896), s("Richard-Toll", 16.4625, -15.7008), s("Podor", 16.6518, -14.9592), s("Matam", 15.6559, -13.2554), s("Fatick", 14.339, -16.4111), s("Kaolack", 14.1652, -16.0758), s("Kaffrine", 14.1059, -15.5508), s("Tambacounda", 13.7707, -13.6673), s("Kédougou", 12.5556, -12.1747), s("Kolda", 12.8983, -14.9412), s("Vélingara", 13.1472, -14.1169), s("Sédhiou", 12.7081, -15.5569), s("Bignona", 12.8103, -16.2264), s("Ziguinchor", 12.568, -16.2733),
  d("Abidjan", 5.36, -4.0083, "Africa/Abidjan"), d("Bamako", 12.6392, -8.0029, "Africa/Bamako"), d("Banjul", 13.4549, -16.579, "Africa/Banjul"), d("Bruxelles", 50.8503, 4.3517, "Europe/Brussels"), d("Casablanca", 33.5731, -7.5898, "Africa/Casablanca"), d("Conakry", 9.6412, -13.5784, "Africa/Conakry"), d("Libreville", 0.4162, 9.4673, "Africa/Libreville"), d("Madrid", 40.4168, -3.7038, "Europe/Madrid"), d("Marseille", 43.2965, 5.3698, "Europe/Paris"), d("Milan", 45.4642, 9.19, "Europe/Rome"), d("Montréal", 45.5019, -73.5674, "America/Toronto"), d("New York", 40.7128, -74.006, "America/New_York"), d("Nouakchott", 18.0735, -15.9582, "Africa/Nouakchott"), d("Paris", 48.8566, 2.3522, "Europe/Paris")];
export type Methode = "mwl" | "egypte" | "isna";
export const angles: Record<Methode, [number, number]> = { mwl: [18, 17], egypte: [19.5, 17.5], isna: [15, 15] };
export const cles = ["fajr", "lever", "dohr", "asr", "maghrib", "isha"] as const;
export type Cle = (typeof cles)[number];
export type Horaires = Record<Cle, Date>;

const R = Math.PI / 180, sin = (x: number) => Math.sin(x * R), cos = (x: number) => Math.cos(x * R), tan = (x: number) => Math.tan(x * R), mod = (x: number, m: number) => ((x % m) + m) % m;
/** Déclinaison du soleil, et équation du temps en heures, pour un jour julien. */
function soleil(jj: number) { const D = jj - 2451545, g = mod(357.529 + 0.98560028 * D, 360), q = mod(280.459 + 0.98564736 * D, 360), L = mod(q + 1.915 * sin(g) + 0.02 * sin(2 * g), 360), e = 23.439 - 0.00000036 * D, ra = mod(Math.atan2(cos(e) * sin(L), cos(L)) / R / 15, 24); let eq = q / 15 - ra; if (eq > 12) eq -= 24; if (eq < -12) eq += 24; return { dec: Math.asin(sin(e) * sin(L)) / R, eq }; }
/** Les six heures d'un jour civil (année, mois de 1 à 12, jour), en temps universel, arrondies à la minute. */
export function horaires(a: number, m: number, j: number, v: { lat: number; lon: number }, methode: Methode = "mwl"): Horaires {
  const j0 = Date.UTC(a, m - 1, j), jj = j0 / 864e5 + 2440587.5, [af, ai] = angles[methode];
  const midi = (t: number) => 12 - soleil(jj + t / 24).eq - v.lon / 15;
  const angle = (alt: number, t: number) => { const { dec } = soleil(jj + t / 24), c = (sin(alt) - sin(v.lat) * sin(dec)) / (cos(v.lat) * cos(dec)); return c < -1 || c > 1 ? NaN : Math.acos(c) / R / 15; };
  const trouve = (alt: (t: number) => number, cote: 1 | -1, t0: number) => { let t = t0; for (let i = 0; i < 4; i++) { const h = angle(alt(t), t); if (Number.isNaN(h)) return NaN; t = midi(t) + cote * h; } return t; };
  let dohr = 12 - v.lon / 15; for (let i = 0; i < 3; i++) dohr = midi(dohr);
  const lever = trouve(() => -0.833, -1, dohr - 6), coucher = trouve(() => -0.833, 1, dohr + 6), asr = trouve((t) => { const { dec } = soleil(jj + t / 24); return Math.atan(1 / (1 + tan(Math.abs(v.lat - dec)))) / R; }, 1, dohr + 3);
  let fajr = trouve(() => -af, -1, dohr - 7), isha = trouve(() => -ai, 1, dohr + 7);
  // Loin de l'équateur, l'été, la nuit n'est jamais assez noire : on prend alors une part de la nuit proportionnelle à l'angle.
  const nuit = 24 - (coucher - lever); if (Number.isNaN(fajr) || lever - fajr > (nuit * af) / 60) fajr = lever - (nuit * af) / 60; if (Number.isNaN(isha) || isha - coucher > (nuit * ai) / 60) isha = coucher + (nuit * ai) / 60;
  const h = (t: number) => new Date(j0 + Math.round(t * 60) * 6e4); return { fajr: h(fajr), lever: h(lever), dohr: h(dohr), asr: h(asr), maghrib: h(coucher), isha: h(isha) };
}
/** Le jour civil qu'il est dans un fuseau donné. */
export const jourDe = (q: Date, tz: string) => { const p = Object.fromEntries(new Intl.DateTimeFormat("en-GB", { timeZone: tz, year: "numeric", month: "numeric", day: "numeric" }).formatToParts(q).map((x) => [x.type, x.value])); return { a: +p.year, m: +p.month, j: +p.day }; };
/** Direction de La Mecque, en degrés depuis le nord, dans le sens des aiguilles d'une montre. */
export const qibla = (v: { lat: number; lon: number }) => { const f = 21.4225, g = 39.8262 - v.lon; return mod(Math.atan2(sin(g), cos(v.lat) * tan(f) - sin(v.lat) * cos(g)) / R, 360); };
