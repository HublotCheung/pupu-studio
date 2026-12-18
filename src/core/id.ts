/* Hublot_Cheung */
let counter = 0;

/** Short unique id with an optional prefix. Deterministic enough for local projects. */
export function makeId(prefix: string): string {
  counter += 1;
  const rand = Math.random().toString(36).slice(2, 8);
  return `${prefix}_${Date.now().toString(36)}${counter.toString(36)}${rand}`;
}
