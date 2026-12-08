'use client';

import { usePathname, useRouter, useSearchParams } from 'next/navigation';

/**
 * A list's page and filters live in the URL (?page=2&status=PENDING), so the back
 * button, a reload and a shared link all show the same list. Changing a filter goes
 * back to page 1. Pages that use this must sit inside <Suspense>.
 */
export function useListParams() {
  const params = useSearchParams();
  const router = useRouter();
  const pathname = usePathname();

  const page = Math.max(1, Math.floor(Number(params.get('page'))) || 1);
  const get = (key: string) => params.get(key) || undefined;

  function set(patch: Record<string, string | number | undefined>) {
    const next = new URLSearchParams(params);
    for (const [key, value] of Object.entries(patch)) {
      if (value === undefined || value === '') next.delete(key);
      else next.set(key, String(value));
    }
    if (!('page' in patch)) next.delete('page');
    const text = next.toString();
    router.replace(text ? `${pathname}?${text}` : pathname, { scroll: false });
  }

  return { page, get, set };
}
