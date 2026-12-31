export type Langue = "fr" | "en";
export type L = Record<Langue, string>;
export const l = (fr: string, en: string): L => ({ fr, en });
