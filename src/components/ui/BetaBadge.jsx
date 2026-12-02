import React from 'react';
import { useTranslation } from 'react-i18next';

/**
 * Distintivo "Beta".
 *
 * NO depende de `BETA_GATE_ENABLED`: que el acceso sea libre no significa que el
 * producto haya dejado de estar en beta, y eso es justo lo que hay que decirle a
 * alguien que va a meter aquí sus datos financieros. El flag gobierna la PUERTA;
 * este distintivo gobierna la EXPECTATIVA.
 *
 * Ámbar a propósito: el azul es el color de marca y se leería como un adorno.
 */
const TONES = {
  // Sigue el tema de la app (clase `dark` en el html).
  auto: 'border-amber-300/70 bg-amber-100 text-amber-700 dark:border-amber-500/30 dark:bg-amber-500/15 dark:text-amber-400',
  // Los dos tonos FIJOS son para superficies que NO siguen el tema, como la
  // landing: ahí `auto` se pintaría según el tema guardado del visitante sobre
  // un fondo que no cambia, así que la mitad de las veces saldría al revés.
  // La landing usa `light` desde que va en papel claro; `dark` sigue aquí para
  // cualquier superficie de fondo oscuro fijo (una sección negra, un hero de
  // campaña) — es la razón de que el tono sea un prop y no una deducción.
  light: 'border-amber-300/70 bg-amber-100 text-amber-700',
  dark: 'border-amber-500/30 bg-amber-500/15 text-amber-400',
};

export function BetaBadge({ tone = 'auto', className = '' }) {
  const { t } = useTranslation();

  return (
    <span
      title={t('beta_badge.tooltip')}
      className={`inline-flex items-center rounded-md border px-1.5 py-0.5 text-[10px] font-bold uppercase leading-none tracking-wider ${TONES[tone] ?? TONES.auto} ${className}`}
    >
      {t('beta_badge.label')}
    </span>
  );
}

export default BetaBadge;
