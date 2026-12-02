-- BORRADOR del blog (published = false). Captación para la Renta 2026.
-- Búsqueda objetivo: "regla de los dos meses acciones" / "recompra valores homogéneos pérdidas".
-- No publica nada: queda oculto (RLS solo deja leer published = true) hasta que
-- Ernes lo revise y lo publique desde el admin.
-- Fuentes (comprobadas el 2026-10-17 y de nuevo el 2026-10-26):
--   LIRPF art. 33.5.f (cotizados, dos meses) y 33.5.g (no cotizados, un año):
--     https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764#a33
--   AEAT Manual práctico Renta 2025, pérdidas que no se computan (incl. «transmisión definitiva» de lo recomprado):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c11-ganancias-perdidas-patrimoniales/ganancias-perdidas-patrimoniales-que-no-bi/perdidas-patrimoniales-que-no-se-tales.html
--   AEAT Manual de ayuda Renta 2025, integración diferida:
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-ayuda-presentacion/irpf-2025/7-cumplimentacion-irpf/7_6-ganancias-perdidas-patrimoniales/7_6_1-conceptos-generales/7_6_1_1-concepto-ganancias-perdidas-patrimoniales/integracion-diferida-perdidas-patrimoniales.html
--   AEAT apartado F2, imputación de pérdidas de años anteriores:
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-ayuda-presentacion/irpf-2025/7-cumplimentacion-irpf/7_6-ganancias-perdidas-patrimoniales/7_6_6-cumplimentacion/7_6_6_2-apartado-f2/imputacion-2025-ganancias-perdidas.html
--   AEAT autoliquidación rectificativa por recompra posterior (cita solo art. 33.5.e y g, no la f):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-ayuda-presentacion/irpf-2025/8-cumplimentacion-irpf/8_10-modificar-declaracion/declaraciones-rectificativas-intereses-demora.html
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'regla-dos-meses-perdidas-acciones',
  'La regla de los dos meses: cuándo Hacienda no te deja restar una pérdida en bolsa',
  'Vendes con pérdidas, vuelves a comprar la misma acción unas semanas después y esa pérdida no cuenta en tu Renta. Qué dice la norma, cómo se calcula con un ejemplo y cuándo recuperas la pérdida.',
$body$Actualizado el 27 de octubre de 2026. Basado en la Ley del IRPF y en los manuales de la Renta 2025 de la Agencia Tributaria.

Vender una acción con pérdidas tiene un consuelo: esa pérdida resta de tus ganancias en la Renta. Pero si vuelves a comprar el mismo valor poco antes o poco después de la venta, Hacienda no te deja restarla ese año. Es la llamada **regla de los dos meses**, y es fácil saltársela sin darse cuenta, sobre todo si inviertes con aportaciones periódicas o tienes el mismo valor en varios brokers.

## Qué dice la norma

La Ley del IRPF (artículo 33.5, letra f) dice que no se computan como pérdidas las que vienen de vender valores cotizados cuando el contribuyente ha comprado **valores homogéneos** en los dos meses anteriores o posteriores a la venta. Valores homogéneos son, según la Agencia Tributaria, los de la misma entidad y clase: las mismas acciones de la misma empresa, por ejemplo.

Lo importante:

- **Solo afecta a las pérdidas.** Si vendes con ganancia y recompras, la ganancia tributa con normalidad.
- **El plazo es de dos meses** para valores admitidos a negociación en mercados secundarios oficiales, como las acciones que cotizan en bolsa. Para valores no cotizados en esos mercados el plazo es de un año (artículo 33.5, letra g).
- **La pérdida no se pierde, se aplaza.** Se integra más adelante, cuando vendas de forma definitiva los valores recomprados.
- **Hay que declararla igualmente.** El manual de la AEAT indica que la pérdida se declara y se cuantifica en el año en que se produce, aunque ese año no reste.

### Qué es vender de forma definitiva

Según el manual de la AEAT, la venta de los valores recomprados solo libera la pérdida aplazada si es definitiva: es decir, si en los dos meses anteriores o posteriores a esa venta no vuelves a comprar valores homogéneos. Si vendes lo recomprado y al mes siguiente compras otra vez la misma acción, la pérdida sigue aplazada.

## Las compras de antes también cuentan

La ventana mira hacia los dos lados. Una compra hecha en los dos meses ANTERIORES a la venta también bloquea la pérdida, siempre que esas acciones sigan en tu cartera después de vender. Esto pasa mucho con quien compra todos los meses: vende un lote antiguo con pérdidas y la compra del mes pasado hace que la pérdida no cuente.

