import React, {useCallback, useEffect, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  Loader2,
  Pencil,
  Plus,
  RefreshCw,
  Save,
  Star,
  Trash2,
  X,
} from 'lucide-react';
import {collection, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {db} from '../../lib/firebase';
import {useLanguage} from '../../context/LanguageContext';
import {
  createTestimonialAdmin,
  deleteTestimonialAdmin,
  fetchAllTestimonialsAdmin,
  updateTestimonialAdmin,
  type TestimonialDoc,
  type TestimonialInput,
} from '../../lib/testimonialsService';

const EMPTY_FORM: TestimonialInput = {
  clientName: '',
  business: '',
  quote: '',
  rating: 5,
  order: 0,
  published: true,
};

export const TestimonialsAdminTab: React.FC = () => {
  const {lang} = useLanguage();
  const [items, setItems] = useState<TestimonialDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [formOpen, setFormOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [form, setForm] = useState<TestimonialInput>(EMPTY_FORM);
  const [saving, setSaving] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const loadItems = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const list = await fetchAllTestimonialsAdmin();
      setItems(list);
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تحميل آراء العملاء من Firestore.'
            : 'Could not load client reviews from Firestore.',
      });
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'testimonials'), orderBy('order', 'asc'), limit(100)),
      (snap) => {
        setItems(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TestimonialDoc, 'id'>),
          })),
        );
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return unsub;
  }, []);

  const openNewForm = () => {
    setEditingId(null);
    setForm({...EMPTY_FORM, order: items.length});
    setFormOpen(true);
    setFeedback(null);
  };

  const openEditForm = (item: TestimonialDoc) => {
    setEditingId(item.id);
    setForm({
      clientName: item.clientName,
      business: item.business,
      quote: item.quote,
      rating: item.rating,
      order: item.order,
      published: item.published,
    });
    setFormOpen(true);
    setFeedback(null);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (form.clientName.trim().length < 2 || form.quote.trim().length < 5) {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'يرجى كتابة اسم العميل ونص التقييم.'
            : 'Please enter the client name and quote.',
      });
      return;
    }

    setSaving(true);
    setFeedback(null);
    try {
      if (editingId) {
        await updateTestimonialAdmin(editingId, form);
        setFeedback({
          type: 'success',
          text: lang === 'ar' ? 'تم تحديث رأي العميل بنجاح.' : 'Review updated.',
        });
      } else {
        await createTestimonialAdmin(form);
        setFeedback({
          type: 'success',
          text: lang === 'ar' ? 'تمت إضافة رأي العميل ونشره على الموقع.' : 'Review added.',
        });
      }
      setFormOpen(false);
      setEditingId(null);
      await loadItems();
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حفظ التقييم.' : 'Failed to save review.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleTogglePublished = async (item: TestimonialDoc) => {
    setBusyId(item.id);
    setFeedback(null);
    try {
      await updateTestimonialAdmin(item.id, {published: !item.published});
      setItems((prev) =>
        prev.map((i) => (i.id === item.id ? {...i, published: !i.published} : i)),
      );
      setFeedback({
        type: 'success',
        text: !item.published
          ? lang === 'ar'
            ? 'تم نشر التقييم على الموقع.'
            : 'Review published.'
          : lang === 'ar'
            ? 'تم إخفاء التقييم مؤقتاً.'
            : 'Review hidden.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تغيير حالة النشر.' : 'Failed to toggle visibility.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await deleteTestimonialAdmin(id);
      setItems((prev) => prev.filter((i) => i.id !== id));
      setConfirmDeleteId(null);
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم حذف التقييم نهائياً.' : 'Review deleted.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حذف التقييم.' : 'Failed to delete review.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const fieldClass =
    'w-full rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none';

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
            {lang === 'ar' ? `آراء وتقييمات العملاء (${items.length})` : `Client Testimonials (${items.length})`}
          </h2>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {lang === 'ar'
              ? 'أضف تقييمات عملائك الحقيقية لتظهر تلقائياً في قسم آراء العملاء بالموقع.'
              : 'Add genuine client reviews to display automatically on your homepage.'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={() => void loadItems()}
            disabled={loading}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3 text-xs font-medium text-[#818CF8] hover:border-[#6366F1] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
          <button
            type="button"
            onClick={openNewForm}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg brand-gradient-bg px-4 text-xs font-semibold text-[#F1F5F9] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'ar' ? 'إضافة رأي عميل' : 'Add Review'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-[#E2E8F0]'
              : 'border-red-500/40 bg-red-950/30 text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {formOpen && (
        <form onSubmit={handleSave} className="theme-card rounded-2xl p-6 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <h3 className="text-base font-bold text-[#F1F5F9]">
              {editingId
                ? lang === 'ar'
                  ? 'تعديل رأي العميل'
                  : 'Edit Client Review'
                : lang === 'ar'
                  ? 'إضافة رأي عميل جديد'
                  : 'New Client Review'}
            </h3>
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="rounded-lg p-1.5 text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                {lang === 'ar' ? 'اسم العميل *' : 'Client Name *'}
              </label>
              <input
                type="text"
                required
                maxLength={100}
                value={form.clientName}
                onChange={(e) => setForm({...form, clientName: e.target.value})}
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                {lang === 'ar' ? 'المشروع / المسمى الوظيفي' : 'Business / Role'}
              </label>
              <input
                type="text"
                maxLength={120}
                value={form.business}
                onChange={(e) => setForm({...form, business: e.target.value})}
                className={fieldClass}
              />
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
              {lang === 'ar' ? 'نص التقييم *' : 'Quote / Review *'}
            </label>
            <textarea
              rows={3}
              required
              maxLength={600}
              value={form.quote}
              onChange={(e) => setForm({...form, quote: e.target.value})}
              placeholder={
                lang === 'ar'
                  ? 'اكتب رأي العميل الحقيقي حول الموقع وجودة الخدمة...'
                  : 'Write the genuine client feedback...'
              }
              className={fieldClass}
            />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-3">
              <span className="text-xs font-medium text-[#CBD5E1]">
                {lang === 'ar' ? 'التقييم:' : 'Rating:'}
              </span>
              <div className="flex items-center gap-1">
                {[1, 2, 3, 4, 5].map((star) => (
                  <button
                    key={star}
                    type="button"
                    onClick={() => setForm({...form, rating: star})}
                    aria-label={`${star} stars`}
                    className="p-0.5 cursor-pointer"
                  >
                    <Star
                      className={`h-5 w-5 transition-colors ${
                        star <= form.rating
                          ? 'fill-amber-400 text-amber-400'
                          : 'text-[#334155] hover:text-amber-300'
                      }`}
                    />
                  </button>
                ))}
              </div>
            </div>

            <div className="flex items-center gap-4">
              <label className="inline-flex items-center gap-2 text-xs text-[#CBD5E1]">
                <span>{lang === 'ar' ? 'الترتيب:' : 'Order:'}</span>
                <input
                  type="number"
                  min={0}
                  max={1000}
                  value={form.order}
                  onChange={(e) => setForm({...form, order: Number(e.target.value) || 0})}
                  className="h-8 w-16 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-2 text-center text-xs text-[#F1F5F9]"
                />
              </label>

              <label className="inline-flex items-center gap-2 text-xs text-[#E2E8F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={form.published}
                  onChange={(e) => setForm({...form, published: e.target.checked})}
                  className="h-4 w-4 accent-[#6366F1]"
                />
                <span>{lang === 'ar' ? 'منشور على الموقع' : 'Published'}</span>
              </label>
            </div>
          </div>

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
              className="h-10 rounded-lg border border-[#6366F1]/25 px-4 text-xs text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-10 items-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
            >
              {saving ? <Loader2 className="h-4 w-4 animate-spin" /> : <Save className="h-4 w-4" />}
              <span>{lang === 'ar' ? 'حفظ التقييم' : 'Save Review'}</span>
            </button>
          </div>
        </form>
      )}

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
        </div>
      ) : items.length === 0 ? (
        <div className="theme-card rounded-2xl p-10 text-center space-y-2">
          <Star className="mx-auto h-8 w-8 text-amber-400/60" />
          <p className="text-base font-semibold text-[#F1F5F9]">
            {lang === 'ar' ? 'لا توجد تقييمات مضافة بعد' : 'No client reviews added yet'}
          </p>
          <p className="text-sm text-[#94A3B8]">
            {lang === 'ar'
              ? 'اضغط "إضافة رأي عميل" لإضافة أول تقييم حقيقي ليظهر مباشرة في الصفحة الرئيسية.'
              : 'Click "Add Review" to publish your first genuine testimonial.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {items.map((item) => {
            const isBusy = busyId === item.id;
            return (
              <div key={item.id} className="theme-card flex flex-col justify-between rounded-2xl p-5 space-y-4">
                <div className="space-y-3">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-0.5">
                      {[1, 2, 3, 4, 5].map((star) => (
                        <Star
                          key={star}
                          className={`h-4 w-4 ${
                            star <= item.rating
                              ? 'fill-amber-400 text-amber-400'
                              : 'text-[#334155]'
                          }`}
                        />
                      ))}
                    </div>
                    <div className="flex flex-wrap items-center gap-1.5">
                      {!item.published && item.orderId && (
                        <span className="rounded-md border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 text-[11px] font-semibold text-amber-300">
                          {lang === 'ar' ? 'بانتظار المراجعة (عميل)' : 'Pending Client Review'}
                        </span>
                      )}
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          item.published
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : 'border-[#6366F1]/30 bg-[#0B1020] text-[#94A3B8]'
                        }`}
                      >
                        {item.published
                          ? lang === 'ar'
                            ? 'منشور'
                            : 'Published'
                          : lang === 'ar'
                            ? 'مخفي'
                            : 'Hidden'}
                      </span>
                    </div>
                  </div>
                  <p className="text-sm leading-relaxed text-[#E2E8F0]">“{item.quote}”</p>
                  <div>
                    <p className="text-sm font-bold text-[#F1F5F9]">{item.clientName}</p>
                    {item.business && (
                      <p className="text-xs text-[#94A3B8]">{item.business}</p>
                    )}
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-end gap-2 border-t border-[#6366F1]/15 pt-3">
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleTogglePublished(item)}
                    className={`inline-flex h-8 items-center gap-1 rounded-lg border px-2.5 text-xs font-semibold disabled:opacity-50 cursor-pointer ${
                      item.published
                        ? 'border-[#6366F1]/25 bg-[#0B1020] text-[#E2E8F0] hover:border-[#22D3EE]'
                        : 'border-emerald-500/50 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                    }`}
                  >
                    {item.published ? (
                      <EyeOff className="h-3.5 w-3.5 text-[#94A3B8]" />
                    ) : (
                      <Eye className="h-3.5 w-3.5 text-emerald-400" />
                    )}
                    <span>
                      {item.published
                        ? lang === 'ar'
                          ? 'إخفاء'
                          : 'Hide'
                        : lang === 'ar'
                          ? 'نشر على الموقع'
                          : 'Publish'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={() => openEditForm(item)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#6366F1]/30 bg-[#1B2547] px-2.5 text-xs text-[#818CF8] hover:border-[#22D3EE] cursor-pointer"
                  >
                    <Pencil className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'تعديل' : 'Edit'}</span>
                  </button>
                  {confirmDeleteId === item.id ? (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleDelete(item.id)}
                        className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white cursor-pointer"
                      >
                        {lang === 'ar' ? 'تأكيد' : 'Confirm'}
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(null)}
                        className="h-8 rounded-lg border border-[#6366F1]/25 px-2 text-xs text-[#94A3B8] cursor-pointer"
                      >
                        {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                      </button>
                    </div>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(item.id)}
                      aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 text-red-400 hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
