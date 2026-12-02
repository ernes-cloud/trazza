-- BORRADOR del blog (published = false). Captación: plazo del 720/721 (1 ene - 31 mar).
-- Búsquedas objetivo: "modelo 720 DEGIRO", "modelo 720 Interactive Brokers", "modelo 721 cripto".
-- No publica nada (RLS solo deja leer published = true). El owner revisa y publica.
-- Antes de publicar (comprobaciones del autor, no forman parte del post):
--   - Comprobar que la AEAT no ha cambiado umbrales ni plazos para la campaña de 2027.
--   - No se afirma la situación de ningún broker concreto; para hacerlo hace falta fuente oficial por broker.
-- Fuentes (comprobadas el 2026-10-17):
--   AEAT 720 FAQ obligados: https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-720-decla_____sobre-bienes-derechos-extranjero_/preguntas-frecuentes/contribuyentes-obligados-declarar.html
--   AEAT 720 FAQ límite 50.000 / saldo 31-dic y saldo medio 4T: https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-720-decla_____sobre-bienes-derechos-extranjero_/preguntas-frecuentes/forma-calcular-limite-que-obliga-declarar.html
--   AEAT 720 FAQ frecuencia (+20.000 por bloque): https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-720-decla_____sobre-bienes-derechos-extranjero_/preguntas-frecuentes/frecuencia-presentacion-declaracion.html
--   AEAT 720 FAQ valoración: https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-720-decla_____sobre-bienes-derechos-extranjero_/preguntas-frecuentes/valoracion.html
--   AEAT 720 plazo: https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-720-decla_____sobre-bienes-derechos-extranjero_/plazos-presentacion.html
--   AEAT 720 FAQ sanciones (Ley 5/2022, STJUE C-788/19, arts. 198-199 LGT, tres bloques): https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-720-decla_____sobre-bienes-derechos-extranjero_/preguntas-frecuentes/sanciones-efectos.html
--   Ley 5/2022 (BOE): https://www.boe.es/buscar/act.php?id=BOE-A-2022-3712
--   STJUE C-788/19: https://eur-lex.europa.eu/legal-content/ES/TXT/HTML/?uri=CELEX%3A62019CJ0788
--   Orden HAP/72/2013 (modelo 720), listada en: https://sede.agenciatributaria.gob.es/Sede/declaraciones-informativas-otros-impuestos-tasas/campana-declaraciones-informativas-2025/normativa/modelo-720.html
--   AEAT 721 FAQ obligados y custodia: https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-721-decla-sobre-monedas-extranjero/preguntas-frecuentes-sobre-modelo-721.html
--   AEAT 721 FAQ umbral 50.000 a 31-dic: https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-721-decla-sobre-monedas-extranjero/preguntas-frecuentes-sobre-modelo-721/respecto-que-monedas-virtuales-no-informacion.html
--   AEAT 721 FAQ plazo y +20.000: https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-721-decla-sobre-monedas-extranjero/preguntas-frecuentes-sobre-modelo-721/plazo-presentacion-modelo-721.html
--   Orden HFP/886/2023 (modelo 721): https://www.boe.es/diario_boe/txt.php?id=BOE-A-2023-17429
--   RGAT (RD 1065/2007), arts. 42 bis.1 y .5 y 42 ter.1, .2 y .5 (cuentas "situadas en el extranjero",
--   valores "depositados o situados en el extranjero"; obligación en todo caso por extinción de titularidad/cancelación):
--     https://www.boe.es/buscar/act.php?id=BOE-A-2007-15984
--     (el apartado que obliga por extinción es el 5 de cada artículo; el 4 recoge las exoneraciones)
--   AEAT 196 FAQ (las sucursales en España de entidades extranjeras informan de sus cuentas en el 196):
--     https://sede.agenciatributaria.gob.es/Sede/todas-gestiones/impuestos-tasas/declaraciones-informativas/modelo-196-decla_____uentas-toda-clase-financieras_/preguntas-frecuentes-modelo-196.html
--   AEAT 720 FAQ obligados (art. 93 LIRPF, impatriados, no obligados): ver primera URL de la lista.
--   TEAC 00/04244/2021, de 12-05-2022 (art. 39.2 LIRPF sigue aplicándose, con las reglas generales de prescripción):
--     https://serviciostelematicosext.hacienda.gob.es/TEAC/DYCTEA/criterio.aspx?id=00%2F04244%2F2021%2F00%2F0%2F1
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'modelo-720-721-broker-extranjero',
  'Modelo 720 y 721 con un broker extranjero: cuándo tienes que presentarlos',
  'Si tienes acciones o efectivo en un broker de fuera de España, o criptomonedas en un exchange extranjero, puede que tengas que presentar el 720 o el 721 entre el 1 de enero y el 31 de marzo. Umbrales, plazos y qué pasa si no lo presentas, según la Agencia Tributaria.',
