-- BORRADOR del blog (published = false). Captación para la Renta 2026.
-- Búsqueda objetivo: declarar criptomonedas renta / fiscalidad criptomonedas IRPF /
-- vender bitcoin hacienda / cambiar criptomonedas impuestos.
-- No publica nada: queda oculto (RLS solo deja leer published = true) hasta que
-- el owner lo revise y lo publique desde el admin.
-- Si se vuelve a ejecutar, solo actualiza el texto mientras siga sin publicar.
-- Antes de publicar (comprobaciones del autor, no forman parte del post):
--   - Revisar que el manual de la Renta 2026 no cambia nada respecto al de 2025
--     (FIFO, valoración de la permuta, apartado F2 y reglas de compensación).
--   - Comprobar las casillas del ejercicio en el programa de Renta de ese año:
--     el texto las cita por apartado, no por número, a propósito.
--   - Los enlaces internos son a páginas PUBLICADAS (guía de Binance y artículo
--     de compensación de pérdidas). Si alguna deja de estarlo, quitar el enlace.
-- Fuentes (comprobadas el 2026-12-02):
--   AEAT, Manual práctico de Renta 2025, cap. 11, «Compra y venta de monedas
--   virtuales: tributación en el IRPF del inversor» (página actualizada el 17/03/2026):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c11-ganancias-perdidas-patrimoniales/monedas-virtuales/compra-venta-monedas-virtuales-tributacion-inversor.html
--   LIRPF (Ley 35/2006): art. 14.2.k (pérdidas por créditos no cobrados),
--   art. 33.1 (concepto de ganancia), art. 35 (gastos inherentes), art. 37.1.h
--   (permuta), art. 46.b (renta del ahorro) y art. 49 (compensación):
--     https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764
--   DGT V1766-22 (26/07/2022): el staking delegado son rendimientos del capital
--   mobiliario, no actividad económica.
--   DGT V0975-22 y V2520-22: FIFO en monedas virtuales homogéneas.
--   Orden HFP/886/2023 (modelo 721: 1 de enero a 31 de marzo, más de 50.000 €
--   a 31 de diciembre custodiados fuera de España) y Orden HFP/887/2023
--   (modelos 172 y 173, que presentan las plataformas españolas).
--   Escala del ahorro 2025 (19/21/23/27/30 %): LIRPF art. 66 y 76, contrastada
--   en src/services/publicTools/savingsTax.js con las cuotas de la AEAT.
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'declarar-criptomonedas-renta',
  'Cómo declarar criptomonedas en la Renta',
  'Qué operaciones con criptomonedas tributan, cómo se calcula la ganancia con FIFO y dónde va en la declaración.',
$body$Actualizado el 2 de diciembre de 2026. Basado en el Manual práctico de la Renta 2025 de la Agencia Tributaria y en consultas de la Dirección General de Tributos.

Tener criptomonedas no genera ningún impuesto. Lo que tributa es transmitirlas: venderlas por euros, cambiarlas por otra moneda virtual o usarlas para pagar. Cada una de esas operaciones deja una ganancia o pérdida patrimonial que se declara en la Renta del año en que la haces, y la Agencia Tributaria tiene un apartado propio para ellas.

## Qué operaciones tributan y cuáles no

El manual de Renta de la Agencia Tributaria distingue dos supuestos: el cambio de monedas virtuales por euros u otra moneda de curso legal y el intercambio de una moneda virtual por otra distinta, que es una permuta. A ellos se añade el pago con criptomonedas, que la Dirección General de Tributos trata como una transmisión más.

- **Vender por euros:** la ganancia o pérdida es la diferencia entre lo que recibes y lo que te costaron las monedas que vendes.
- **Cambiar una cripto por otra:** hay permuta y, por tanto, alteración patrimonial, aunque el dinero nunca llegue a tu cuenta.
- **Pagar con cripto:** se valora lo que entregas a precio de mercado del momento. Si la moneda ha subido desde que la compraste, hay ganancia aunque no veas euros.
- **Pasar a una stablecoin:** es un cambio entre monedas virtuales distintas y tributa igual.

No tributa comprar y mantener, ni mover tus monedas entre tus propias carteras y exchanges: ahí no hay transmisión, solo un cambio de custodio. Tampoco tributa que el precio suba o baje mientras no vendas. Eso sí, las monedas cuentan en el Impuesto sobre el Patrimonio si estás obligado a presentarlo.

## Cómo se calcula la ganancia

La fórmula es la de cualquier ganancia patrimonial: valor de transmisión menos valor de adquisición. En la venta por euros, el valor de transmisión es el importe que recibes; si está por debajo del valor de mercado, la Agencia Tributaria toma el de mercado. El valor de adquisición es lo que pagaste por esas monedas, en euros, con el tipo de cambio del día de la compra si pagaste en otra divisa.

Las comisiones del exchange entran en el cálculo si están directamente relacionadas con la operación: la de compra se suma al coste y la de venta se resta de lo que recibes.

Para saber qué monedas vendes cuando has comprado en varios momentos, se aplica FIFO: las primeras que compraste son las primeras que se transmiten. Lo dice el manual de Renta al hablar de monedas virtuales homogéneas, y el criterio es por tipo de moneda: el manual no distingue entre plataformas, así que el orden se lleva sobre todas tus compras de esa moneda.

### Un ejemplo con dos compras

Compra 0,1 BTC a 30.000 euros (3.000 euros) y, meses después, otros 0,1 BTC a 50.000 euros (5.000 euros). Vende 0,15 BTC a 60.000 euros: recibes 9.000 euros y pagas 20 euros de comisión, así que el valor de transmisión es 8.980 euros.

