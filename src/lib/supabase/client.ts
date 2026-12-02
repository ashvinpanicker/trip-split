import { readSavedMe } from '@/hooks/cache';
import { createBrowserClient } from '@supabase/ssr';

export function createClient() {
  return createBrowserClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!
  );
}

type Client = ReturnType<typeof createClient>;

/**
 * The signed-in user, from the session saved on this device (no network round-trip, so pages
 * don't wait on Supabase before loading data; an expired token is refreshed automatically).
 * Security doesn't depend on this: every query is checked by row-level security on the server,
 * and full page loads verify the session in middleware.
 */
/**
 * The signed-in user. With no signal (or a login token that can't refresh in time) this
 * falls back to who was signed in on this phone, so the app stays usable and writes queue up.
 */
export async function getAuthUser(supabase: Client): Promise<{ id: string } | null> {
  const saved = () => readSavedMe<{ id: string }>();
  if (typeof navigator !== 'undefined' && !navigator.onLine) return saved();
  const session = await Promise.race([
    supabase.auth.getSession().then(({ data }) => data.session ?? null).catch(() => null),
    new Promise<'slow'>((r) => setTimeout(() => r('slow'), 5000)),
  ]);
  if (session === 'slow') return saved();
  return session?.user ?? null;
}
