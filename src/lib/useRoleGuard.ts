'use client';

import { useEffect, useState } from 'react';
import { useRouter } from 'next/navigation';
import { supabase } from '@/lib/supabaseClient';

type Role = 'admin' | 'entrepreneur' | 'intern';

const HOME_BY_ROLE: Record<Role, string> = {
  admin: '/admin',
  entrepreneur: '/startup',
  intern: '/intern',
};

/**
 * Client-side gate for a portal layout. Sends signed-out users to the sign-in
 * page and users with another role to their own portal. Returns true once the
 * current user may see the portal.
 *
 * This is a UX gate only: the browser can be bypassed, so data access must
 * also be enforced by Row Level Security in the database.
 */
export function useRoleGuard(allowed: Role): boolean {
  const router = useRouter();
  const [authorized, setAuthorized] = useState(false);

  useEffect(() => {
    let cancelled = false;

    async function check() {
      const { data: authData } = await supabase.auth.getUser();
      const user = authData?.user;
      if (!user) {
        if (!cancelled) router.replace('/');
        return;
      }

      const { data: profile } = await supabase
        .from('profiles')
        .select('role, status')
        .eq('id', user.id)
        .maybeSingle();

      if (cancelled) return;

      const role = profile?.role as Role | undefined;
      if (!role || !(role in HOME_BY_ROLE)) {
        await supabase.auth.signOut();
        router.replace('/');
        return;
      }

      // Startups awaiting their assessment call are held at the sign-in screen.
      if (role === 'entrepreneur' && profile?.status === 'pending_assessment') {
        router.replace('/');
        return;
      }

      if (role !== allowed) {
        router.replace(HOME_BY_ROLE[role]);
        return;
      }

      setAuthorized(true);
    }

    check();

    const { data: sub } = supabase.auth.onAuthStateChange((event) => {
      if (event === 'SIGNED_OUT') {
        setAuthorized(false);
        router.replace('/');
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
    };
  }, [allowed, router]);

  return authorized;
}
