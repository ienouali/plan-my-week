/** Short random id. Works on plain http too, where crypto.randomUUID is missing. */
export function uid(): string {
  return Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
}
