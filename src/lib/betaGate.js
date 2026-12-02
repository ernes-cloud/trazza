import { BETA_GATE_ENABLED } from './featureFlags';

/**
 * ¿Hay que retener a este usuario en la puerta de la beta?
 *
 * Vive fuera del componente para poder probarse: el proyecto no tiene testing
 * DOM, así que la lógica de los componentes se extrae a funciones puras (misma
 * regla que `positionRowMetrics` o `processedImportData`). Y lo que se decide
 * aquí es un control de ACCESO, que es exactamente lo que no conviene dejar sin
 * test.
 *
 * `gateEnabled` es un parámetro y no una lectura directa del flag para que los
 * tests puedan fijar LOS DOS caminos —abierto y cerrado— sin tocar el módulo.
 */
export function shouldBlockForBeta({ gateEnabled = BETA_GATE_ENABLED, isDemoMode, isAdmin, status }) {
  if (!gateEnabled) return false;
  // Antibloqueo: el modo demo no tiene fila en la BD y el admin es quien tiene
  // que poder entrar a aprobar a los demás. Si estos dos pasaran por la puerta,
  // un fallo de la consulta dejaría el producto sin nadie dentro.
  if (isDemoMode || isAdmin) return false;
  return status !== 'approved';
}
