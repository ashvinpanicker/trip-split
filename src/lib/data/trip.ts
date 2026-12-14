import type { SupabaseClient } from '@supabase/supabase-js';
import type { Expense, Group, SettlementRecord } from '@/types';

/**
 * Network reads that give up instead of hanging: no signal → null at once,
 * patchy signal or a login token that can't refresh → null after a few seconds.
 * Callers keep what's saved on the phone.
 */
export async function quick<T>(read: () => PromiseLike<T>, ms = 8000): Promise<T | null> {
  if (typeof navigator !== 'undefined' && !navigator.onLine) return null;
  return Promise.race([
    Promise.resolve(read()).catch(() => null),
    new Promise<null>((r) => setTimeout(() => r(null), ms)),
  ]);
}

/** My trips (newest joined first), with people and bill counts for the list. */
export async function fetchMyGroups(supabase: SupabaseClient, userId: string): Promise<Group[] | null> {
  const res = await quick(() => supabase
    .from('group_members')
    .select(`
      group:groups (
        id, name, description, created_by, invite_code, currency, kind, track_only, archived_at, created_at, updated_at,
        member_count:group_members(count),
        pending:pending_members(claimed_by),
        expenses(count)
      )
    `)
    .eq('user_id', userId)
    .order('joined_at', { ascending: false }));
  if (!res || res.error || !res.data) return null;
  return res.data
    .map((d: { group: unknown }) => d.group as any)
    .filter(Boolean)
    .map((g: any) => ({
      ...g,
      // Everyone on the trip, including people added by name who haven't joined yet
      member_count: (g.member_count?.[0]?.count ?? 0) + (g.pending ?? []).filter((p: { claimed_by: string | null }) => !p.claimed_by).length,
      total_expenses: g.expenses?.[0]?.count ?? 0,
    })) as Group[];
}

/**
 * The reads behind a trip page. Each returns null when the read fails (no signal),
 * so callers keep what's saved on the phone instead of replacing it with nothing.
 */
export async function fetchGroup(supabase: SupabaseClient, groupId: string): Promise<Group | null> {
  const res = await quick(() => Promise.all([
    supabase.from('groups')
      .select('*, members:group_members(*, profile:profiles(id, email, full_name, avatar_url, upi_id, pay_methods))')
      .eq('id', groupId).single(),
    supabase.from('pending_members').select('*').eq('group_id', groupId),
  ]));
  if (!res) return null;
  const [{ data, error }, { data: pending }] = res;
  return error || !data ? null : ({ ...data, pending_members: pending ?? [] } as Group);
}

export const EXPENSE_SELECT = `
  *,
  payer:profiles!expenses_paid_by_fkey(id, email, full_name, avatar_url, upi_id),
  payer_pending:pending_members!expenses_paid_by_pending_fkey(id, name),
  participants:expense_participants(
    id, user_id, pending_member_id, share_amount, share_percentage,
    profile:profiles(id, email, full_name, avatar_url),
    pending_member:pending_members(id, name)
  )`;

export async function fetchExpenses(supabase: SupabaseClient, groupId: string): Promise<Expense[] | null> {
  const res = await quick(() => supabase.from('expenses').select(EXPENSE_SELECT)
    .eq('group_id', groupId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false }));
  return !res || res.error ? null : ((res.data ?? []) as Expense[]);
}

export async function fetchPayments(supabase: SupabaseClient, groupId: string): Promise<SettlementRecord[] | null> {
  const res = await quick(() => supabase.from('settlements').select('*')
    .eq('group_id', groupId)
    .order('date', { ascending: false })
    .order('created_at', { ascending: false }));
  return !res || res.error ? null : ((res.data ?? []) as SettlementRecord[]);
}
