import React from 'react';
import { Link, useParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeft } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { publicSupabase } from '@/lib/customSupabaseClient';
import { BlogMarkdown } from '@/lib/blogMarkdown';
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

  // La carga terminó sin error y no hay artículo → la 404 (noindex, sin
  // canonical). Antes era un 200 con canonical a /blog: un falso 404.
  if (!isLoading && !isError && !post) return <NotFoundPage />;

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
        <article>
          <p className="text-[11px] uppercase tracking-[0.14em] text-slate-500 mb-3">
            {formatBlogDate(post.created_at, locale)}
          </p>
          <h1 className="text-3xl font-black text-slate-900 leading-tight mb-8">{post.title}</h1>
          <BlogMarkdown content={post.content} />
        </article>
      )}
    </BlogShell>
  );
};

export default BlogPostPage;
