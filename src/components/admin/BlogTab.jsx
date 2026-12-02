// Panel de admin: pestaña del blog (listar, editar, publicar artículos).
// Sacado de src/pages/AdminDashboard.jsx (2026-10-04) sin cambios de lógica.

import { useState, useEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { Loader2, Trash2, Plus, Newspaper, Send, Pencil, ExternalLink } from 'lucide-react';
import { useToast } from '@/components/ui/use-toast';
import { fmtDate, adminFetch } from '@/components/admin/adminUtils';

// ── Blog tab ──────────────────────────────────────────────────────────────────
// Changelog articles: CRUD via /api/admin/blog (service role — blog_posts has
// no write RLS) + optional "notify every user" push linking to /blog/<slug>.
export function BlogTab() {
  const { t }     = useTranslation();
  const { toast } = useToast();
  const [posts,        setPosts]        = useState([]);
  const [loading,      setLoading]      = useState(true);
  const [editing,      setEditing]      = useState(null);  // draft post or null
  const [saving,       setSaving]       = useState(false);
  const [notifyDialog, setNotifyDialog] = useState(null);
  const [notifying,    setNotifying]    = useState(false);
  const [deleteDialog, setDeleteDialog] = useState(null);
  const [deleting,     setDeleting]     = useState(false);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const resp = await adminFetch('/api/admin/blog');
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || resp.statusText);
      setPosts(json.posts || []);
    } catch (e) {
      toast({ title: t('admin.blog_load_error'), description: e.message, variant: 'destructive' });
    } finally {
      setLoading(false);
    }
  }, [t, toast]);

  useEffect(() => { load(); }, [load]);

  const save = async () => {
    if (!editing?.title?.trim() || !editing?.content?.trim()) {
      toast({ title: t('admin.blog_validation'), variant: 'destructive' });
      return;
    }
    setSaving(true);
    try {
      const resp = await adminFetch('/api/admin/blog', { method: 'POST', body: JSON.stringify(editing) });
      const json = await resp.json();
      if (!resp.ok) {
        throw new Error(json.error === 'slug_taken' ? t('admin.blog_slug_taken') : (json.error || resp.statusText));
      }
      toast({ title: t('admin.blog_saved') });
      setEditing(null);
      await load();
    } catch (e) {
      toast({ title: t('admin.blog_save_error'), description: e.message, variant: 'destructive' });
    } finally {
      setSaving(false);
    }
  };

  const doDelete = async () => {
    setDeleting(true);
    try {
      const resp = await adminFetch(`/api/admin/blog/${deleteDialog.id}`, { method: 'DELETE' });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || resp.statusText);
      toast({ title: t('admin.blog_deleted') });
      setDeleteDialog(null);
      await load();
    } catch (e) {
      toast({ title: t('admin.blog_delete_error'), description: e.message, variant: 'destructive' });
    } finally {
      setDeleting(false);
    }
  };

  const doNotify = async () => {
    setNotifying(true);
    try {
      const resp = await adminFetch(`/api/admin/blog/${notifyDialog.id}/notify`, {
        method: 'POST',
        body: JSON.stringify({ force: !!notifyDialog.notified_at }),
      });
      const json = await resp.json();
      if (!resp.ok) throw new Error(json.error || resp.statusText);
      toast({ title: t('admin.blog_notified_ok', { count: json.notified }) });
      setNotifyDialog(null);
      await load();
    } catch (e) {
      toast({ title: t('admin.blog_notify_error'), description: e.message, variant: 'destructive' });
    } finally {
      setNotifying(false);
    }
  };

  const inputCls = 'w-full px-3 py-2 rounded-xl border border-slate-200 dark:border-slate-600 bg-white dark:bg-slate-900 text-slate-900 dark:text-white text-sm focus:ring-2 focus:ring-violet-500 focus:border-transparent outline-hidden transition';

  return (
    <div className="space-y-5">
      <div className="flex items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t('admin.blog_title')}</h2>
          <p className="text-xs text-slate-500 dark:text-slate-400 mt-0.5">{t('admin.blog_subtitle')}</p>
        </div>
        {!editing && (
          <button
            onClick={() => setEditing({ title: '', slug: '', excerpt: '', content: '', published: false })}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-violet-600 text-white hover:bg-violet-700 transition-colors shrink-0"
          >
            <Plus className="w-4 h-4" /> {t('admin.blog_new')}
          </button>
        )}
      </div>

      {/* ── Editor ── */}
      {editing && (
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 shadow-xs p-5 space-y-4">
          <div className="grid sm:grid-cols-2 gap-4">
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t('admin.blog_field_title')}</label>
              <input className={inputCls} value={editing.title}
                onChange={e => setEditing(d => ({ ...d, title: e.target.value }))} />
            </div>
            <div className="space-y-1.5">
              <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t('admin.blog_field_slug')}</label>
              <input className={inputCls} value={editing.slug || ''} placeholder={t('admin.blog_slug_hint')}
                onChange={e => setEditing(d => ({ ...d, slug: e.target.value }))} />
            </div>
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t('admin.blog_field_excerpt')}</label>
            <textarea rows={2} className={inputCls} value={editing.excerpt || ''} placeholder={t('admin.blog_excerpt_hint')}
              onChange={e => setEditing(d => ({ ...d, excerpt: e.target.value }))} />
          </div>
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-slate-500 dark:text-slate-400 uppercase tracking-wider">{t('admin.blog_field_content')}</label>
            <textarea rows={14} className={`${inputCls} font-mono text-xs leading-relaxed`} value={editing.content}
              onChange={e => setEditing(d => ({ ...d, content: e.target.value }))} />
            <p className="text-[11px] text-slate-400 dark:text-slate-500">{t('admin.blog_content_hint')}</p>
          </div>
          <div className="flex items-center justify-between gap-3 pt-1">
            <label className="flex items-center gap-2 cursor-pointer select-none">
              <input type="checkbox" checked={!!editing.published}
                onChange={e => setEditing(d => ({ ...d, published: e.target.checked }))}
                className="w-4 h-4 rounded accent-violet-600" />
              <span className="text-sm font-semibold text-slate-700 dark:text-slate-300">{t('admin.blog_published')}</span>
            </label>
            <div className="flex gap-2">
              <button onClick={() => setEditing(null)}
                className="px-4 py-2 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                {t('admin.blog_cancel')}
              </button>
              <button onClick={save} disabled={saving}
                className="flex items-center gap-2 px-4 py-2 rounded-xl text-sm font-semibold bg-violet-600 text-white hover:bg-violet-700 disabled:opacity-40 transition-colors">
                {saving && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('admin.blog_save')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Post list ── */}
      {loading ? (
        <div className="flex justify-center py-12"><Loader2 className="w-6 h-6 animate-spin text-slate-400" /></div>
      ) : posts.length === 0 ? (
        <div className="flex flex-col items-center py-12 gap-2 text-slate-400">
          <Newspaper className="w-8 h-8 text-slate-300 dark:text-slate-600" />
          <p className="text-sm">{t('admin.blog_empty')}</p>
        </div>
      ) : (
        <div className="space-y-2">
          {posts.map(post => (
            <div key={post.id}
              className="flex flex-col sm:flex-row sm:items-center gap-3 bg-white dark:bg-slate-800 rounded-2xl border border-slate-200/80 dark:border-slate-700/60 shadow-xs px-5 py-4">
              <div className="flex-1 min-w-0">
                <div className="flex items-center gap-2 flex-wrap">
                  <p className="text-sm font-extrabold text-slate-900 dark:text-white truncate">{post.title}</p>
                  <span className={`px-2 py-0.5 rounded-full text-[10px] font-bold uppercase tracking-wider ${
                    post.published
                      ? 'bg-emerald-50 dark:bg-emerald-500/10 text-emerald-600 dark:text-emerald-400'
                      : 'bg-slate-100 dark:bg-slate-700 text-slate-500 dark:text-slate-400'
                  }`}>
                    {post.published ? t('admin.blog_published_badge') : t('admin.blog_draft')}
                  </span>
                  {post.notified_at && (
                    <span className="px-2 py-0.5 rounded-full text-[10px] font-bold bg-blue-50 dark:bg-blue-500/10 text-blue-600 dark:text-blue-400">
                      {t('admin.blog_notified_on', { date: fmtDate(post.notified_at) })}
                    </span>
                  )}
                </div>
                <p className="text-xs text-slate-400 dark:text-slate-500 mt-0.5 truncate">/blog/{post.slug} · {fmtDate(post.created_at)}</p>
              </div>
              <div className="flex items-center gap-1.5 shrink-0">
                {post.published && (
                  <a href={`/blog/${post.slug}`} target="_blank" rel="noopener noreferrer" title={t('admin.blog_view')}
                    className="p-2 rounded-lg text-slate-400 hover:text-blue-600 dark:hover:text-blue-400 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors">
                    <ExternalLink className="w-4 h-4" />
                  </a>
                )}
                <button onClick={() => setEditing({ ...post })} title={t('admin.blog_edit')}
                  className="p-2 rounded-lg text-slate-400 hover:text-violet-600 dark:hover:text-violet-400 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors">
                  <Pencil className="w-4 h-4" />
                </button>
                {post.published && (
                  <button onClick={() => setNotifyDialog(post)} title={t('admin.blog_notify')}
                    className="p-2 rounded-lg text-slate-400 hover:text-emerald-600 dark:hover:text-emerald-400 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors">
                    <Send className="w-4 h-4" />
                  </button>
                )}
                <button onClick={() => setDeleteDialog(post)} title={t('admin.blog_delete')}
                  className="p-2 rounded-lg text-slate-400 hover:text-rose-600 dark:hover:text-rose-400 hover:bg-slate-100 dark:hover:bg-slate-700/60 transition-colors">
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* ── Notify confirm ── */}
      {notifyDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setNotifyDialog(null)} />
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t('admin.blog_notify_title')}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">
              {notifyDialog.notified_at
                ? t('admin.blog_renotify_body', { title: notifyDialog.title, date: fmtDate(notifyDialog.notified_at) })
                : t('admin.blog_notify_body', { title: notifyDialog.title })}
            </p>
            <div className="flex gap-3 pt-1">
              <button onClick={() => setNotifyDialog(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                {t('admin.blog_cancel')}
              </button>
              <button onClick={doNotify} disabled={notifying}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition-colors flex items-center justify-center gap-2">
                {notifying && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('admin.blog_notify_confirm')}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ── Delete confirm ── */}
      {deleteDialog && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div className="absolute inset-0 bg-black/50 backdrop-blur-xs" onClick={() => setDeleteDialog(null)} />
          <div className="relative bg-white dark:bg-slate-800 rounded-2xl shadow-2xl border border-slate-200 dark:border-slate-700 w-full max-w-sm p-6 space-y-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white">{t('admin.blog_delete_title')}</h2>
            <p className="text-sm text-slate-500 dark:text-slate-400">{t('admin.blog_delete_body', { title: deleteDialog.title })}</p>
            <div className="flex gap-3 pt-1">
              <button onClick={() => setDeleteDialog(null)}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-slate-100 dark:bg-slate-700/50 text-slate-600 dark:text-slate-300 hover:bg-slate-200 dark:hover:bg-slate-700 transition-colors">
                {t('admin.blog_cancel')}
              </button>
              <button onClick={doDelete} disabled={deleting}
                className="flex-1 py-2.5 rounded-xl text-sm font-semibold bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-40 transition-colors flex items-center justify-center gap-2">
                {deleting && <Loader2 className="w-3.5 h-3.5 animate-spin" />}
                {t('admin.blog_delete_confirm')}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
