-- BORRADOR del blog (published = false). Captación para la Renta 2026.
-- Búsqueda objetivo: declarar fondos de inversión renta / traspaso fondos indexados hacienda.
-- No publica nada: queda oculto (RLS solo deja leer published = true) hasta que
-- el owner lo revise y lo publique desde el admin.
-- Si se vuelve a ejecutar, solo actualiza el texto mientras siga sin publicar.
-- Antes de publicar (comprobaciones del autor, no forman parte del post):
--   - Revisar que el manual de la Renta 2026 no cambia nada respecto al de 2025.
--   - Si aún no están publicados los borradores de ETF (20261022_blog_draft_declarar_etf_renta.sql),
--     regla de los dos meses (20261017_blog_draft_regla_dos_meses.sql) o compensación de pérdidas,
--     quitar o ajustar los enlaces a /blog/como-declarar-etf-renta,
--     /blog/regla-dos-meses-perdidas-acciones y /blog/compensar-perdidas-ganancias-renta.
-- Fuentes (comprobadas el 2026-12-01):
--   LIRPF art. 94.1.a (régimen de diferimiento en traspasos de IIC), art. 37.2 (FIFO),
--   art. 33.5.f (regla de los dos meses, a la que la DGT equipara los fondos de inversión
--   mobiliaria/IIC con valor liquidativo diario), arts. 99 y 101.6 (retención 19 %):
--     https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764#a94
--   AEAT Manual práctico Renta 2025, capítulo 11 — régimen especial de diferimiento
--   y transmisiones/reembolsos de IIC:
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c11-ganancias-perdidas-patrimoniales/determinacion-importe-ganancias-perdidas-patrimon-especificas/transmisiones-reembolsos-acciones-iic/regimen-especial-diferimiento-tributacion.html
--   DGT V0775-21 (fondos/IIC en divisa: conversión de compra y venta a su fecha).
--   CNMV, Guía Fiscalidad de los fondos de inversión en el IRPF (2026):
--     https://internet.cnmv.es/DocPortal/Publicaciones/Guias/GuiaFiscalidadFondosInversion2026.pdf
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'declarar-fondos-inversion-traspasos-renta',
  'Cómo declarar fondos de inversión y traspasos en la Renta',
  'Cuándo tributa un fondo de inversión, cómo funciona el diferimiento al traspasar entre fondos, cómo se aplica el método FIFO tras varios traspasos y qué revisar en el borrador.',
$body$Actualizado el 1 de diciembre de 2026. Basado en la Ley del IRPF, en el Manual práctico de la Renta 2025 de la Agencia Tributaria y en la guía de fiscalidad de fondos de la CNMV.

Los fondos de inversión —incluidos los fondos indexados— tienen una ventaja fiscal clave en España frente a las acciones y los ETF: puedes cambiar de fondo sin pagar impuestos en ese momento si haces un **traspaso**. Aun así, cuando reembolsas para recuperar el dinero o cobras rendimientos de un fondo de distribución, toca pasar por Hacienda. Aquí resumimos qué tributa, qué queda diferido y qué debes comprobar en Renta Web.

## Traspaso, reembolso y cambio de comercializadora

No todo movimiento con un fondo tiene el mismo efecto fiscal:

- **Reembolso (venta):** vendes participaciones y el dinero llega a tu cuenta corriente. En ese momento se calcula la ganancia o pérdida patrimonial y se incluye en la base del ahorro de la Renta de ese año.
- **Traspaso entre fondos:** ordenas pasar el capital (total o parcial) de un fondo a otro sin que el dinero pase por tus manos. Por el régimen de diferimiento del artículo 94.1.a de la Ley del IRPF, **no tributas en ese momento**: las participaciones del nuevo fondo heredan la fecha y el valor de adquisición de las antiguas.
- **Cambio de comercializadora:** trasladas exactamente el mismo fondo (mismo ISIN) de un banco o plataforma a otro sin reembolsar ni cambiar de producto. No genera ganancia ni pérdida ni altera la antigüedad de tus participaciones.

El diferimiento por traspaso solo aplica a instituciones de inversión colectiva (IIC) que cumplen los requisitos de la ley (los fondos de inversión tradicionales e indexados no cotizados). Los **ETF (fondos cotizados)** están excluidos de este régimen, como detallamos en [cómo declarar un ETF en la Renta](/blog/como-declarar-etf-renta).

