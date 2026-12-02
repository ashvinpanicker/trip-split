'use client';

import { fetchGroup, fetchMyGroups } from '@/lib/data/trip';
import { useEffect, useState, useCallback } from 'react';
import { createClient, getAuthUser } from '@/lib/supabase/client';
import type { Group } from '@/types';
import { useCachedState, hasCached, useRefreshOn } from './cache';

export function useGroups() {
  const [groups, setGroups] = useCachedState<Group[]>('groups', []);
  const [loading, setLoading] = useState(!hasCached('groups'));
  const supabase = createClient();

  const load = useCallback(async () => {
    if (!hasCached('groups')) setLoading(true);
    const user = await getAuthUser(supabase);
    if (!user) { setLoading(false); return; }

    const fresh = await fetchMyGroups(supabase, user.id);
    if (fresh) setGroups(fresh); // offline: keep what's saved
    setLoading(false);
  }, []);
  useRefreshOn(load);

  useEffect(() => { load(); }, [load]);

  return { groups, loading, refetch: load };
}

export function useGroup(groupId: string) {
  const [group, setGroup] = useCachedState<Group | null>(`group:${groupId}`, null);
  const [loading, setLoading] = useState(!hasCached(`group:${groupId}`));
  const supabase = createClient();

  const load = useCallback(async () => {
    if (!hasCached(`group:${groupId}`)) setLoading(true);

    const fresh = await fetchGroup(supabase, groupId);
    if (fresh) setGroup(fresh); // offline: keep what's saved
    setLoading(false);
  }, [groupId]);
  useRefreshOn(load);

  useEffect(() => { load(); }, [load]);

  return { group, loading, refetch: load };
}
