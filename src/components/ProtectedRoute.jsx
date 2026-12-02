import React from 'react';
import { Navigate } from 'react-router-dom';
import { useSupabaseAuth } from '@/contexts/SupabaseAuthContext';
import { useBetaAccess } from '@/hooks/useBetaAccess';
import { useUserPlan } from '@/hooks/useUserPlan';
import { shouldBlockForBeta } from '@/lib/betaGate';
import BetaPending from '@/components/BetaPending';

const ProtectedRoute = ({ children }) => {
  const { user, loading, isDemoMode } = useSupabaseAuth();
  const { status, loading: betaLoading } = useBetaAccess();
  const { isAdmin, loading: planLoading } = useUserPlan();

  if (loading || betaLoading || planLoading) {
    return (
      <div className="min-h-screen flex items-center justify-center bg-slate-50 dark:bg-slate-900">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-blue-600"></div>
      </div>
    );
  }

  if (!user) {
    return <Navigate to="/" replace />;
  }

  // La decisión vive en lib/betaGate: pura y testeada, con antibloqueo para
  // demo y admin. Con BETA_GATE_ENABLED en false devuelve siempre false, así
  // que cualquiera que se registre entra directo (beta ABIERTA).
  if (shouldBlockForBeta({ isDemoMode, isAdmin, status })) {
    return <BetaPending status={status} />;
  }

  return children;
};

export default ProtectedRoute;
