import React, {useCallback, useEffect, useState} from 'react';
import {BookOpen, Eye, EyeOff, Loader2, Pencil, Plus, Trash2, X} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {
  BLOG_CATEGORY_LABELS,
  deletePostAdmin,
  fetchAllPostsAdmin,
  sanitizeSlug,
  savePostAdmin,
  type BlogCategory,
  type BlogPostDoc,
} from '../../lib/blogService';

const CATEGORIES: BlogCategory[] = ['tips', 'web_dev', 'seo', 'restaurants', 'business'];

export const BlogAdminTab: React.FC = () => {
  const {lang} = useLanguage();
  const [posts, setPosts] = useState<BlogPostDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [editorOpen, setEditorOpen] = useState(false);
  const [editing, setEditing] = useState<BlogPostDoc | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);

  const [slug, setSlug] = useState('');
  const [titleAr, setTitleAr] = useState('');
  const [titleEn, setTitleEn] = useState('');
  const [excerptAr, setExcerptAr] = useState('');
  const [excerptEn, setExcerptEn] = useState('');
  const [contentAr, setContentAr] = useState('');
  const [contentEn, setContentEn] = useState('');
  const [category, setCategory] = useState<BlogCategory>('tips');
  const [coverImage, setCoverImage] = useState('');
  const [readTimeMin, setReadTimeMin] = useState(3);
  const [published, setPublished] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAllPostsAdmin();
      setPosts(list);
    } catch {
      setPosts([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const openNew = () => {
    setEditing(null);
    setSlug('');
    setTitleAr('');
    setTitleEn('');
    setExcerptAr('');
    setExcerptEn('');
    setContentAr('');
    setContentEn('');
    setCategory('tips');
    setCoverImage('');
    setReadTimeMin(3);
    setPublished(true);
    setEditorOpen(true);
  };

  const openEdit = (post: BlogPostDoc) => {
    setEditing(post);
    setSlug(post.slug);
    setTitleAr(post.title.ar);
    setTitleEn(post.title.en);
    setExcerptAr(post.excerpt.ar);
    setExcerptEn(post.excerpt.en);
    setContentAr(post.content.ar);
    setContentEn(post.content.en);
    setCategory(post.category);
    setCoverImage(post.coverImage);
    setReadTimeMin(post.readTimeMin);
    setPublished(post.published);
    setEditorOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!titleAr.trim() || !excerptAr.trim() || !contentAr.trim()) return;
    setBusy(true);
    try {
      await savePostAdmin(
        editing ? editing.id : null,
        {
          slug: sanitizeSlug(slug) || sanitizeSlug(titleEn) || `article-${Date.now()}`,
          title: {ar: titleAr, en: titleEn || titleAr},
          excerpt: {ar: excerptAr, en: excerptEn || excerptAr},
          content: {ar: contentAr, en: contentEn || contentAr},
          category,
          coverImage,
          readTimeMin,
          published,
          order: editing ? editing.order : posts.length,
        },
        editing?.createdAt,
      );
      setEditorOpen(false);
      await load();
    } finally {
      setBusy(false);
    }
  };

  const handleTogglePublish = async (post: BlogPostDoc) => {
    await savePostAdmin(post.id, {...post, published: !post.published}, post.createdAt);
    setPosts((prev) => prev.map((p) => (p.id === post.id ? {...p, published: !p.published} : p)));
  };

  const handleDelete = async (id: string) => {
    await deletePostAdmin(id);
    setPosts((prev) => prev.filter((p) => p.id !== id));
    setConfirmDelete(null);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BookOpen className="h-5 w-5 text-[#818CF8]" />
          <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
            {lang === 'ar' ? `المدونة والمقالات (${posts.length})` : `Blog Posts (${posts.length})`}
          </h2>
        </div>
        <button
          type="button"
          onClick={openNew}
          className="inline-flex h-10 items-center gap-1.5 rounded-lg brand-gradient-bg px-4 text-xs font-semibold text-[#F1F5F9] cursor-pointer"
        >
          <Plus className="h-4 w-4" />
          <span>{lang === 'ar' ? 'إضافة مقال' : 'New Post'}</span>
        </button>
      </div>

      {editorOpen && (
        <form onSubmit={handleSave} className="theme-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between">
            <h3 className="text-base font-bold text-[#F1F5F9]">
              {editing ? (lang === 'ar' ? 'تعديل المقال' : 'Edit Post') : lang === 'ar' ? 'مقال جديد' : 'New Article'}
            </h3>
            <button type="button" onClick={() => setEditorOpen(false)} className="text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer">
              <X className="h-5 w-5" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <input
              type="text"
              required
              placeholder={lang === 'ar' ? 'العنوان بالعربية *' : 'Title (Arabic) *'}
              value={titleAr}
              onChange={(e) => setTitleAr(e.target.value)}
              className="h-10 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-sm text-[#F1F5F9]"
            />
            <input
              type="text"
              dir="ltr"
              placeholder="Title (English - optional)"
              value={titleEn}
              onChange={(e) => setTitleEn(e.target.value)}
              className="h-10 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-sm text-[#F1F5F9]"
            />
            <input
              type="text"
              dir="ltr"
              placeholder="url-slug-example"
              value={slug}
              onChange={(e) => setSlug(e.target.value)}
              className="h-10 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 font-mono text-xs text-[#F1F5F9]"
            />
            <div className="grid grid-cols-2 gap-2">
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as BlogCategory)}
                className="h-10 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-2.5 text-xs text-[#F1F5F9]"
              >
                {CATEGORIES.map((c) => (
                  <option key={c} value={c}>
                    {BLOG_CATEGORY_LABELS[c][lang]}
                  </option>
                ))}
              </select>
              <input
                type="number"
                min={1}
                max={60}
                value={readTimeMin}
                onChange={(e) => setReadTimeMin(Number(e.target.value))}
                placeholder="Min"
                className="h-10 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#F1F5F9]"
              />
            </div>
            <input
              type="url"
              dir="ltr"
              placeholder="Cover Image URL (https://...)"
              value={coverImage}
              onChange={(e) => setCoverImage(e.target.value)}
              className="h-10 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#F1F5F9] sm:col-span-2"
            />
            <textarea
              rows={2}
              required
              placeholder={lang === 'ar' ? 'ملخص قصير بالعربية *' : 'Excerpt (Arabic) *'}
              value={excerptAr}
              onChange={(e) => setExcerptAr(e.target.value)}
              className="rounded-lg border border-[#6366F1]/25 bg-[#0B1020] p-3 text-xs text-[#F1F5F9]"
            />
            <textarea
              rows={2}
              dir="ltr"
              placeholder="Excerpt (English - optional)"
              value={excerptEn}
              onChange={(e) => setExcerptEn(e.target.value)}
              className="rounded-lg border border-[#6366F1]/25 bg-[#0B1020] p-3 text-xs text-[#F1F5F9]"
            />
            <textarea
              rows={6}
              required
              placeholder={lang === 'ar' ? 'محتوى المقال بالعربية *' : 'Content (Arabic) *'}
              value={contentAr}
              onChange={(e) => setContentAr(e.target.value)}
              className="rounded-lg border border-[#6366F1]/25 bg-[#0B1020] p-3 text-xs text-[#F1F5F9] sm:col-span-2"
            />
            <textarea
              rows={4}
              dir="ltr"
              placeholder="Content (English - optional)"
              value={contentEn}
              onChange={(e) => setContentEn(e.target.value)}
              className="rounded-lg border border-[#6366F1]/25 bg-[#0B1020] p-3 text-xs text-[#F1F5F9] sm:col-span-2"
            />
          </div>

          <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="accent-[#22D3EE]"
            />
            <span>{lang === 'ar' ? 'نشر المقال فوراً على الموقع' : 'Publish immediately'}</span>
          </label>

          <button
            type="submit"
            disabled={busy}
            className="inline-flex h-10 items-center gap-2 rounded-lg brand-gradient-bg px-6 text-xs font-semibold text-[#F1F5F9] cursor-pointer disabled:opacity-60"
          >
            {busy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
            <span>{lang === 'ar' ? 'حفظ المقال' : 'Save Article'}</span>
          </button>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
        </div>
      ) : posts.length === 0 ? (
        <div className="theme-card rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
          {lang === 'ar' ? 'لا توجد مقالات بعد. ابدأ بإضافة أول مقال.' : 'No blog posts yet.'}
        </div>
      ) : (
        <div className="space-y-3">
          {posts.map((post) => (
            <div
              key={post.id}
              className="theme-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
            >
              <div className="min-w-0">
                <div className="flex items-center gap-2 text-xs">
                  <span className={post.published ? 'text-emerald-400 font-semibold' : 'text-amber-300 font-semibold'}>
                    {post.published ? (lang === 'ar' ? 'منشور' : 'Published') : lang === 'ar' ? 'مسودة' : 'Draft'}
                  </span>
                  <span className="text-[#94A3B8]">{BLOG_CATEGORY_LABELS[post.category][lang]}</span>
                </div>
                <h3 className="mt-1 truncate text-base font-bold text-[#F1F5F9]">{post.title[lang]}</h3>
                <p dir="ltr" className="truncate font-mono text-xs text-[#94A3B8]">/blog/{post.slug}</p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleTogglePublish(post)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#E2E8F0] cursor-pointer"
                >
                  {post.published ? <EyeOff className="h-3.5 w-3.5" /> : <Eye className="h-3.5 w-3.5 text-emerald-400" />}
                </button>
                <button
                  type="button"
                  onClick={() => openEdit(post)}
                  className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#1B2547] px-3 text-xs text-[#818CF8] cursor-pointer"
                >
                  <Pencil className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
                </button>
                {confirmDelete === post.id ? (
                  <button
                    type="button"
                    onClick={() => void handleDelete(post.id)}
                    className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'تأكيد' : 'Yes'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(post.id)}
                    className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/30 bg-[#0B1020] text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-4 w-4" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
};
