import { describe, it, expect, beforeAll, vi } from 'vitest';
import React from 'react';
import { renderToStaticMarkup } from 'react-dom/server';
import { MemoryRouter } from 'react-router-dom';
import i18next from 'i18next';
import { initReactI18next } from 'react-i18next';
import { loadMergedLocale } from '@/i18n/loadMergedLocale.js';

const es = loadMergedLocale('es');

/**
 * ADMIN-USERS-TIMEOUT · E18: la página no puede quedar en blanco esperando a
 * /api/admin/stats. Hoy la puerta es `planLoading || (!stats && statsLoad)` y
 * devuelve solo el spinner. Se renderiza con `stats` en null y `statsLoad` en
 * true (estado inicial) y el admin ya cargado.
 */

vi.mock('@/hooks/useUserPlan', () => ({ useUserPlan: () => ({ isAdmin: true, loading: false }) }));
vi.mock('@/components/ui/use-toast', () => ({ useToast: () => ({ toast: () => {} }) }));
vi.mock('@/components/admin/FunnelPanel', () => ({ default: () => <div data-panel="funnel" /> }));
vi.mock('@/components/admin/SystemPanels', () => ({
  HealthPanel: () => null,
  ImportHealthPanel: () => null,
  EnvironmentPanel: () => null,
}));
vi.mock('@/components/admin/BlogTab', () => ({ BlogTab: () => null }));
vi.mock('@/components/admin/LogConsole', () => ({ LogConsole: () => null }));

const { default: AdminDashboard } = await import('./AdminDashboard.jsx');

beforeAll(async () => {
  await i18next.use(initReactI18next).init({ lng: 'es', resources: { es: { translation: es } } });
});

describe('AdminDashboard con stats en carga', () => {
  it('E18: pinta cabecera y pestañas, y solo las tarjetas muestran skeleton (sin spinner de página)', () => {
    const html = renderToStaticMarkup(
      <MemoryRouter><AdminDashboard /></MemoryRouter>,
    );

    expect(html).toContain(es.admin.title);
    expect(html).toContain(es.admin.tab_overview);
    expect(html).toContain(es.admin.tab_users);
    expect(html).toContain('animate-pulse'); // skeleton de las tarjetas
    expect(html).not.toContain(es.admin.loading); // nada de spinner de página completa
  });
});
