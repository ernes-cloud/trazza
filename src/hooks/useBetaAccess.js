import { useState, useEffect } from 'react';
import { supabase } from '@/lib/customSupabaseClient';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { BETA_GATE_ENABLED } from '@/lib/featureFlags';

/**
 * Returns the current user's private-beta access status.
 *
 * status  – 'approved' | 'pending' | 'rejected' | null (no row yet)
 * loading – true while fetching
 *
 * Demo mode is always 'approved' (fake session, no DB row). Reads beta_access,
 * which RLS scopes to the current user.
 */
export function useBetaAccess() {
  const { user, isDemoMode } = useSupabaseAuth();
  const [status, setStatus]   = useState(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    // Beta ABIERTA: no hay puerta que consultar. Saltarse esta lectura quita un
    // viaje a la BD que BLOQUEA el primer render de /app, porque ProtectedRoute
    // espera a `betaLoading` antes de pintar nada.
    if (!BETA_GATE_ENABLED) { setStatus(null); setLoading(false); return; }
    if (isDemoMode) { setStatus('approved'); setLoading(false); return; }
    if (!user?.id)  { setStatus(null); setLoading(false); return; }

    let cancelled = false;
    setLoading(true);
    supabase
      .from('beta_access')
      .select('status')
      .eq('user_id', user.id)
      .maybeSingle()
      .then(({ data }) => {
        if (cancelled) return;
        setStatus(data?.status ?? null);
        setLoading(false);
      });

    return () => { cancelled = true; };
  }, [user?.id, isDemoMode]);

  return { status, loading };
}
