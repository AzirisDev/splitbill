/** "12 500,50" -> 12500.5 (spaces and comma decimals, as people type them). */
export const toNum = (v: string) => Number(v.replace(/\s/g, "").replace(",", "."));