## Un ejemplo con números

Los importes son inventados para ilustrar el cálculo; las comisiones se dejan fuera para simplificar.

- 10 de enero: compras 100 acciones a 50 €. Coste: 5.000 €.
- 15 de marzo: vendes las 100 a 40 €. Obtienes 4.000 €. Pérdida: 1.000 €.
- 2 de abril: vuelves a comprar 100 acciones de la misma empresa a 41 €.

La compra del 2 de abril cae dentro de los dos meses posteriores a la venta, así que la pérdida de 1.000 € **no resta en la Renta de ese año**.

Si al año siguiente vendes esas 100 acciones a 45 € (sin volver a comprar en los dos meses de alrededor), ese año declaras dos cosas: la ganancia de esa venta, 400 €, y la pérdida aplazada de 1.000 €, que se integra entonces.

### Si recompras menos de lo que vendiste

Si en lugar de 100 hubieras recomprado 40 acciones, solo se aplaza la parte que corresponde a esas 40: 400 € de pérdida quedan aplazados y los otros 600 € restan ya ese año. La pérdida aplazada se recupera a medida que vendas esas 40 acciones.

## Dónde se declara la pérdida aplazada

Las pérdidas que se integran en un año por haber vendido por fin los valores recomprados van en el apartado de la declaración dedicado a las ganancias y pérdidas de transmisiones de años anteriores (dentro del apartado F2 en la Renta 2025). Los números de casilla cambian de un año a otro, así que guíate por el nombre del apartado en Renta WEB.

## Valores no cotizados: si recompras después de presentar la Renta

Con acciones cotizadas este caso no se da: la ventana de dos meses de una venta hecha en un año termina, como muy tarde, a finales de febrero del año siguiente, antes de que empiece la campaña de la Renta. Con valores no cotizados el plazo es de un año, así que sí puede pasar que computes la pérdida en tu declaración y recompres después de que acabe el plazo de presentación. Según el manual de la AEAT, en ese caso tienes que presentar una autoliquidación rectificativa, que puede generar intereses de demora. El plazo para hacerlo va desde la recompra hasta el final del plazo de declaración del año en que recompras.

## Qué hacer antes de vender con pérdidas

- **Revisa tus compras de los dos meses anteriores** del mismo valor, en todos tus brokers, no solo en el que vas a vender.
- **Si haces aportaciones periódicas automáticas**, comprueba si alguna cae dentro de los dos meses siguientes.
- **Anota la pérdida aplazada** y a qué acciones va unida: tu broker no te la va a recordar el año en que las vendas.

## Calcúlalo sin hacer cuentas a mano

La [calculadora de plusvalías de Trazza](/calculadora-plusvalias) es gratuita, no pide registro y aplica la regla de los dos meses: indica qué pérdidas no cuentan ese año, aplaza la parte proporcional si recompras menos y la integra cuando vendes las acciones recompradas. En casos con muchas compras y ventas encadenadas, revisa el resultado con las reglas de este artículo antes de presentar la Renta. Calcula el coste con FIFO, admite varios valores a la vez y trabaja con importes en euros: en acciones en divisa, la DGT calcula la ganancia en la divisa y la pasa a euros al cambio oficial del día de la venta (consultas V1740-17 y V0152-26); convertir cada operación al cambio de su fecha es su criterio para fondos y otras instituciones de inversión colectiva (V0775-21).

## Sigue leyendo

- [Cómo compensar pérdidas y ganancias en la Renta](/blog/compensar-perdidas-ganancias-renta): qué hacer con la pérdida cuando por fin computa, el límite del 25 % y los cuatro años.
- [Coste medio frente a FIFO](/blog/coste-medio-vs-fifo-hacienda): por qué la pérdida de cada venta se calcula con las acciones más antiguas.
- [Guías por broker](/guias): cómo exportar tus operaciones de DEGIRO, Interactive Brokers, Trading 212, MyInvestor o Binance para declararlas.

Este artículo es informativo y no sustituye el consejo de un asesor fiscal. Si tu caso es complejo, consúltalo con un profesional.$body$,
  false
)
-- Si el slug ya existe: solo se actualiza mientras siga siendo BORRADOR (published = false).
-- Un post ya publicado nunca se pisa. Ojo: sí sobrescribe ediciones hechas en el admin a un borrador.
ON CONFLICT (slug) DO UPDATE
  SET title = EXCLUDED.title,
      excerpt = EXCLUDED.excerpt,
      content = EXCLUDED.content,
      updated_at = now()
  WHERE blog_posts.published = false;
