-- BORRADOR del blog (published = false). Captación para la Renta.
-- Búsqueda objetivo: "compensar pérdidas y ganancias renta" / "límite 25 % pérdidas dividendos" / "pérdidas 4 años".
-- No publica nada: queda oculto (RLS solo deja leer published = true) hasta que
-- Ernes lo revise y lo publique desde el admin.
-- ORDEN DE PUBLICACIÓN: publicar DESPUÉS de regla-dos-meses-perdidas-acciones, porque este artículo lo enlaza
-- (/blog/regla-dos-meses-perdidas-acciones, línea 108). Si se publica antes, ese enlace da «no encontrado».
-- Fuentes (comprobadas el 2026-10-17 y de nuevo el 2026-10-26):
--   LIRPF arts. 46 y 49 (dos grupos; compensación entre sí; 25 %; 4 años; cuantía máxima):
--     https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764
--   AEAT Manual práctico Renta 2025, integración y compensación en la base imponible del ahorro (fases 1 y 2; fase 2.ª, regla 2.º: el 25 % es un límite conjunto para las pérdidas del año y las de años anteriores):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c12-integracion-compensacion-rentas/reglas-integracion-compensacion-rentas/integracion-compensacion-rentas-base-imponible-ahorro.html
--   AEAT caso práctico cap. 12:
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c12-integracion-compensacion-rentas/caso-practico.html
--   AEAT Manual de ayuda Renta 2025, apartado 8.1.3 (base imponible del ahorro):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-ayuda-presentacion/irpf-2025/8-cumplimentacion-irpf/8_1-base-imponible-general-base-ahorro/8_1_3-base-imponible-ahorro.html
--   AEAT Manual de ayuda Renta 2025, apartado 8.1.4 (partidas negativas de ejercicios anteriores):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-ayuda-presentacion/irpf-2025/8-cumplimentacion-irpf/8_1-base-imponible-general-base-ahorro/8_1_4-compensaciones-partidas-negativas-base-ahorro.html
--   LIRPF art. 33.5.f y AEAT, pérdidas que no se computan (regla de los dos meses):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c11-ganancias-perdidas-patrimoniales/ganancias-perdidas-patrimoniales-que-no-bi/perdidas-patrimoniales-que-no-se-tales.html
--   Manual Renta 2026: la ruta irpf-2026 sigue dando 404 a 2026-10-26; las fuentes son las de la Renta 2025.
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'compensar-perdidas-ganancias-renta',
  'Compensar pérdidas y ganancias en la Renta: el límite del 25 % y los 4 años',
  'Las pérdidas en bolsa restan en la Renta, pero con reglas: se compensan primero entre ventas, contra dividendos solo hasta el 25 % y lo que sobra se arrastra cuatro años. Te lo explicamos con un ejemplo.',
$body$Actualizado el 27 de octubre de 2026. Basado en la Ley del IRPF y en los manuales de la Renta 2025 de la Agencia Tributaria.

Un año malo en bolsa tiene una ventaja en la Renta: las pérdidas pueden restar de otras rentas y bajar lo que pagas. Pero no restan de cualquier cosa ni sin límite. Hay dos reglas que conviene entender bien: el **límite del 25 %** entre ventas y dividendos, y el **plazo de cuatro años** para aprovechar lo que sobre.

## Qué se puede compensar con qué

Todo esto ocurre dentro de la base imponible del ahorro. Según la Ley del IRPF (artículo 46), esa base tiene dos grandes grupos de rentas:

- **Rendimientos del capital mobiliario:** dividendos, intereses de cuentas y depósitos, cupones de bonos y otros rendimientos similares.
- **Ganancias y pérdidas patrimoniales por transmisiones:** lo que ganas o pierdes al vender acciones, ETF, fondos u otros elementos patrimoniales.

El artículo 49 manda primero compensar cada grupo **exclusivamente consigo mismo** dentro del año. Si vendes unas acciones con 3.000 € de ganancia y otras con 1.000 € de pérdida, el saldo de ventas es de 2.000 €. En esa compensación dentro del mismo grupo no hay ningún límite.

Lo mismo pasa con los rendimientos: todos los dividendos e intereses del año se suman y restan entre sí y dan un único saldo.

## El límite del 25 % entre ventas y dividendos

El límite aparece cuando uno de los dos grupos queda en negativo y quieres usarlo contra el otro.

### Pérdidas en ventas contra dividendos e intereses

Si tus ventas del año dan saldo negativo, esa pérdida puede compensarse con el saldo positivo de dividendos e intereses del mismo año, pero **solo hasta el 25 % de ese saldo positivo**. Con 4.000 € de dividendos, como mucho puedes restarles 1.000 € de pérdidas en ventas.

### Rendimientos negativos contra ganancias

La regla funciona igual al revés. Si el saldo de rendimientos sale negativo, cosa menos habitual, se compensa con el saldo positivo de ganancias del mismo año con el mismo límite del 25 %.

## Lo que sobra se arrastra cuatro años

Si después de esas compensaciones todavía queda saldo negativo, no se pierde ese año. La ley permite compensarlo en los **cuatro años siguientes**, siguiendo el mismo orden.

### El orden de compensación

Una pérdida en ventas pendiente de años anteriores se compensa primero con el saldo positivo de ganancias del año, después de restarle los rendimientos negativos del año que se hayan compensado con él. Si sobra, se compensa con el saldo positivo de rendimientos, pero dentro del mismo límite del 25 %: ese 25 % es uno solo para todo el año y lo comparten las pérdidas del propio año y las de años anteriores. Si las pérdidas del año ya lo han agotado, las pendientes no pueden restar nada de los dividendos ese año. La Agencia Tributaria lo explica en dos fases: primero se compensan las rentas del propio año y después las partidas negativas pendientes de ejercicios anteriores.

