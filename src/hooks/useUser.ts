'use client';

import { useEffect, useState } from 'react';
import { useCachedState, hasCached, readSavedMe, saveMe } from './cache';
import { createClient, getAuthUser } from '@/lib/supabase/client';
import { quick } from '@/lib/data/trip';
import type { Profile } from '@/types';

export function useUser() {
  const [user, setUser] = useCachedState<Profile | null>('user', null);
  const [loading, setLoading] = useState(!hasCached('user'));
  const supabase = createClient();

  useEffect(() => {
    // Show the saved profile right away (after hydration), then refresh it
    if (!hasCached('user')) {
      const saved = readSavedMe<Profile>();
      if (saved) { setUser(saved); setLoading(false); }
    }
    async function load() {
      const authUser = await getAuthUser(supabase);
      if (!authUser) {
        setLoading(false);
        // Session gone (e.g. expired): go sign in again, then come back here.
        // Saved trips stay on the phone (sign-out is what clears them), so a flaky refresh can't wipe them.
        if (navigator.onLine) location.assign(`/login?next=${encodeURIComponent(location.pathname)}`);
        return;
      }

      const res = await quick(() => supabase.from('profiles').select('*').eq('id', authUser.id).single());
      // No signal: keep the saved profile. (Saving "no one" here used to wipe everything stored on the phone.)
      if (res?.data) { setUser(res.data); saveMe(res.data); }
      setLoading(false);
    }
    load();
  }, []);

  return { user, loading };
}
