-- Metadatos de los borradores del blog: título y descripción dentro del corte
-- de Google. NO publica nada y no toca artículos ya publicados.
--
-- Por qué: en el blog, `title` se publica como `<title>` con el sufijo
-- « — Trazza» (10 caracteres) y también es el `h1` y el texto de la tarjeta;
-- `excerpt` es la `meta description` y la descripción de la tarjeta. Los
-- borradores traían títulos de 73–91 caracteres y descripciones de 171–267:
-- Google corta sobre 60 y 155–160, así que se perdía el gancho.
--
-- Regla aplicada: título ≤ 50 caracteres (50 + 10 = 60 con el sufijo) y
-- descripción ≤ 145. Se conserva la palabra clave al principio de cada título.
--
-- Afecta solo a `published = false`: si un artículo se publica antes de aplicar
-- esta migración, no se le cambia el texto en producción. Se puede reejecutar.
--
-- Revisión humana pendiente: el título es también el `h1` visible, así que
-- Ernes debe leer la nueva redacción antes de aplicarla.

BEGIN;

UPDATE blog_posts SET
  title = 'Compensar pérdidas en la Renta: el 25 % y 4 años',
  excerpt = 'Las pérdidas restan en la Renta con reglas: primero entre ventas, contra dividendos solo hasta el 25 % y lo que sobra se arrastra cuatro años.',
  updated_at = now()
WHERE slug = 'compensar-perdidas-ganancias-renta' AND published = false;

UPDATE blog_posts SET
  title = 'Modelo 720 y 721 con un broker extranjero',
  excerpt = 'Si tienes acciones, efectivo o cripto fuera de España, puede que debas presentar el 720 o el 721 entre enero y marzo. Umbrales y plazos.',
  updated_at = now()
WHERE slug = 'modelo-720-721-broker-extranjero' AND published = false;

UPDATE blog_posts SET
  title = 'Regla de dos meses: cuándo no cuenta la pérdida',
  excerpt = 'Vendes con pérdidas, recompras el mismo valor en dos meses y esa pérdida no cuenta. Qué dice la norma, con ejemplo, y cuándo la recuperas.',
  updated_at = now()
WHERE slug = 'regla-dos-meses-perdidas-acciones' AND published = false;

UPDATE blog_posts SET
  title = 'Dividendos por país: retención y qué recuperas',
  excerpt = 'Dividendos de EE. UU., Alemania, Francia o Suiza tributan dos veces. Cuánto retiene cada país, qué deduce Hacienda y qué hay que reclamar fuera.',
  updated_at = now()
WHERE slug = 'retencion-dividendos-por-pais-doble-imposicion' AND published = false;

UPDATE blog_posts SET
  title = 'ETF en la Renta: venta y por qué no se traspasa',
  excerpt = 'Un ETF y un fondo pueden seguir el mismo índice y tributar distinto: dónde va la venta y por qué cambiar de ETF obliga a pasar por Hacienda.',
  updated_at = now()
WHERE slug = 'como-declarar-etf-renta' AND published = false;

UPDATE blog_posts SET
  title = 'Fondos de inversión y traspasos en la Renta',
  excerpt = 'Cuándo tributa un fondo, cómo funciona el diferimiento al traspasar, el FIFO tras varios traspasos y qué revisar en el borrador.',
  updated_at = now()
WHERE slug = 'declarar-fondos-inversion-traspasos-renta' AND published = false;

UPDATE blog_posts SET
  title = 'Intereses de cuentas y brokers en la Renta',
  excerpt = 'Cómo tributan los intereses de cuentas remuneradas y del efectivo en brokers, qué cambia si la entidad es extranjera y dónde van en el IRPF.',
  updated_at = now()
WHERE slug = 'declarar-intereses-cuentas-remuneradas-brokers-renta' AND published = false;

COMMIT;
