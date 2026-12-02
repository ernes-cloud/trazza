import { useEffect } from 'react';
import { useLocation } from 'react-router-dom';
import { notePublicPage } from '@/lib/signupSource';

/**
 * Anota en MEMORIA la última página pública vista, para saber qué llevó a
 * alguien a registrarse (lib/signupSource.js). No guarda nada en el navegador.
 */
export default function SignupSourceTracker() {
  const { pathname } = useLocation();
  useEffect(() => { notePublicPage(pathname); }, [pathname]);
  return null;
}
