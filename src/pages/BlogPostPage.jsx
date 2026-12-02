import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft, ArrowRight } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { publicSupabase } from '@/lib/customSupabaseClient';
import { BlogMarkdown } from '@/lib/blogMarkdown';
import { relatedPosts } from '@/lib/relatedPosts';
import { BlogShell, BlogLoading, BlogLoadError, formatBlogDate } from '@/pages/BlogPage';
import NotFoundPage from '@/pages/NotFoundPage';

const BlogPostPage = () => {
  const { t } = useTranslation();
  const { slug } = useParams();
  const locale = t('blog.date_locale');

  const { data: post, isLoading, isError } = useQuery({
    queryKey: ['blog_post', slug],
    queryFn: async () => {
      const { data, error } = await publicSupabase
        .from('blog_posts')
        .select('slug, title, excerpt, content, created_at')
        .eq('slug', slug)
        .eq('published', true)
        .maybeSingle();
      if (error) throw error;
      return data; // null → not found
    },
    staleTime: 5 * 60_000,
  });

  // Lista para los relacionados: misma consulta y misma clave que /blog, así
  // que al volver del listado se reutiliza la caché. Si falla, el artículo se
  // pinta igual y solo se omite la sección de enlaces.
  const { data: allPosts = [] } = useQuery({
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

  // La carga terminó sin error y no hay artículo → la 404 (noindex, sin
  // canonical). Antes era un 200 con canonical a /blog: un falso 404.
  if (!isLoading && !isError && !post) return <NotFoundPage />;

  const related = post ? relatedPosts(post, allPosts) : [];

  return (
    <BlogShell
      title={post ? `${post.title} — Trazza` : t('blog.page_title')}
      description={post?.excerpt || t('blog.meta_description')}
      path={post ? `/blog/${post.slug}` : '/blog'}
      type={post ? 'article' : 'website'}
    >
      <Link to="/blog" className="inline-flex items-center gap-1.5 text-sm text-slate-500 hover:text-slate-900 transition-colors mb-8">
        <ArrowLeft className="w-3.5 h-3.5" /> {t('blog.back_to_blog')}
      </Link>

      {isLoading ? (
        <BlogLoading />
      ) : isError ? (
        <BlogLoadError />
      ) : (
        <>
          <article>
            <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500 mb-3">
              {formatBlogDate(post.created_at, locale)}
            </p>
            <h1 className="text-3xl font-black text-slate-900 leading-tight mb-8">{post.title}</h1>
            <BlogMarkdown content={post.content} />
          </article>

          {related.length > 0 && (
            <aside className="mt-14 pt-8 border-t" style={{ borderColor: 'rgba(15,23,42,0.10)' }}>
              <h2 className="text-[11px] uppercase tracking-[0.14em] text-slate-500 mb-4">
                {t('blog.related_title')}
              </h2>
              <ul className="space-y-3">
                {related.map((item) => (
                  <li key={item.slug}>
                    <Link
                      to={`/blog/${item.slug}`}
                      className="group flex items-start justify-between gap-4 rounded-xl border p-4 transition-colors hover:border-blue-500/40"
                      style={{ borderColor: 'rgba(15,23,42,0.10)', backgroundColor: 'rgba(15,23,42,0.02)' }}
                    >
                      <span className="text-sm font-semibold text-slate-900 leading-snug group-hover:text-blue-700">
                        {item.title}
                      </span>
                      <ArrowRight className="w-4 h-4 mt-0.5 shrink-0 text-slate-400 group-hover:text-blue-600" />
                    </Link>
                  </li>
                ))}
              </ul>
            </aside>
          )}
        </>
      )}
    </BlogShell>
  );
};

export default BlogPostPage;
