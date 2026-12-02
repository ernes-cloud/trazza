-- BORRADOR del blog (published = false). Captación para la Renta 2026.
-- Búsqueda objetivo: "cómo declarar ETF en la Renta" / "traspaso ETF Hacienda".
-- Se publica DESPUÉS de los artículos de la regla de los dos meses y de la
-- compensación de pérdidas. No publica nada: queda oculto (RLS solo deja leer
-- published = true) hasta que el owner lo revise y lo
-- publique desde el admin.
-- Si se vuelve a ejecutar, solo actualiza el texto mientras siga sin publicar.
-- Antes de publicar (comprobaciones del autor, no forman parte del post):
--   - Publicar después de los artículos de la regla de los dos meses y de la compensación de pérdidas.
--   - Revisar que el manual de la Renta 2026 no cambia nada.
-- Fuentes (comprobadas el 2026-10-22):
--   LIRPF art. 94 y DT 36.ª (BOE):
--     https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764#a94
--     https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764 (disposición transitoria trigésima sexta)
--   AEAT Manual práctico Renta 2025, régimen especial de diferimiento (y su excepción para ETF):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c11-ganancias-perdidas-patrimoniales/determinacion-importe-ganancias-perdidas-patrimon-especificas/transmisiones-reembolsos-acciones-iic/regimen-especial-diferimiento-tributacion.html
--   AEAT Manual de ayuda Renta 2025, valor de transmisión de los fondos cotizados:
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-ayuda-presentacion/irpf-2025/7-cumplimentacion-irpf/7_6-ganancias-perdidas-patrimoniales/7_6_3-reglas-especiales-calculo/7_6_3_3-acciones-participaciones-instituciones-inversion-colectiva.html
--   AEAT Manual de ayuda Renta 2025, apartado F2, instituciones de inversión colectiva:
--     https://sede.agenciatributaria.gob.es/Sede/Ayuda/25Presentacion/100/7_6_6_2/transmisiones_instituciones_inversion_colectiva.html
--   CNMV, Guía Fiscalidad de los fondos de inversión en el IRPF (2026):
--     https://internet.cnmv.es/DocPortal/Publicaciones/Guias/GuiaFiscalidadFondosInversion2026.pdf
--   CNMV, Traspasos entre fondos de inversión:
--     https://www.cnmv.es/DocPortal/Publicaciones/Fichas/TraspasosEntreFondosDeInversion.pdf
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'como-declarar-etf-renta',
  'Cómo declarar un ETF en la Renta y por qué no se puede traspasar como un fondo',
  'Un ETF y un fondo indexado pueden seguir el mismo índice y tributar distinto. Dónde se declara la venta de un ETF, por qué cambiar de ETF obliga a tributar y qué ETF extranjeros comprados antes de 2022 aún pueden traspasarse.',
$body$Actualizado el 22 de octubre de 2026. Basado en la Ley del IRPF, en los manuales de la Renta 2025 de la Agencia Tributaria y en las guías de la CNMV.

Un ETF es un fondo de inversión que cotiza en bolsa. Puede seguir exactamente el mismo índice que un fondo indexado de los de toda la vida, pero en la Renta no se tratan igual. La diferencia más importante es el **traspaso**: entre fondos puedes cambiar de uno a otro sin pagar impuestos en ese momento; entre ETF, no. Aquí explicamos por qué, cómo se declara la venta de un ETF y qué excepción hay para algunos ETF extranjeros comprados antes de 2022.

## Fondo indexado y ETF: qué cambia en Hacienda

Con un fondo de inversión no cotizado puedes reembolsar las participaciones y meter el dinero en otro fondo sin que la ganancia o la pérdida cuenten ese año, siempre que el dinero no pase por tus manos. Las participaciones nuevas conservan el valor y la fecha de compra de las antiguas, y solo tributas cuando vendas de verdad. Es el régimen de diferimiento del artículo 94 de la Ley del IRPF, y la CNMV lo explica así en su guía sobre la fiscalidad de los fondos.

Ese mismo artículo excluye a los fondos cotizados. Desde el 1 de enero de 2022, la exclusión alcanza también a los ETF extranjeros, coticen donde coticen y sigan el índice que sigan. Antes de esa fecha solo se excluía de forma expresa a los ETF que cotizaban en la bolsa española; el cambio vino con la Ley 11/2021, de medidas de prevención y lucha contra el fraude fiscal.

En la práctica:

- **Vender un ETF siempre es una venta.** La ganancia o la pérdida se computa ese año, aunque reinviertas el dinero en otro ETF o en un fondo al día siguiente.
- **Cambiar de un ETF a otro es vender y comprar.** No hay traspaso posible: declaras la ganancia o la pérdida del que vendes.
- **Pasar de un fondo a un ETF tampoco se puede hacer por traspaso.** La exclusión afecta tanto al fondo del que sale el dinero como al que lo recibe.

## La excepción: ETF extranjeros comprados antes de 2022

La disposición transitoria 36.ª de la Ley del IRPF mantiene el diferimiento para algunos ETF comprados antes del cambio. Tienen que cumplirse todas estas condiciones:

