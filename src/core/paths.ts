/* Hublot_Cheung */
/** Resolve the configured app base path (GitHub Pages sub-path aware). */
export function appBase(): string {
  const env = (import.meta as unknown as { env?: { BASE_URL?: string } }).env;
  const base = env?.BASE_URL ?? '/';
  return base.endsWith('/') ? base : `${base}/`;
}

export function appUrl(path: string): string {
  if (/^(https?:|blob:|data:)/.test(path)) return path;
  return `${appBase()}${path.replace(/^\/+/, '')}`;
}
