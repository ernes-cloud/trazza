import { useUserPreferences } from '@/contexts/UserPreferencesContext';

/**
 * Plan del usuario y sus derivados, leídos de la fila de preferencias compartida
 * (UserPreferencesContext) en vez de una consulta propia.
 *
 * plan      – 'free' | 'premium' | 'admin'
 * isAdmin   – plan === 'admin'
 * isPremium – plan === 'premium' || plan === 'admin'
 * loading   – true mientras se cargan las preferencias
 */
export function useUserPlan() {
  const { preferences, loading } = useUserPreferences();
  const plan = preferences?.plan || 'free';
  return {
    plan,
    loading,
    isAdmin:   plan === 'admin',
    isPremium: plan === 'premium' || plan === 'admin',
  };
}
