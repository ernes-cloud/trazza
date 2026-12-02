-- BORRADOR del blog (published = false). Captación para la Renta 2026.
-- Búsqueda objetivo: declarar intereses cuenta remunerada extranjero / intereses broker renta.
-- No publica nada: queda oculto (RLS solo deja leer published = true) hasta que
-- el owner lo revise y lo publique desde el admin.
-- Si se vuelve a ejecutar, solo actualiza el texto mientras siga sin publicar.
-- Antes de publicar (comprobaciones del autor, no forman parte del post):
--   - Revisar que el manual de la Renta 2026 no cambia nada respecto al de 2025.
--   - Si aún no están publicados los borradores del Modelo 720/721 (20261017_blog_draft_modelo_720_721.sql)
--     o compensación de pérdidas (20261017_blog_draft_compensar_perdidas.sql),
--     quitar o ajustar los enlaces a /blog/modelo-720-721-broker-extranjero
--     y /blog/compensar-perdidas-ganancias-renta.
-- Fuentes (comprobadas el 2026-12-01):
--   LIRPF art. 25.2 (rendimientos por cesión a terceros de capitales propios),
--   art. 46 (renta del ahorro), arts. 66 y 76 (escala del ahorro, incluido tramo
--   del 30 % por encima de 300.000 €), arts. 99 y 101.6 (retención del 19 %),
--   art. 80 (deducción por doble imposición internacional), arts. 96.2 y 96.3
--   (obligación de declarar):
--     https://www.boe.es/buscar/act.php?id=BOE-A-2006-20764#a25
--   DA 18ª LGT y art. 42 bis RGAT (Modelo 720 para cuentas en el extranjero > 50.000 €).
INSERT INTO blog_posts (slug, title, excerpt, content, published)
VALUES (
  'declarar-intereses-cuentas-remuneradas-brokers-renta',
  'Cómo declarar intereses de cuentas remuneradas y brokers en la Renta',
  'Cómo tributan los intereses de cuentas remuneradas y del efectivo en brokers en España, qué cambia si la entidad es extranjera sin retención y cómo declararlos en el IRPF.',
$body$Actualizado el 1 de diciembre de 2026. Basado en la Ley del IRPF (Ley 35/2006) y en el Manual práctico de la Renta de la Agencia Tributaria.

Cada vez más inversores residentes en España tienen parte de su liquidez en cuentas remuneradas o en el saldo en efectivo de un broker. Cuando la entidad tiene sucursal en España y te practica la retención del 19 %, los intereses suelen venir ya cargados en el borrador. Cuando la cuenta o el broker están fuera de España, lo normal es que no aparezcan y tengas que incluirlos a mano.

## Qué son fiscalmente los intereses del efectivo

Si el dinero está en una cuenta remunerada o en un depósito bancario, los intereses que cobras son **rendimientos del capital mobiliario** por cesión a terceros de capitales propios (artículo 25.2 de la Ley del IRPF).

En la práctica hay dos situaciones frecuentes según el producto que use tu banco o broker:

- **Cuenta remunerada o depósito tradicional:** los intereses brutos se declaran como rendimientos del capital mobiliario en la base del ahorro, igual que los de una cuenta española.
- **Saldo invertido en fondos monetarios:** algunas plataformas ofrecen rentabilidad sobre el efectivo invirtiendo tu saldo en un fondo del mercado monetario. En ese caso, si obtienes participaciones de una institución de inversión colectiva, el resultado al retirar el dinero puede tributar como ganancia o pérdida patrimonial por reembolso (o como rendimiento si reparte), según la naturaleza del instrumento que hayas contratado. Revisa siempre el contrato y el informe fiscal anual del broker antes de copiar la cifra.

## Cuánto se paga: escala de la base del ahorro

Los intereses de cuentas y depósitos se suman al resto de rentas del ahorro (dividendos y ganancias o pérdidas por ventas de acciones o fondos) y tributan por tramos progresivos (artículos 66 y 76 de la Ley del IRPF):

- **Hasta 6.000 €:** 19 %.
- **De 6.000,01 € a 50.000 €:** 21 %.
- **De 50.000,01 € a 200.000 €:** 23 %.
- **De 200.000,01 € a 300.000 €:** 27 %.
- **Más de 300.000 €:** 30 %.

Estos tipos se aplican por escalones, no al total. Si cobras 1.000 € en intereses y no tienes otras rentas del ahorro, esos 1.000 € tributan al 19 %.

## Entidad española frente a broker o banco extranjero

La tributación final en el IRPF es la misma, pero cambia lo que ves al abrir Renta Web:

- **Con retención en España:** las entidades con obligación de retener en España descuentan un 19 % (artículos 99 y 101.6 de la Ley del IRPF) y comunican el dato a Hacienda. En el borrador aparece el importe bruto y la retención ya ingresada.
- **Sin retención en España (cuenta o broker extranjero):** la entidad extranjera no ingresa ese 19 % a la Agencia Tributaria española. Debes sumar tú los intereses brutos percibidos durante el año natural e introducirlos en el apartado de **Rendimientos del capital mobiliario** (intereses de cuentas, depósitos y activos financieros en general). Como no hubo retención española, pagarás el 19 % (o el tramo que corresponda) al liquidar la Renta.
- **Si hubo retención en el país de origen:** si el país donde está la cuenta practicó alguna retención en origen, comprueba el convenio de doble imposición aplicable y, si procede, aplica la deducción por doble imposición internacional (artículo 80 de la Ley del IRPF) hasta el límite del convenio.
- **Intereses en otra divisa:** si cobras intereses en dólares, libras u otra moneda distinta del euro, se convierten a euros al tipo de cambio oficial del BCE de la fecha en que resulten exigibles o se perciban, según corresponda.

## ¿Estoy obligado a declarar si cobré pocos intereses?

En general, la Ley del IRPF (artículos 96.2 y 96.3) fija límites distintos según si las rentas han tenido retención o no:

- Si solo tienes rendimientos del capital mobiliario y ganancias patrimoniales **sometidos a retención** (por ejemplo, intereses de un banco español), el límite conjunto para no estar obligado por esa vía es de 1.600 € anuales (artículo 96.2.b, siempre que no estés obligado por otras rentas).
- Si percibes rendimientos del capital mobiliario **no sujetos a retención** (como intereses de cuentas o brokers en el extranjero), no entran en ese umbral de 1.600 €: bajo la regla general del artículo 96.3, solo queda exento quien obtenga exclusivamente rentas del trabajo, del capital, de actividades económicas o ganancias patrimoniales por un importe conjunto máximo de **1.000 € anuales** (y pérdidas patrimoniales inferiores a 500 €). Si ya presentas la Renta por tu salario o por haber vendido acciones, debes incluir **todos** tus intereses extranjeros desde el primer céntimo.

## Ojo con el Modelo 720 si superas los 50.000 €

Tener efectivo en una cuenta o broker situado en el extranjero no solo afecta al IRPF. Si la suma de los saldos de tus cuentas en entidades financieras extranjeras supera los **50.000 €** a 31 de diciembre —o en el saldo medio del último trimestre—, puede corresponderte presentar el [Modelo 720](/blog/modelo-720-721-broker-extranjero) entre enero y marzo del año siguiente.

## Cómo no perder datos entre varios bancos y brokers

Cuando tienes acciones en un broker, efectivo remunerado en otro y un fondo en tu banco, el mayor riesgo al llegar abril es olvidar algún extracto sin retención.

- Guarda el resumen anual de intereses de cada entidad en enero.
- Revisa el apartado de datos fiscales antes de confirmar el borrador: lo español suele estar; lo extranjero, casi nunca.
- Si también cobraste dividendos o vendiste acciones fuera de España, consulta [cómo declarar dividendos y ventas en un broker extranjero](/blog/declarar-dividendos-ventas-broker-extranjero) y [cómo compensar pérdidas y ganancias en la Renta](/blog/compensar-perdidas-ganancias-renta), o repasa las [guías por broker](/guias).

Este artículo es informativo y no sustituye el consejo de un asesor fiscal. Si tu caso es complejo, consúltalo con un profesional.$body$,
  false
)
ON CONFLICT (slug) DO UPDATE
SET title = EXCLUDED.title,
    excerpt = EXCLUDED.excerpt,
    content = EXCLUDED.content,
    updated_at = now()
WHERE blog_posts.published = false;
