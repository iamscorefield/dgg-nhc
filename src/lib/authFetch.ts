import { supabase } from '@/lib/supabaseClient';

/**
 * fetch() for our own protected API routes: attaches the signed-in user's
 * Supabase access token so the route can verify who is calling.
 */
export async function authFetch(input: string, init: RequestInit = {}): Promise<Response> {
  const { data } = await supabase.auth.getSession();
  const headers = new Headers(init.headers);
  if (data.session?.access_token) {
    headers.set('Authorization', `Bearer ${data.session.access_token}`);
  }
  return fetch(input, { ...init, headers });
}
