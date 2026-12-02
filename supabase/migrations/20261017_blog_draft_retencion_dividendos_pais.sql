-- BORRADOR del blog (published = false). Captación Renta.
-- Búsquedas objetivo: "retención dividendos Estados Unidos España", "doble imposición dividendos Suiza",
--   y secundarias "retención dividendos Alemania", "retención dividendos Francia".
-- No publica nada (RLS solo deja leer published = true).
-- AVISO ANTES DE PUBLICAR O ACTUALIZAR: revisar si el Tribunal Supremo ha resuelto los RCA 6744/2025 y 7734/2025
--   (admitidos por ATS 7955/2026 y ATS 7953/2026). Si fija doctrina, hay que reescribir el apartado "Cuánto deduce Hacienda"
--   y el ejemplo suizo.
-- Fuentes (comprobadas el 2026-10-17, el 2026-10-26 y el 2026-10-27; las clave van en este comentario):
--   AEAT Manual práctico Renta 2025, deducción por doble imposición internacional (art. 80 LIRPF):
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-practicos/irpf-2025/c18-cuota-liquida-resultante-autoliquidacion/deducciones-cuota-liquida-total/deduccion-doble-imposicion-internacional/objeto-regimen-general-deduccion.html
--   AEAT Manual de ayuda Renta 2025, cumplimentación de la deducción:
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/manuales-ayuda-presentacion/irpf-2025/8-cumplimentacion-irpf/8_7-cuota-liquida-cuota-resultante-autoliquidacion/8_7_3-cuota-resultante-autoliquidacion/8_7_3_1-deduccion-doble-imposicion-internacional.html
--   Convenio España-EE. UU. (art. 10, redacción del Protocolo de 2013): https://www.boe.es/buscar/act.php?id=BOE-A-1990-30940 y https://www.boe.es/eli/es/ai/2013/01/14/(1)
--   IRS, 30 % por defecto y tipo reducido con W-8BEN: https://www.irs.gov/individuals/international-taxpayers/federal-income-tax-withholding-and-reporting-on-other-kinds-of-us-source-income-paid-to-nonresident-aliens
--     y https://www.irs.gov/individuals/international-taxpayers/claiming-tax-treaty-benefits
--   Convenio España-Alemania 2011 (art. 10 dividendos, art. 22): https://www.boe.es/buscar/act.php?id=BOE-A-2012-10212
--   BZSt, 26,375 % y devolución hasta el tipo del convenio: https://www.bzst.de/DE/Unternehmen/Kapitalertraege/Kapitalertragsteuerentlastung/Sonderkonstellation/Erstattungsverfahren_50c/erstattungsverfahren_50c_node.html
--   Convenio España-Francia 1995 (art. 10): https://www.boe.es/buscar/act.php?id=BOE-A-1997-12729
--   Administración francesa, 12,8 % a personas físicas no residentes: https://www.impots.gouv.fr/international-particulier/mes-dividendes
--     y BOFiP BOI-RPPM-RCM-30-30-10-20: https://bofip.impots.gouv.fr/bofip/2674-PGP.html/identifiant%3DBOI-RPPM-RCM-30-30-10-20-20220629
--   Convenio España-Suiza (art. 10): https://www.boe.es/eli/es/ai/1966/04/26/(1)/con
--   Tope del convenio en la deducción española: artículo de eliminación de la doble imposición de cada convenio
--     (España permite deducir el impuesto pagado sobre rentas que "con arreglo a las disposiciones del presente
--     Convenio" pueden gravarse en el otro Estado): Suiza art. 23.1.a (BOE-A-1967-3470,
--     https://www.boe.es/buscar/act.php?id=BOE-A-1967-3470), en la redacción del art. 7 del Protocolo de 2011
--     (BOE-A-2013-6151, https://www.boe.es/diario_boe/txt.php?id=BOE-A-2013-6151); Alemania art. 22.1.a (BOE-A-2012-10212).
--   Criterio de la AEAT sobre el tope, fuente directa: folleto AEAT "Residentes fiscales en España con rentas procedentes de Suiza",
--     apartado Dividendos (artículo 10 CDI): "tendría derecho a aplicar en España en el IRPF la deducción por doble imposición
--     internacional hasta ese límite" (15 % del bruto). Comprobado el 2026-10-27:
--     https://sede.agenciatributaria.gob.es/Sede/ayuda/manuales-videos-folletos/folletos/folletos-residentes-rentas-extranjeras/suiza.html
--     En la misma línea, DGT V2614-22 (IRPF, art. 23 CDI España-Suiza; rentas del trabajo, no dividendos): lo cobrado en Suiza
--     de forma no conforme al convenio no da derecho a la deducción y se pide a Suiza. Para EE. UU., Alemania y Francia no se ha
--     encontrado fuente AEAT/DGT tan directa en IRPF: por eso el texto dice "según el criterio de la AEAT".
--   En contra, en el IRPF: STSJ Madrid (Sala C-A, Secc. 4.ª) 30/2026, de 26-01-2026,
--     rec. 456/2023, ECLI:ES:TSJM:2026:753 (Roj: STSJ M 753/2026), Id Cendoj 28079330042026100024 (ficha en CENDOJ:
--     https://www.poderjudicial.es/search/AN/openDocument/a008700a9d710a15a0a8778d75e36f0d/20260226).
--     Solo se cita esta sentencia: es la única verificada en CENDOJ.
--     Texto y metadatos verificados en el PDF de CENDOJ el 2026-10-26; firmeza NO verificada; la propia sentencia dice que cabe recurso de casación.
--   Tribunal Supremo, Sala 3.ª, autos de admisión de 09-09-2026 (verificados en CENDOJ el 2026-10-26). Cuestión: si, para dividendos
--     de una entidad francesa cobrados a través de una sociedad en Luxemburgo, el límite de la deducción se rige solo por la ley del IRPF
--     o por el tipo máximo del CDI España-Francia:
--     ATS 7955/2026, ECLI:ES:TS:2026:7955A, RCA 6744/2025: https://www.poderjudicial.es/search/openDocument/1b2b5495adc9b939a0a8778d75e36f0d/20260924
--     ATS 7953/2026, ECLI:ES:TS:2026:7953A, RCA 7734/2025: https://www.poderjudicial.es/search/openDocument/328c1e39d4a80a5fa0a8778d75e36f0d/20260924
--   ESTV, formulario 90 (residentes en España), devolución del 20 %: https://www.estv.admin.ch/de/spanien
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'retencion-dividendos-por-pais-doble-imposicion',
  'Retención de dividendos por país: qué recuperas en la Renta y qué tienes que reclamar fuera',
  'Si cobras dividendos de Estados Unidos, Alemania, Francia o Suiza, tributan dos veces: allí y en España. Cuánto retiene cada país, cuánto te deduce Hacienda y cómo se pide lo que el otro país ha retenido de más.',
$body$Actualizado el 27 de octubre de 2026. Basado en la Ley del IRPF, en los convenios para evitar la doble imposición publicados en el BOE y en el manual de la Renta 2025 de la Agencia Tributaria.

Cuando cobras un dividendo de una empresa extranjera, el país de la empresa suele quedarse una parte antes de que llegue a tu cuenta. Después, en España, ese dividendo tributa otra vez en la Renta. Para que no pagues dos veces lo mismo existe la deducción por doble imposición internacional, pero no lo recupera todo: según el país, una parte solo se puede pedir al propio país de origen.

## Cómo funciona la doble retención

- **En el país de origen:** cada país aplica su retención a los dividendos que pagan sus empresas a no residentes.
- **El convenio pone un tope:** España tiene convenios con Estados Unidos, Alemania, Francia y Suiza que limitan lo que ese país puede quedarse de un dividendo pagado a un residente en España. En los cuatro, el tope general para un inversor particular es del **15 % del importe bruto**.
- **En España:** el dividendo bruto se declara como rendimiento del capital mobiliario en la base del ahorro, y lo pagado fuera se recupera con la deducción por doble imposición internacional.

## Cuánto deduce Hacienda

Según el artículo 80 de la Ley del IRPF, que el manual de la Renta de la AEAT recoge, la deducción es la menor de dos cantidades:

- Lo que has pagado de verdad en el extranjero por un impuesto equivalente al IRPF. La Agencia Tributaria aplica además un tope: como máximo, lo que permite el convenio (normalmente, el 15 % del bruto). Los convenios solo obligan a España a deducir el impuesto que el otro país puede cobrar con arreglo al propio convenio: con Suiza, por ejemplo, el artículo 23; con Alemania, el artículo 22. Si Suiza te retiene 350 € de un dividendo de 1.000 €, lo deducible es como mucho 150 €, no 350 €. Este tope es el criterio de la Agencia Tributaria. El Tribunal Superior de Justicia de Madrid lo rechazó en el IRPF en su sentencia 30/2026, de 26 de enero de 2026, contra la que cabía recurso de casación, y admite deducir todo lo pagado fuera, con el límite de lo que ese dividendo paga en España. El Tribunal Supremo admitió el 9 de septiembre de 2026 dos recursos de casación sobre un caso muy parecido, el de dividendos de una empresa francesa cobrados a través de una sociedad en Luxemburgo, para decidir si el límite de la deducción lo marca solo la ley del IRPF o el tipo máximo del convenio. Cuando resuelva, el criterio puede cambiar. Mientras tanto, lo prudente es deducir hasta el tope y reclamar el exceso al país de origen; si quieres deducir más, consúltalo con un asesor.
- El resultado de aplicar tu tipo medio efectivo de gravamen del ahorro a ese dividendo extranjero. En la práctica, lo que ese dividendo paga en España.

La deducción se declara en el apartado de la deducción por doble imposición internacional por rentas obtenidas y gravadas en el extranjero, dentro del cálculo de la cuota. Los dividendos van en el apartado de rendimientos del capital mobiliario. Los números de casilla cambian de un año a otro: guíate por el nombre del apartado en Renta WEB.

## El exceso sobre el convenio se reclama fuera

Si el país de origen retiene más del 15 % que permite el convenio, la diferencia no es un impuesto que ese país tenga derecho a cobrarte según el convenio. Según el criterio de la AEAT, esa diferencia no entra en la deducción española, así que para recuperarla hay que pedírsela a ese país, con su propio procedimiento.

## Estados Unidos: 15 % con el W-8BEN

Estados Unidos retiene por defecto un 30 % a los no residentes, según el IRS. Si eres residente en España y entregas a tu broker el formulario **W-8BEN**, se aplica el tipo del convenio: 15 %. Ese 15 % coincide con el tope, así que en principio lo recuperas en la Renta con la deducción y no hay nada que reclamar.

Si no has presentado el W-8BEN y te han retenido el 30 %, la mitad está por encima del convenio. Lo práctico es revisar con tu broker que el formulario está en vigor antes de cobrar los siguientes dividendos.

## Alemania: 26,375 %, de los que recuperas en España el 15 % según el criterio de la AEAT

Alemania retiene un 25 % más el recargo de solidaridad del 5,5 % sobre esa cantidad: en total, el 26,375 %, según la administración tributaria federal alemana (BZSt). El convenio limita la tributación en Alemania al 15 %. Esos 11,375 puntos de diferencia se piden a Alemania: el BZSt devuelve lo retenido por encima del tipo del convenio.

## Francia: lo que dice la administración francesa

La administración francesa indica que a las personas físicas no residentes se les aplica una retención del **12,8 %** sobre los dividendos, salvo que un convenio prevea algo más favorable. El convenio con España fija un tope del 15 %, así que con el 12,8 % no hay exceso que reclamar: todo lo retenido entra en la deducción, con el límite de lo que el dividendo pague en España.

Si en tu extracto ves una retención francesa distinta del 12,8 %, consúltalo con tu broker: puede depender de la documentación de residencia que tenga de ti.

## Suiza: 35 %, y el 20 % se reclama a Suiza

Suiza retiene un 35 % sobre los dividendos de sus empresas. El convenio con España limita la tributación en Suiza al 15 %. La diferencia, el 20 % del dividendo bruto, se reclama a la administración tributaria suiza (ESTV) con el formulario 90, el específico para residentes en España.

Según el criterio de la AEAT, ese 20 % no entra en la deducción española. Si no lo reclamas a Suiza, lo pierdes.

## Un ejemplo con números

Importes inventados para ilustrar el cálculo. Se supone que este dividendo es tu única renta del ahorro del año, para que tribute entero al 19 %. Cobras un dividendo bruto de 1.000 € de una empresa suiza:

- Suiza retiene el 35 %: 350 €. Te llegan 650 €.
- En la Renta declaras 1.000 € de dividendo. Al tipo del primer tramo del ahorro, el 19 %, España calcula 190 € de impuesto sobre ese dividendo.
- Según el criterio de la AEAT, la deducción por doble imposición recupera hasta 150 €, el 15 % que permite el convenio. Pagas en España 40 €.
- Los otros 200 € retenidos de más se reclaman a Suiza con el formulario 90.
- Coste total si reclamas a Suiza: Suiza te devuelve 200 € y lo pagado allí queda en 150 €. La deducción es de 150 € con cualquiera de los dos criterios, el de la AEAT y el de la sentencia del TSJ de Madrid, y pagas 40 € en España. En total, 150 € + 40 € = 190 €.
- Coste total si no reclamas: con el criterio de la AEAT deduces 150 € y pagas 40 € en España, así que en total pagas 350 € + 40 € = 390 €. Con el criterio de la sentencia del TSJ de Madrid, contra la que cabía recurso de casación y que la AEAT no aplica, la deducción sería lo menor entre lo pagado en Suiza (350 €) y lo que el dividendo paga en España (190 €): 190 €, y no pagarías nada en España. En total, 350 €. Aun así, sigues pagando 160 € más que si reclamas.
- La sentencia solo cambia algo si no reclamas a Suiza. Deducir 190 € y además cobrar la devolución suiza es deducir de más: Hacienda lo regularizaría y te cobraría intereses de demora.

## Calcula tu caso

La [calculadora de dividendos de Trazza](/calculadora-dividendos) hace estas cuentas para un residente en España: parte de lo invertido y de la rentabilidad por dividendo, aplica la retención en origen del país que elijas (o la que escribas tú), calcula el IRPF por tramos del ahorro y la deducción por doble imposición (criterio de la AEAT), que limita a lo menor entre lo retenido fuera, el tope del convenio y lo que paga el dividendo en España. Lo retenido fuera que la Renta no devuelve lo muestra aparte.

## Sigue leyendo

- [Cómo declarar dividendos y ventas de un broker extranjero](/blog/declarar-dividendos-ventas-broker-extranjero): dónde va cada importe en la Renta.
- [Cómo compensar pérdidas y ganancias en la Renta](/blog/compensar-perdidas-ganancias-renta): las pérdidas por ventas pueden restar de tus dividendos, con un límite del 25 %.
- [Guías por broker](/guias): cómo sacar de tu broker los dividendos cobrados y lo retenido en origen.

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
