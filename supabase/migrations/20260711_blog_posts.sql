-- Blog / changelog: articles written from the admin dashboard, published on
-- the public site (/blog), optionally pushed to every user as a notification.

CREATE TABLE IF NOT EXISTS blog_posts (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text UNIQUE NOT NULL,
  title text NOT NULL,
  excerpt text,
  content text NOT NULL,            -- markdown subset (##, ###, -, **bold**)
  published boolean NOT NULL DEFAULT false,
  notified_at timestamptz,          -- set when the "notify all users" push ran
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE blog_posts ENABLE ROW LEVEL SECURITY;

-- Anyone (anonymous landing visitors included) can read PUBLISHED posts.
-- No INSERT/UPDATE/DELETE policies on purpose: writes go only through the
-- admin API (service role bypasses RLS).
DROP POLICY IF EXISTS blog_posts_public_read ON blog_posts;
CREATE POLICY blog_posts_public_read ON blog_posts
  FOR SELECT USING (published = true);

-- Notifications can now deep-link (e.g. /blog/<slug>); type distinguishes
-- blog pushes from monitor alerts in the icon config.
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS link text;
ALTER TABLE notifications ADD COLUMN IF NOT EXISTS type text;

-- Seed: first changelog article (July 2026 fixes)
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'mejoras-julio-2026',
  'Mejoras de julio: ajustes, distribución y Wallet Map',
  'Ronda de correcciones y mejoras: preferencias de email que ahora se guardan bien, el gráfico de distribución pulido y un Wallet Map que por fin funciona en el móvil.',
  E'Esta semana hemos dedicado tiempo a pulir detalles que nos habíais reportado. Esto es todo lo que ha cambiado.\n\n## Ajustes: los informes globales se guardan correctamente\n\nAl activar los checks de la sección **Informes globales (todas las carteras)** en Ajustes, la preferencia no se guardaba y aparecía siempre desmarcada. Ya está corregido: tu elección se conserva entre sesiones.\n\nTambién hemos simplificado la sección quitando la opción de alertas de vigilancia, que quedaba redundante con el informe semanal.\n\n## Gráfico de distribución (el "quesito")\n\n- Arreglado el popup que a veces se quedaba abierto al pasar el ratón rápido por encima del gráfico.\n- Al ampliar el widget ahora se muestran **todos los activos** de la leyenda, en varias columnas, en lugar del resumen "+N más".\n- En la pestaña Posiciones, la vista ampliada incluye la cartera completa, no solo las 8 posiciones principales.\n\n## Wallet Map\n\n- Corregido un fallo por el que el mapa **no se veía en el móvil** (la tarjeta aparecía vacía, solo con la cabecera).\n- Los fondos indexados y de inversión ahora muestran su **nombre completo** en lugar del ISIN o del símbolo de bolsa (por ejemplo, "Fidelity MSCI Japan Index Fund" en vez de FEPA.MU).\n- En escritorio el mapa recupera su altura completa de diseño.\n\n## Y ahora, este blog\n\nEstrenamos esta sección para contaros cada mejora que llega a Trazza. Cuando publiquemos novedades importantes, podrás recibirlas también como notificación dentro de la app.\n\nSi encuentras algún problema o tienes una sugerencia, escríbenos desde la página de contacto. Cada informe nos ayuda a mejorar.',
  true
)
ON CONFLICT (slug) DO NOTHING;