Por FIFO salen primero los 0,1 BTC de la compra antigua (3.000 euros) y 0,05 BTC de la segunda (2.500 euros). El coste de lo vendido es 5.500 euros y la ganancia, 3.480 euros.

Si hubieras vendido solo 0,05 BTC, habrías usado la compra de 30.000 euros y, sin contar la comisión, la ganancia sería de 1.500 euros: 3.000 de venta menos 1.500 de coste.

## Cambiar una cripto por otra

La permuta tiene su propia regla de valoración. El valor de transmisión es el mayor de estos dos: el valor de mercado de la moneda que entregas o el de la que recibes. Ese importe pasa a ser el valor de adquisición de la moneda nueva, para cuando la vendas.

Ejemplo: cambias 1 ETH comprado por 1.500 euros por 0,05 BTC cuyo valor de mercado es 2.000 euros. La ganancia es de 500 euros. Los 0,05 BTC entran en tu cartera con un coste de 2.000 euros, no de 1.500.

Este es el punto que más se olvida: un cambio entre criptomonedas no es un movimiento interno, es una venta a efectos fiscales. Si hiciste varios swaps en el año, todos cuentan.

## Cuánto se paga

Las ganancias y pérdidas por criptomonedas son renta del ahorro. Se suman con el resto de ganancias patrimoniales, por ejemplo las ventas de acciones o de fondos, y tributan por la escala del ahorro: 19 % hasta 6.000 euros, 21 % hasta 50.000, 23 % hasta 200.000, 27 % hasta 300.000 y 30 % por encima. Son tramos, no un tipo único: en el ejemplo anterior, 3.480 euros de ganancia pagan 661,20 euros.

Las pérdidas se compensan con las ganancias del mismo grupo sin límite. Si el resultado del año sigue siendo negativo, puedes restar hasta el 25 % de los rendimientos del capital mobiliario, como intereses o dividendos, y lo que sobre se arrastra a los cuatro años siguientes.

## Dónde va en la declaración

Las ventas y permutas van en el apartado «Ganancias y pérdidas patrimoniales derivadas de la transmisión o permuta de monedas virtuales por particulares», dentro del bloque de ganancias y pérdidas patrimoniales. Se declaran operación por operación y moneda por moneda, con la fecha, el valor de transmisión, el de adquisición y los gastos. No se agrupan en una sola línea ni se mezclan con las ventas de acciones.

Los números de casilla cambian de un año a otro. No los copies de un artículo: usa el apartado que te ofrece el programa de la Renta del ejercicio que presentes.

## Si la plataforma quiebra o no te devuelve las monedas

No poder retirar tus monedas no es, por sí solo, una pérdida patrimonial: mientras exista el derecho de crédito, la pérdida no se ha materializado. La ley permite imputarla cuando se da alguna de estas circunstancias: que adquiera eficacia una quita en un acuerdo de refinanciación o un convenio concursal, que termine el concurso sin cobrar, o que pase un año desde el inicio de un procedimiento judicial de ejecución sin que se cobre. Esa pérdida va a la base general, no a la del ahorro.

Tampoco puedes declarar pérdida por la caída del precio de monedas que sigues teniendo. Solo cuenta cuando las transmites.

## Staking, airdrops y minería

No todo lo que llega en cripto es una venta, y cada cosa va a un sitio distinto:

- **Staking delegado:** cuando dejas tus monedas bloqueadas a un tercero a cambio de una recompensa, la Dirección General de Tributos lo trata como un rendimiento del capital mobiliario (consulta V1766-22). Va en la base del ahorro, como los intereses.
- **Airdrops y recompensas gratuitas:** son una ganancia patrimonial que no viene de una transmisión, valorada al precio de mercado del día en que las recibes. Van a la base general.
- **Minería:** cuando se hace como actividad organizada, tributa como actividad económica.

Las recompensas cuentan como precio de adquisición cuando vendas esos tokens: si no lo apuntas, acabarás tributando dos veces por lo mismo.

## Modelo 721: cripto fuera de España

Si a 31 de diciembre tienes más de 50.000 euros en criptomonedas custodiadas por un tercero fuera de España, tienes que presentar el modelo 721 entre el 1 de enero y el 31 de marzo. Es una declaración informativa: no se paga nada por presentarla, pero no presentarla tiene sanción. Las monedas que guardas tú con tus propias claves no entran en ese cómputo según el criterio de la Agencia Tributaria.

## Qué revisar antes de presentar

- Descarga el historial completo de cada exchange: compras, ventas, permutas, comisiones y retiradas. Sin las permutas, el FIFO sale mal.
- Revisa que las compras y ventas de años anteriores estén en el mismo orden. El coste que declaraste entonces condiciona el de ahora.
- Comprueba los datos fiscales del borrador. Las plataformas españolas informan a Hacienda de tus saldos y operaciones con los modelos 172 y 173; si falta una operación, añádela tú.
- Guarda el justificante de cada pérdida. La Agencia Tributaria puede pedirte prueba de las operaciones que la generan.

Si operas con Binance, en la [guía de Binance para la Renta](/guias/binance) tienes cómo exportar el histórico y qué revisar antes de declarar. Y si el resultado del año mezcla cripto con acciones o fondos, el orden de compensación está en [cómo compensar pérdidas y ganancias](/blog/compensar-perdidas-ganancias-renta).

Este artículo es informativo y no sustituye el consejo de un asesor fiscal. La fiscalidad de las criptomonedas tiene casos que dependen de los hechos; si el tuyo es complejo, consúltalo con un profesional.$body$,
  false
)
ON CONFLICT (slug) DO UPDATE
SET title = EXCLUDED.title,
    excerpt = EXCLUDED.excerpt,
    content = EXCLUDED.content,
    updated_at = now()
WHERE blog_posts.published = false;
