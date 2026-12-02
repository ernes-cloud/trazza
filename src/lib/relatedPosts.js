/**
 * Artículos relacionados del blog, elegidos por parecido de texto.
 *
 * `blog_posts` no tiene etiquetas ni categorías, así que el parentesco se mide
 * con las palabras del título y del extracto: sin acentos, en minúsculas y sin
 * las palabras vacías del español. El título pesa más que el extracto porque
 * dice de qué va el artículo, no de qué habla de pasada.
 *
 * Puro y determinista (mismo resultado en el navegador y en las pruebas): sin
 * red, sin fechas relativas y con desempate por slug cuando hay empate.
 */

/** Palabras que no distinguen un artículo de otro. */
const STOPWORDS = new Set(`a al algo algun alguna algunas alguno algunos ante antes aquel aquella aqui asi aun cada como con contra cual cuales cuando cuanto cuanta cuantos cuantas de del desde donde dos el ella ellas ello ellos en entre era eran eres es esa esas ese eso esos esta estan estas este esto estos fue fueron ha habia han hasta hay la las le les lo los mas me mi mis mucho mucha muchos muchas muy nada ni no nos nosotros o os otra otro para pero poco por porque que quien se sea segun ser si sin sobre son su sus tambien tan tanto te tiene tienen todo toda todos todas tras tu tus un una unas uno unos y ya`.split(/\s+/));

/**
 * Palabras significativas de un texto: ≥3 letras o cifras con %, sin acentos.
 * Los números sueltos se descartan (fechas, importes de ejemplo) para que dos
 * artículos no se emparejen solo por decir «2025».
 */
export function keywords(text) {
  return new Set(
    String(text || '')
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .split(/[^a-z0-9%]+/)
      .filter((w) => w.length >= 3 && !/^\d+$/.test(w) && !STOPWORDS.has(w)),
  );
}

/** Parecido mínimo para enseñar un artículo: menos que esto es ruido. */
export const MIN_RELATED_SCORE = 3;

/**
 * Hasta `limit` artículos relacionados con `current`, de más a menos parecido.
 * Nunca devuelve el propio artículo. Si no hay ninguno con parecido suficiente
 * devuelve [] y la página no pinta la sección (mejor sin enlaces que con
 * enlaces que no vienen a cuento).
 *
 * @param {{slug: string, title?: string, excerpt?: string}} current
 * @param {Array<{slug: string, title?: string, excerpt?: string}>} posts
 * @param {number} [limit]
 */
export function relatedPosts(current, posts, limit = 3) {
  if (!current || !current.slug || !Array.isArray(posts)) return [];
  const cur = { title: keywords(current.title), excerpt: keywords(current.excerpt) };

  return posts
    .filter((post) => post && post.slug && post.slug !== current.slug)
    .map((post) => {
      const title = keywords(post.title);
      const excerpt = keywords(post.excerpt);
      let score = 0;
      for (const word of cur.title) {
        if (title.has(word)) score += 3;
        if (excerpt.has(word)) score += 1;
      }
      for (const word of cur.excerpt) {
        if (title.has(word)) score += 1;
        if (excerpt.has(word)) score += 1;
      }
      return { slug: post.slug, title: post.title, score };
    })
    .filter((item) => item.score >= MIN_RELATED_SCORE)
    .sort((a, b) => b.score - a.score || a.slug.localeCompare(b.slug))
    .slice(0, Math.max(0, limit));
}