$body$Actualizado el 17 de octubre de 2026. Basado en las preguntas frecuentes de la Agencia Tributaria sobre los modelos 720 y 721.

Si inviertes desde España con un broker de fuera, en enero aparece la misma pregunta: ¿tengo que presentar el modelo 720? Y si tienes criptomonedas en un exchange extranjero, el modelo 721. Son declaraciones informativas: no se paga nada por presentarlas, solo se informa a Hacienda de lo que tienes fuera. Aquí tienes lo que dice la Agencia Tributaria.

## Quién tiene que presentarlos

Las personas físicas residentes en España, entre otros obligados. La AEAT incluye a todos los contribuyentes que tributan en el IRPF por toda su renta. No depende de si has ganado o perdido dinero, sino de lo que tienes fuera y de cuánto vale. Según la AEAT, quienes están acogidos al régimen especial de trabajadores desplazados a España (artículo 93 de la Ley del IRPF) no están obligados, porque no tributan por toda su renta.

## Modelo 720: tres bloques, cada uno con su umbral

El 720 se divide en tres bloques de información, y cada uno es una obligación distinta:

- **Cuentas en entidades financieras situadas en el extranjero.** Aquí entra el efectivo.
- **Valores, derechos, seguros y rentas depositados, gestionados u obtenidos en el extranjero.** Aquí entran las acciones, los ETF y los fondos.
- **Inmuebles y derechos sobre inmuebles situados en el extranjero.**

Cada bloque se mira por separado: solo hay que declarar un bloque si su valor conjunto supera **50.000 €**. Puedes estar obligado por los valores y no por las cuentas, o al revés.

### Cómo se calcula el umbral

- **Cuentas:** cuenta el saldo a 31 de diciembre o el saldo medio del último trimestre; basta con que cualquiera de los dos, sumando todas tus cuentas en el extranjero, supere 50.000 €. Según un ejemplo de la propia AEAT, haber superado los 50.000 € en algún momento del año no obliga si ni el saldo a 31 de diciembre ni el saldo medio del último trimestre los superan. Si la cuenta está en otra divisa, se convierte al tipo de cambio del 31 de diciembre.
- **Acciones y participaciones cotizadas en un mercado organizado extranjero:** se pueden valorar por su cotización a 31 de diciembre, o por los métodos de la Ley del Impuesto sobre el Patrimonio.

### Cuándo hay que volver a presentarlo

Una vez presentado, no hay que repetir cada año. Solo vuelve a ser obligatorio cuando el valor conjunto de un bloque **aumenta en más de 20.000 €** respecto al que te obligó a presentar la última declaración. El incremento se mira bloque a bloque.

Hay otra causa que obliga aunque el valor no haya subido: dejar de ser titular de algo que ya declaraste. El Reglamento General de gestión e inspección tributaria (artículos 42 bis y 42 ter, apartado 5 de cada uno) obliga en todo caso a declarar la cancelación de cuentas y la extinción de la titularidad de valores. Por ejemplo, si en 2026 cierras tu cuenta en un broker extranjero que ya declaraste y traspasas todo a un broker español, tienes que presentar el 720 de 2026 para informar de esa cancelación, aunque a 31 de diciembre ya no tengas nada fuera.

## Plazo: del 1 de enero al 31 de marzo

El 720 se presenta entre el 1 de enero y el 31 de marzo del año siguiente al que se refiere la información. Por ejemplo, lo que tenías a 31 de diciembre de 2026 se declara entre enero y marzo de 2027. El 721 tiene el mismo plazo.