### Hay que usar el máximo cada año

No puedes elegir en qué año te viene mejor aplicar las pérdidas. El artículo 49.2 obliga a compensarlas **en la cuantía máxima que permita cada ejercicio**. Si un año tienes ganancias suficientes, tienes que gastar ahí las pérdidas pendientes, aunque preferirías guardarlas.

### Qué pasa al quinto año

Lo que no hayas compensado dentro de esos cuatro años se pierde. La ley también impide alargar el plazo acumulando esas pérdidas con otras más recientes. Cada pérdida tiene su propio reloj, que empieza el año siguiente al que se generó.

## Un ejemplo paso a paso

Los importes son inventados para ilustrar el cálculo. No tiene en cuenta comisiones ni otras rentas, y el segundo año se ha elegido sin dividendos para que se vea claro.

En 2025:

- Vendes unas acciones con 2.000 € de ganancia y otras con 10.000 € de pérdida. El saldo de ventas es de 8.000 € negativos.
- Cobras 4.000 € de dividendos. El 25 % de ese saldo positivo es 1.000 €.
- Compensas 1.000 € de la pérdida con los dividendos. Tributan 3.000 € de dividendos y nada por las ventas.
- Quedan 7.000 € de pérdidas pendientes, que puedes usar de 2026 a 2029.

En 2026:

- Vendes con 5.000 € de ganancia y no cobras dividendos.
- Esos 5.000 € se compensan con las pérdidas pendientes. Por las ventas no tributas nada.
- Quedan 2.000 € pendientes.

De 2027 a 2029:

- Los 2.000 € siguen disponibles y se aplican en cuanto haya saldo positivo, con las mismas reglas.
- Si al acabar 2029 no los has usado, se pierden.

### Un caso aparte: el 25 % ya gastado

Otro ejemplo, independiente del anterior. Un año tienes 4.000 € de dividendos, tus ventas del propio año dan 1.000 € de pérdida y arrastras 5.000 € de pérdidas en ventas de años anteriores. No hay ganancias en ventas ese año.

- El 25 % de los dividendos es 1.000 €.
- La pérdida del propio año, 1.000 €, se compensa primero con los dividendos y agota ese límite.
- Las pérdidas pendientes de años anteriores no pueden restar nada de los dividendos ese año, porque el 25 % es uno solo y ya está gastado.
- Tributan 3.000 € de dividendos y siguen pendientes los 5.000 € (dentro de su plazo de cuatro años).

## Dónde se ve en Renta WEB

La compensación de las rentas del año la hace Renta WEB al calcular la base imponible del ahorro. Las pérdidas pendientes de años anteriores van en el apartado dedicado a la compensación de partidas negativas de ejercicios anteriores en la base del ahorro. Los números de casilla cambian de un año a otro, así que guíate por el nombre del apartado. El manual de ayuda de la Renta 2025 lo explica en sus apartados 8.1.3 y 8.1.4.

Revisa que el borrador recoge bien las pérdidas pendientes de declaraciones anteriores. Si en la Renta de un año antiguo declaraste pérdidas que no pudiste usar, comprueba que siguen apareciendo mientras estén dentro del plazo.

## Errores habituales

- **Contar pérdidas que no computan.** Si vendiste con pérdidas y recompraste el mismo valor en los dos meses anteriores o posteriores (un año si no cotiza), esa pérdida no se integra ese año: se aplaza hasta que vendas de forma definitiva los valores recomprados. Lo explicamos en el artículo sobre la [regla de los dos meses](/blog/regla-dos-meses-perdidas-acciones).
- **Olvidar las pérdidas de años anteriores.** Si no las arrastras, pagas de más.
- **Pensar que restan de la nómina.** Estas compensaciones son dentro de la base del ahorro. Las pérdidas por vender acciones no rebajan el IRPF de tu sueldo.
- **Calcular mal la pérdida de partida.** El coste de cada venta se calcula por FIFO: se consideran vendidas primero las acciones compradas antes. Lo contamos en [coste medio frente a FIFO](/blog/coste-medio-vs-fifo-hacienda).

## Calcula tus ganancias y pérdidas del año

La [calculadora de plusvalías de Trazza](/calculadora-plusvalias) es gratuita y no pide registro. Calcula la ganancia o pérdida de cada venta con FIFO y aplica la regla de los dos meses, así que te da un punto de partida antes de aplicar las compensaciones de este artículo. Si has encadenado varias recompras del mismo valor, revisa a mano cuándo se libera cada pérdida aplazada. La compensación del 25 % y el arrastre de pérdidas de años anteriores tendrás que revisarlos en Renta WEB. Si además operas con un broker extranjero, te puede interesar [cómo declarar dividendos y ventas de un broker extranjero](/blog/declarar-dividendos-ventas-broker-extranjero).

## Sigue leyendo

- [La regla de los dos meses](/blog/regla-dos-meses-perdidas-acciones): cuándo una pérdida no cuenta porque has recomprado el mismo valor.
- [Retención de dividendos por país](/blog/retencion-dividendos-por-pais-doble-imposicion): los dividendos también van a la base del ahorro, y lo retenido fuera se recupera aparte.
- [Guías por broker](/guias): cómo exportar las operaciones de tu broker para declararlas.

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
