import React from 'react';
import { Link } from 'react-router-dom';
import SeoHead from '@/components/SeoHead';
import { absoluteUrl } from '@/lib/siteMeta';
import { useTranslation } from 'react-i18next';
import { TrendingUp, Loader2, ArrowRight, Newspaper } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { publicSupabase } from '@/lib/customSupabaseClient';
import { PublicFooter } from '@/components/public/publicFrame';

export function formatBlogDate(iso, locale) {
  if (!iso) return '';
  return new Date(iso).toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
}

const BlogShell = ({ title, description, path = '/blog', type = 'website', schema = null, items, children }) => {
  const { t, i18n } = useTranslation();
  return (
    <div className="min-h-screen" style={{ backgroundColor: '#faf9f7', color: '#0f172a' }}>
      <SeoHead path={path} type={type} title={title} description={description} schema={schema} items={items} lang={i18n.language} />
      <header
        className="fixed top-0 w-full z-50 border-b"
        style={{ backgroundColor: 'rgba(250,249,247,0.92)', backdropFilter: 'blur(14px)', borderColor: 'rgba(15,23,42,0.12)' }}
      >
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
          <Link to="/" className="flex items-center gap-2.5">
            <div className="bg-blue-600 p-1.5 rounded-lg">
              <TrendingUp className="w-4 h-4 text-white" />
            </div>
            <span className="text-lg font-bold text-slate-900 tracking-tight">Trazza</span>
          </Link>
          <Link to="/" className="text-sm text-slate-500 hover:text-slate-900 transition-colors">
            {t('blog.back_home')}
          </Link>
        </div>
      </header>
      <main className="pt-28 pb-20 px-6 max-w-3xl mx-auto">{children}</main>
      {/* El blog no tenía ningún enlace de salida aparte del artículo: el pie
          común lleva a guías, calculadoras y legales desde cada página. */}
      <PublicFooter maxWidthClass="max-w-3xl" />
    </div>
  );
};

const BlogLoading = () => (
  <div data-prerender="pending" className="flex justify-center py-16">
    <Loader2 className="w-6 h-6 animate-spin text-slate-500" />
  </div>
);

// Un fallo de la carga se DICE: antes se tragaba y salía "no hay artículos".
const BlogLoadError = () => {
  const { t } = useTranslation();
  return (
    <div data-prerender="error" role="alert" className="flex flex-col items-center py-16 gap-3">
      <Newspaper className="w-10 h-10 text-slate-300" />
      <p className="text-sm text-slate-500">{t('blog.load_error')}</p>
    </div>
  );
};

const BlogPage = () => {
  const { t } = useTranslation();
  const locale = t('blog.date_locale');

  const { data: posts = [], isLoading, isError } = useQuery({
    queryKey: ['blog_posts'],
    queryFn: async () => {
      const { data, error } = await publicSupabase
        .from('blog_posts')
        .select('id, slug, title, excerpt, created_at')
        .eq('published', true)
        .order('created_at', { ascending: false });
      if (error) throw error;
      return data || [];
    },
    staleTime: 5 * 60_000,
  });

  // El mismo ItemList que escribe tools/generate-seo.js (mismo orden, mismo
  // tope de 20): si /blog lo omite, react-helmet borra el JSON-LD prerenderizado
  // al hidratar y Rich Results Test ya no ve el CollectionPage.
  const items = posts.slice(0, 20).map((post) => ({ name: post.title, url: absoluteUrl(`/blog/${post.slug}`) }));

  return (
    <BlogShell title={t('blog.page_title')} description={t('blog.meta_description')} schema="blog_index" items={items}>
      <h1 className="text-3xl font-black text-slate-900 mb-2">{t('blog.title')}</h1>
      <p className="text-sm text-slate-500 mb-10">{t('blog.subtitle')}</p>

      {/* data-prerender: tools/prerender.mjs espera mientras sea "pending" y, si es
          "error", deja la ruta sin prerender (solo <head>) en vez de guardar el fallo. */}
      {isLoading ? (
        <BlogLoading />
      ) : isError ? (
        <BlogLoadError />
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center py-16 gap-3">
          <Newspaper className="w-10 h-10 text-slate-300" />
          <p className="text-sm text-slate-500">{t('blog.empty')}</p>
        </div>
      ) : (
        <div className="space-y-4">
          {posts.map(post => (
            <Link
              key={post.id}
              to={`/blog/${post.slug}`}
              className="block rounded-2xl border p-6 transition-colors hover:border-blue-500/40"
              style={{ borderColor: 'rgba(15,23,42,0.10)', backgroundColor: 'rgba(15,23,42,0.02)' }}
            >
              <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500 mb-2">
                {formatBlogDate(post.created_at, locale)}
              </p>
              <h2 className="text-lg font-black text-slate-900 leading-snug">{post.title}</h2>
              {post.excerpt && (
                <p className="text-sm text-slate-500 leading-relaxed mt-2">{post.excerpt}</p>
              )}
              <span className="inline-flex items-center gap-1.5 text-sm font-semibold text-blue-600 mt-4">
                {t('blog.read_more')} <ArrowRight className="w-3.5 h-3.5" />
              </span>
            </Link>
          ))}
        </div>
      )}
    </BlogShell>
  );
};

export { BlogShell, BlogLoading, BlogLoadError };
export default BlogPage;
