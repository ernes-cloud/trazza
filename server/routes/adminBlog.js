/**
 * Admin blog management (plan = 'admin' only, via requireAdmin):
 *   GET    /api/admin/blog            → all posts (drafts included)
 *   POST   /api/admin/blog            → create/update a post
 *   DELETE /api/admin/blog/:id        → delete a post
 *   POST   /api/admin/blog/:id/notify → push an in-app notification to EVERY
 *                                       user linking to /blog/<slug>
 *
 * Writes use the service role (blog_posts has no write RLS policies — the
 * public side only ever reads published rows through the anon key).
 */

import { supabaseAdmin } from '../lib/adminSupabase.js';
import { requireAdmin }  from '../lib/requireAdmin.js';
import { listAllAuthUsers } from '../lib/authUsers.js';

const SLUG_MAX = 80;
const NOTIFY_BATCH = 500;

/** "Mejoras de julio: ¡ajustes!" → "mejoras-de-julio-ajustes" */
export function slugify(text) {
  return String(text || '')
    .normalize('NFD').replace(/[̀-ͯ]/g, '') // strip accents
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '')
    .slice(0, SLUG_MAX)
    .replace(/-+$/, '');
}

export async function adminBlogList(req, res) {
  const user = await requireAdmin(req, res, supabaseAdmin);
  if (!user) return;
  try {
    const { data, error } = await supabaseAdmin
      .from('blog_posts')
      .select('*')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return res.json({ posts: data || [] });
  } catch (err) {
    console.error('[adminBlog] list:', err.message);
    return res.status(500).json({ error: err.message });
  }
}

export async function adminBlogSave(req, res) {
  const user = await requireAdmin(req, res, supabaseAdmin);
  if (!user) return;

  const { id, title, excerpt = '', content, published = false } = req.body || {};
  if (!title || typeof title !== 'string' || !title.trim()) {
    return res.status(400).json({ error: 'title_required' });
  }
  if (!content || typeof content !== 'string' || !content.trim()) {
    return res.status(400).json({ error: 'content_required' });
  }
  const slug = slugify(req.body?.slug || title);
  if (!slug) return res.status(400).json({ error: 'slug_invalid' });

  const row = {
    title: title.trim(),
    slug,
    excerpt: String(excerpt || '').trim(),
    content,
    published: !!published,
    updated_at: new Date().toISOString(),
  };

  try {
    const query = id
      ? supabaseAdmin.from('blog_posts').update(row).eq('id', id).select().single()
      : supabaseAdmin.from('blog_posts').insert(row).select().single();
    const { data, error } = await query;
    if (error) {
      if (error.code === '23505') return res.status(409).json({ error: 'slug_taken' });
      throw error;
    }
    if (!data) return res.status(404).json({ error: 'post_not_found' });
    return res.json({ post: data });
  } catch (err) {
    console.error('[adminBlog] save:', err.message);
    return res.status(500).json({ error: err.message });
  }
}

export async function adminBlogDelete(req, res) {
  const user = await requireAdmin(req, res, supabaseAdmin);
  if (!user) return;
  try {
    const { error } = await supabaseAdmin
      .from('blog_posts')
      .delete()
      .eq('id', req.params.id);
    if (error) throw error;
    return res.json({ ok: true });
  } catch (err) {
    console.error('[adminBlog] delete:', err.message);
    return res.status(500).json({ error: err.message });
  }
}

export async function adminBlogNotify(req, res) {
  const user = await requireAdmin(req, res, supabaseAdmin);
  if (!user) return;

  try {
    const { data: post, error: postErr } = await supabaseAdmin
      .from('blog_posts')
      .select('*')
      .eq('id', req.params.id)
      .maybeSingle();
    if (postErr) throw postErr;
    if (!post) return res.status(404).json({ error: 'post_not_found' });
    if (!post.published) return res.status(400).json({ error: 'not_published' });
    if (post.notified_at && !req.body?.force) {
      return res.status(409).json({ error: 'already_notified', notified_at: post.notified_at });
    }

    // Every registered user id (paginated inside listAllAuthUsers)
    const userIds = (await listAllAuthUsers(supabaseAdmin)).map(u => u.id);

    const now = new Date().toISOString();
    const rows = userIds.map(uid => ({
      user_id: uid,
      title: `📰 ${post.title}`,
      message: post.excerpt || post.title,
      link: `/blog/${post.slug}`,
      type: 'blog',
      is_read: false,
      created_at: now,
    }));

    for (let i = 0; i < rows.length; i += NOTIFY_BATCH) {
      const { error } = await supabaseAdmin
        .from('notifications')
        .insert(rows.slice(i, i + NOTIFY_BATCH));
      if (error) throw error;
    }

    const { error: markErr } = await supabaseAdmin
      .from('blog_posts')
      .update({ notified_at: now })
      .eq('id', post.id);
    if (markErr) throw markErr;

    return res.json({ notified: userIds.length, notified_at: now });
  } catch (err) {
    console.error('[adminBlog] notify:', err.message);
    return res.status(500).json({ error: err.message });
  }
}