## Qué pasa con el FIFO cuando haces varios traspasos

Para calcular la ganancia o pérdida en un reembolso se aplica el método **FIFO** (primera entrada, primera salida): cuando vendes una parte de tu fondo, Hacienda entiende que salen primero las participaciones más antiguas.

Si antes de reembolsar hiciste traspasos parciales o totales desde otros fondos, cada bloque de participaciones conserva su **fecha y precio de compra originales**. Por eso, al vender años después, tu entidad tiene que arrastrar todo el historial fiscal desde la primera suscripción, aunque hayas pasado por dos o tres fondos distintos.

Si el fondo está en una gestora o comercializadora española (como MyInvestor u otro banco nacional), la entidad calcula ese historial automáticamente y lo comunica a la Agencia Tributaria. Si operas con una plataforma extranjera sin representación fiscal en España, conviene guardar los justificantes de cada suscripción y traspaso para poder reconstruir el coste FIFO si el borrador llega incompleto.

## Retención del 19 % y dónde aparece en la Renta

Cuando reembolsas un fondo con ganancia a través de una entidad española, esta practica una **retención a cuenta del 19 %** sobre la ganancia obtenida y la ingresa en Hacienda. En el traspaso no hay retención porque no hay tributación en ese momento.

En la declaración de la Renta:

- **Reembolsos de fondos:** van al apartado de ganancias y pérdidas patrimoniales derivadas de transmisiones o reembolsos de acciones o participaciones en instituciones de inversión colectiva. Si hubo retención del 19 %, comprueba que también figura en las retenciones y pagos a cuenta para no pagar dos veces.
- **Fondos de distribución:** si tu fondo reparte dividendos periódicos en lugar de acumularlos, esos cobros tributan en el apartado de rendimientos del capital mobiliario, igual que los dividendos de acciones.
- **Fondos en divisa:** si el fondo está denominado en moneda extranjera, el criterio de la Dirección General de Tributos (consulta V0775-21) convierte tanto la compra como el reembolso a euros al tipo de cambio de la fecha de cada operación.

## La regla de los dos meses también afecta a los fondos

Si reembolsas un fondo con **pérdidas** y vuelves a comprar participaciones del mismo fondo (mismo ISIN u homogéneas) dentro de los **dos meses anteriores o posteriores**, la pérdida queda bloqueada temporalmente por la regla antiaplicación del artículo 33.5.f de la Ley del IRPF (plazo de dos meses aplicable a valores admitidos a negociación, al que la DGT equipara los fondos de inversión mobiliaria/IIC con valor liquidativo diario). Solo podrás compensarla cuando vendas definitivamente esas nuevas participaciones.

En cambio, si haces un **traspaso** de un fondo en pérdidas hacia otro distinto, no se computa pérdida en ese instante, sino que el coste original pasa al nuevo fondo gracias al diferimiento.

## Cómo comprobar tus cifras antes de confirmar el borrador

Si vendiste participaciones de un fondo durante el año y quieres verificar el cálculo FIFO o comprobar si te afecta la regla de los dos meses, puedes usar la [calculadora de plusvalías de Trazza](/calculadora-plusvalias) (gratuita y sin registro, trabajando con importes en euros). Si además inviertes con MyInvestor, tienes el detalle práctico de exportación y revisión del borrador en la [guía de MyInvestor para la Renta](/guias/myinvestor).

## Sigue leyendo

- [Coste medio frente a FIFO: qué método exige Hacienda](/blog/coste-medio-vs-fifo-hacienda): por qué el coste medio del broker no coincide con lo que pide la Agencia Tributaria.
- [La regla de los dos meses al vender con pérdidas](/blog/regla-dos-meses-perdidas-acciones): cómo funciona el bloqueo y qué compras lo activan.
- [Cómo compensar pérdidas y ganancias en la Renta](/blog/compensar-perdidas-ganancias-renta): orden de compensación y plazo de cuatro años.

Este artículo es informativo y no sustituye el consejo de un asesor fiscal. Si tu caso es complejo, consúltalo con un profesional.$body$,
  false
)
ON CONFLICT (slug) DO UPDATE
SET title = EXCLUDED.title,
    excerpt = EXCLUDED.excerpt,
    content = EXCLUDED.content,
    updated_at = now()
WHERE blog_posts.published = false;