## ¿Mi broker cuenta como extranjero?

Lo que cuenta es dónde está la entidad en la que tienes la cuenta y dónde están depositados tus valores, no la marca del broker ni si la web está en español. El reglamento habla de cuentas en entidades situadas en el extranjero y de valores depositados o situados en el extranjero. Si tu broker extranjero opera a través de una sucursal en España y tu cuenta está abierta en esa sucursal, la cuenta no está situada en el extranjero: según la AEAT, esas sucursales informan de sus cuentas en el modelo 196, y esa cuenta no va en el 720. Algunos brokers extranjeros operan en España a través de una sucursal; otros prestan servicio desde otro país. Si en tu broker hay que presentar el 720 o no es algo que debes comprobar tú: mira en tu contrato y en los documentos fiscales del broker qué entidad custodia tus valores y en qué país, y consúltalo con un asesor si tienes dudas. En este artículo no damos por hecha la situación de ningún broker concreto.

Recuerda que valores y efectivo son bloques distintos. Con un broker extranjero puedes tener que declarar las acciones, el efectivo, los dos o ninguno, según el valor de cada bloque.

## Modelo 721: criptomonedas custodiadas en el extranjero

El 721 es la declaración informativa sobre monedas virtuales situadas en el extranjero. Según la AEAT, hay obligación cuando se cumplen dos requisitos:

- Las criptomonedas están **custodiadas por un tercero**: una persona o entidad que guarda las claves privadas por ti y te permite mantener, almacenar y transferir tus monedas. Por ejemplo, un exchange.
- Ese custodio **no es residente en España** ni un establecimiento permanente en España.

El umbral es de **50.000 €** sumando el valor en euros a 31 de diciembre de todas tus criptomonedas en custodios extranjeros. Si lo superas, se declaran todas. Como en el 720, en los años siguientes solo hay que volver a presentarlo si ese valor aumenta en más de 20.000 € respecto a la última declaración. Y hay una excepción a tener en cuenta: si presentaste el 721 en un año y después vendes todas esas monedas antes del 31 de diciembre, tienes que presentarlo ese año para informar de la extinción, aunque ya no superes el umbral.

## Qué pasa si no lo presentas

Hasta 2022, el 720 tenía un régimen de sanciones propio, con multas fijas por cada dato, una multa del 150 % y la posibilidad de tratar lo no declarado como ganancia no justificada sin límite de prescripción. El Tribunal de Justicia de la Unión Europea, en su sentencia de 27 de enero de 2022 (asunto C-788/19), declaró contrarias al Derecho europeo esas multas y la falta de prescripción.

La sentencia no eliminó la ganancia patrimonial no justificada en sí. El Tribunal Económico-Administrativo Central (resolución 00/04244/2021, de 12 de mayo de 2022) la sigue aplicando, pero con las reglas generales de prescripción: puedes defenderte acreditando que los bienes se compraron con rentas de años ya prescritos.

Tras esa sentencia, la Ley 5/2022 eliminó el régimen específico. Hoy, según la AEAT, al 720 se le aplica el régimen general de la Ley General Tributaria: la infracción por no presentar en plazo una declaración sin perjuicio económico para Hacienda (artículo 198) o por presentarla de forma incompleta, inexacta o falsa (artículo 199). Las sanciones se aplican de forma independiente para cada uno de los tres bloques.

Que las sanciones sean menores no quita la obligación: si superas el umbral, hay que presentarlo.

## Antes del 31 de diciembre

- **Anota el valor de cada bloque a 31 de diciembre** y, para las cuentas, el saldo medio del último trimestre.
- **Comprueba qué entidad custodia tus valores y tu efectivo** en cada broker.
- **Si tienes criptomonedas en exchanges**, anota el valor en euros de todas a 31 de diciembre.
- **Guarda los datos de la última declaración** que presentaste: los necesitas para saber si has subido más de 20.000 €.

Si además tienes que declarar ventas y dividendos de esos brokers en la Renta, en nuestras [guías por broker](/guias) explicamos cómo exportar las operaciones de DEGIRO, Interactive Brokers, Trading 212, MyInvestor y Binance.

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
