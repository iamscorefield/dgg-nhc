import { supabaseAdmin } from '@/lib/supabaseAdmin';

export type AppRole = 'admin' | 'entrepreneur' | 'intern';

export interface AuthedCaller {
  userId: string;
  email: string | null;
  role: AppRole;
}

/**
 * Resolves the caller of an API route from the `Authorization: Bearer <access_token>`
 * header that `authFetch` (src/lib/authFetch.ts) attaches on the client.
 *
 * The role is read from `profiles` with the service-role client, never from
 * user_metadata, because users can edit their own metadata.
 * Returns null when the token is missing, invalid or has no profile.
 */
export async function getCaller(req: Request): Promise<AuthedCaller | null> {
  const header = req.headers.get('authorization') || '';
  const token = header.toLowerCase().startsWith('bearer ') ? header.slice(7).trim() : '';
  if (!token) return null;

  const { data, error } = await supabaseAdmin.auth.getUser(token);
  if (error || !data.user) return null;

  const { data: profile } = await supabaseAdmin
    .from('profiles')
    .select('role')
    .eq('id', data.user.id)
    .maybeSingle();

  if (!profile?.role) return null;

  return { userId: data.user.id, email: data.user.email ?? null, role: profile.role as AppRole };
}

/** Referral handles and NHC IDs: letters, digits and hyphens only. */
export function isSafeHandle(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9-]{1,80}$/.test(value);
}
