const DEFAULT_ADMIN_PATH = '/mr-ops-7k9x2v';

function normalizeAdminPath(raw: string | undefined): string {
  const trimmed = (raw || '').trim();
  if (!trimmed) return DEFAULT_ADMIN_PATH;
  const withLeading = trimmed.startsWith('/') ? trimmed : `/${trimmed}`;
  const cleaned = withLeading.replace(/\/+$/, '');
  if (!cleaned || cleaned === '/') {
    return DEFAULT_ADMIN_PATH;
  }
  return cleaned;
}

export const ADMIN_PATH: string = normalizeAdminPath(
  import.meta.env.VITE_ADMIN_PATH as string | undefined,
);

export function isAdminPathname(pathname: string): boolean {
  const p = pathname.toLowerCase();
  const base = ADMIN_PATH.toLowerCase();
  return p === base || p.startsWith(`${base}/`);
}