- **Comprados antes del 1 de enero de 2022.** Lo que compraste a partir de esa fecha queda fuera.
- **Que no coticen en la bolsa española.** La excepción es solo para ETF extranjeros; los que cotizan en España ya estaban excluidos del traspaso antes de 2022.
- **El dinero tiene que ir a un fondo que no sea cotizado.** Según la ley y el manual de la AEAT, la reinversión debe hacerse en instituciones de inversión colectiva distintas de los fondos y sociedades de inversión cotizados. Es decir, puedes traspasar ese ETF antiguo a un fondo tradicional, pero no a otro ETF.
- **Se tienen que cumplir los requisitos generales del traspaso.** Para un fondo extranjero, el artículo 94 exige que sea un fondo armonizado de la Unión Europea (Directiva 2009/65/CE) inscrito en la CNMV para su comercialización en España, que la compra, la venta y la nueva suscripción se hagan a través de entidades comercializadoras inscritas en la CNMV, y que el dinero no se ponga a tu disposición en ningún momento.

Esta excepción no obliga a ningún broker a ofrecerla. Antes de dar nada por hecho, pregunta a tu entidad si puede tramitar ese traspaso y cómo lo comunica a Hacienda. Si vendes el ETF y luego compras el fondo por tu cuenta, ya no hay traspaso: es una venta y se declara.

## Cómo se calcula la ganancia o la pérdida

La ganancia o la pérdida es la diferencia entre lo que obtienes al vender y lo que te costó. Según el manual de la AEAT, en los fondos cotizados el valor de venta es la cotización en la fecha de la venta, o el precio pactado si es superior.

Dos reglas que conviene tener presentes:

- **FIFO.** Si compraste el mismo ETF en varias veces y vendes una parte, se entiende que vendes primero las participaciones más antiguas (artículo 94.1.a de la Ley del IRPF). El precio medio que te enseña tu broker no sirve para la Renta.
- **Regla de los dos meses.** Si vendes un ETF con pérdidas y has comprado o compras participaciones del mismo ETF en los dos meses anteriores o posteriores, esa pérdida no resta ese año: se aplaza. Lo contamos con detalle en [la regla de los dos meses](/blog/regla-dos-meses-perdidas-acciones).

Un ejemplo con importes inventados, solo para ilustrar el cálculo y sin comisiones: compras participaciones de un ETF por 3.000 € y años después las vendes por 3.600 € para comprar otro ETF que sigue el mismo índice. Tienes una ganancia de 600 € que va a la Renta de ese año, aunque no hayas sacado el dinero del broker. Con dos fondos no cotizados y un traspaso, esos 600 € no tributarían hasta el reembolso definitivo.

## Dónde se declara en la Renta

Las ventas de ETF van en el apartado F2 de la declaración, el de ganancias y pérdidas patrimoniales derivadas de la transmisión de elementos patrimoniales, dentro de la parte de transmisiones o reembolsos de acciones o participaciones de instituciones de inversión colectiva.

Ahí el programa separa dos casos. Los fondos tradicionales van en un bloque, el de ganancias y pérdidas sujetas o no a retención. Los ETF van en el bloque de ganancias y pérdidas **no sujetas a retención** derivadas de fondos cotizados y de instituciones de inversión colectiva extranjeras análogas. En la ventana de captura se indica el NIF de la sociedad o del fondo, la denominación de los valores y los importes de venta y de compra. Si la pérdida está afectada por la regla de los dos meses, se declara igualmente y se marca la casilla habilitada para indicarlo.

Los números de casilla cambian de un año a otro, así que guíate por el nombre del apartado en Renta WEB.

## Antes de vender o cambiar de ETF

- **Calcula la ganancia antes de cambiar.** Cambiar de un ETF a otro parecido para ahorrar unas décimas de comisión puede adelantar un impuesto que, con un fondo, habrías diferido.
- **Revisa la fecha de compra de tus ETF extranjeros.** Si son de antes de 2022 y quieres pasarte a un fondo indexado, consulta con tu entidad si es posible el traspaso.
- **Junta las operaciones de todos tus brokers.** FIFO y la regla de los dos meses se aplican por valor, no por broker.

## Cómo sacar tus operaciones de cada broker

Para declarar bien necesitas el historial completo de compras y ventas. Tenemos guías paso a paso para exportarlo y para declararlo:

- [DEGIRO](/guias/degiro)
- [Interactive Brokers](/guias/interactive-brokers)
- [Trading 212](/guias/trading-212)
- [MyInvestor](/guias/myinvestor)
- [Binance](/guias/binance)

Si quieres comprobar el resultado de tus ventas, la [calculadora de plusvalías de Trazza](/calculadora-plusvalias) es gratuita y no pide registro: calcula el coste con FIFO, resta las comisiones y aplica la regla de los dos meses. Trabaja con importes en euros: para fondos y otras instituciones de inversión colectiva en divisa, la DGT convierte compra y venta a euros al cambio de su fecha (consulta V0775-21); en acciones en divisa, en cambio, calcula la ganancia en la divisa y pasa el resultado a euros al cambio oficial del día de la venta.

## Sigue leyendo

- [Cómo compensar pérdidas y ganancias en la Renta](/blog/compensar-perdidas-ganancias-renta): el orden de compensación, el límite del 25 % con dividendos y los cuatro años para arrastrar pérdidas.
- [Cómo declarar dividendos y ventas de un broker extranjero](/blog/declarar-dividendos-ventas-broker-extranjero): casillas habituales, doble imposición y cuándo entra el Modelo 720.

Este artículo es informativo y no sustituye el consejo de un asesor fiscal. Si tu caso es complejo, consúltalo con un profesional.$body$,
  false
)
ON CONFLICT (slug) DO UPDATE
SET title = EXCLUDED.title,
    excerpt = EXCLUDED.excerpt,
    content = EXCLUDED.content,
    updated_at = now()
WHERE blog_posts.published = false;
