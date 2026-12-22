import React, {useState} from 'react';
import {AlertCircle, Loader2, Plus, Trash2, X} from 'lucide-react';
import type {ProjectCategory, ProjectGalleryItem, TechKey} from '../../data/portfolioData';
import {
  sanitizeSlug,
  type FirestoreProject,
  type ProjectDraftInput,
} from '../../lib/portfolioService';
import {useLanguage} from '../../context/LanguageContext';
import {TECH_META} from '../TechIcon';
import {WebPImageUploader} from './WebPImageUploader';

const ALL_TECHS: TechKey[] = [
  'react',
  'typescript',
  'tailwind',
  'firebase',
  'javascript',
  'vite',
  'html',
  'css',
  'pwa',
  'i18n',
  'whatsapp',
  'ai',
  'cloudflare',
];

const CATEGORIES: {value: Exclude<ProjectCategory, 'all'>; label: {ar: string; en: string}}[] = [
  {value: 'restaurants', label: {ar: 'مطاعم', en: 'Restaurants'}},
  {value: 'business', label: {ar: 'مواقع شركات', en: 'Business Websites'}},
  {value: 'dashboards', label: {ar: 'لوحات تحكم', en: 'Dashboards'}},
];

interface ProjectEditorModalProps {
  project: FirestoreProject | null;
  nextOrder: number;
  onClose: () => void;
  onSave: (projectId: string, data: ProjectDraftInput, isNew: boolean) => Promise<void>;
}

export const ProjectEditorModal: React.FC<ProjectEditorModalProps> = ({
  project,
  nextOrder,
  onClose,
  onSave,
}) => {
  const {lang} = useLanguage();
  const isNew = !project;

  const [slug, setSlug] = useState(project?.slug || '');
  const [category, setCategory] = useState<Exclude<ProjectCategory, 'all'>>(
    project?.category || 'restaurants',
  );
  const [year, setYear] = useState(project?.year || String(new Date().getFullYear()));
  const [published, setPublished] = useState(project ? project.published : true);
  const [nameAr, setNameAr] = useState(project?.name.ar || '');
  const [nameEn, setNameEn] = useState(project?.name.en || '');
  const [shortAr, setShortAr] = useState(project?.shortDescription.ar || '');
  const [shortEn, setShortEn] = useState(project?.shortDescription.en || '');
  const [roleAr, setRoleAr] = useState(project?.role.ar || '');
  const [roleEn, setRoleEn] = useState(project?.role.en || '');
  const [overviewAr, setOverviewAr] = useState(project?.overview.ar || '');
  const [overviewEn, setOverviewEn] = useState(project?.overview.en || '');
  const [problemAr, setProblemAr] = useState(project?.problem.ar || '');
  const [problemEn, setProblemEn] = useState(project?.problem.en || '');
  const [solutionAr, setSolutionAr] = useState(project?.solution.ar || '');
  const [solutionEn, setSolutionEn] = useState(project?.solution.en || '');
  const [featuresAr, setFeaturesAr] = useState((project?.features.ar || []).join('\n'));
  const [featuresEn, setFeaturesEn] = useState((project?.features.en || []).join('\n'));
  const [technologies, setTechnologies] = useState<TechKey[]>(
    project?.technologies || ['react', 'typescript', 'tailwind'],
  );
  const [liveUrl, setLiveUrl] = useState(project?.liveUrl || '');
  const [demoVideoUrl, setDemoVideoUrl] = useState(project?.demoVideoUrl || '');
  const [coverImage, setCoverImage] = useState(project?.coverImage || '');
  const [coverAltAr, setCoverAltAr] = useState(project?.coverAlt.ar || '');
  const [coverAltEn, setCoverAltEn] = useState(project?.coverAlt.en || '');
  const [isCoverPlaceholder, setIsCoverPlaceholder] = useState(
    Boolean(project?.isCoverPlaceholder),
  );
  const [gallery, setGallery] = useState<ProjectGalleryItem[]>(project?.gallery || []);

  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const toggleTech = (tech: TechKey) => {
    setTechnologies((prev) =>
      prev.includes(tech) ? prev.filter((t) => t !== tech) : [...prev, tech],
    );
  };

  const addGalleryItem = () => {
    setGallery((prev) => [
      ...prev,
      {
        src: '',
        alt: {ar: '', en: ''},
        caption: {ar: '', en: ''},
        isPlaceholder: false,
      },
    ]);
  };

  const updateGalleryItem = (index: number, patch: Partial<ProjectGalleryItem>) => {
    setGallery((prev) =>
      prev.map((item, idx) => (idx === index ? {...item, ...patch} : item)),
    );
  };

  const removeGalleryItem = (index: number) => {
    setGallery((prev) => prev.filter((_, idx) => idx !== index));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    const cleanSlug = sanitizeSlug(slug || nameEn);
    if (cleanSlug.length < 2) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال رابط مختصر (Slug) بحروف إنجليزية (2 حروف على الأقل).'
          : 'Please enter a valid English URL slug (at least 2 characters).',
      );
      return;
    }
    if (!nameAr.trim() || !nameEn.trim()) {
      setError(
        lang === 'ar'
          ? 'اسم المشروع مطلوب بالعربية والإنجليزية.'
          : 'Project name is required in both Arabic and English.',
      );
      return;
    }
    if (!shortAr.trim() || !shortEn.trim()) {
      setError(
        lang === 'ar'
          ? 'الوصف القصير مطلوب بالعربية والإنجليزية.'
          : 'Short description is required in both Arabic and English.',
      );
      return;
    }

    setSaving(true);
    try {
      await onSave(
        isNew ? cleanSlug : project.id,
        {
          slug: cleanSlug,
          order: project ? project.order : nextOrder,
          published,
          category,
          year: year.trim(),
          name: {ar: nameAr, en: nameEn},
          shortDescription: {ar: shortAr, en: shortEn},
          role: {ar: roleAr, en: roleEn},
          overview: {ar: overviewAr, en: overviewEn},
          problem: {ar: problemAr, en: problemEn},
          solution: {ar: solutionAr, en: solutionEn},
          features: {
            ar: featuresAr.split('\n').map((s) => s.trim()).filter(Boolean),
            en: featuresEn.split('\n').map((s) => s.trim()).filter(Boolean),
          },
          technologies,
          liveUrl,
          coverImage,
          coverAlt: {ar: coverAltAr, en: coverAltEn},
          isCoverPlaceholder,
          demoVideoUrl,
          gallery,
        },
        isNew,
      );
      onClose();
    } catch (err) {
      console.error(err);
      setError(
        lang === 'ar'
          ? 'حدث خطأ أثناء حفظ المشروع. تأكد من الحقول وصلاحيات الحساب.'
          : 'Failed to save project. Please check the fields and admin permissions.',
      );
    } finally {
      setSaving(false);
    }
  };

  const fieldClass =
    'w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-3 sm:p-6 backdrop-blur-sm"
    >
      <div className="flex max-h-[92vh] w-full max-w-4xl flex-col overflow-hidden rounded-2xl border border-[#6366F1]/30 bg-[#121A33]">
        <div className="flex items-center justify-between border-b border-[#6366F1]/18 px-6 py-4">
          <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
            {isNew
              ? lang === 'ar'
                ? 'إضافة مشروع جديد'
                : 'Add New Project'
              : lang === 'ar'
                ? `تعديل: ${project.name.ar}`
                : `Edit: ${project.name.en}`}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="inline-flex h-9 w-9 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex-1 overflow-y-auto px-6 py-6 space-y-6">
          {/* Basic metadata */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-4">
            <div className="sm:col-span-2">
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'رابط المشروع (Slug)' : 'URL Slug'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={slug}
                onChange={(e) => setSlug(e.target.value)}
                onBlur={() => setSlug((prev) => sanitizeSlug(prev))}
                className={fieldClass}
                required
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'التصنيف' : 'Category'}
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value as Exclude<ProjectCategory, 'all'>)}
                className={fieldClass}
              >
                {CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label[lang]}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'السنة' : 'Year'}
              </label>
              <input
                type="text"
                dir="ltr"
                maxLength={4}
                value={year}
                onChange={(e) => setYear(e.target.value.replace(/[^\d]/g, '').slice(0, 4))}
                placeholder="2026"
                className={fieldClass}
              />
            </div>
          </div>

          {/* Visibility toggle */}
          <label className="flex items-center justify-between rounded-xl border border-[#6366F1]/20 bg-[#0B1020] px-4 py-3 cursor-pointer">
            <div>
              <p className="text-sm font-medium text-[#F1F5F9]">
                {lang === 'ar' ? 'حالة الظهور' : 'Visibility'}
              </p>
              <p className="text-xs text-[#94A3B8]">
                {published
                  ? lang === 'ar'
                    ? 'منشور — يظهر للجميع على الموقع'
                    : 'Published — visible to all visitors'
                  : lang === 'ar'
                    ? 'مسودة — يظهر في لوحة التحكم فقط'
                    : 'Draft — visible in admin only'}
              </p>
            </div>
            <input
              type="checkbox"
              checked={published}
              onChange={(e) => setPublished(e.target.checked)}
              className="h-5 w-5 accent-[#6366F1] cursor-pointer"
            />
          </label>

          {/* Bilingual names */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'الاسم (بالعربية) *' : 'Name (Arabic) *'}
              </label>
              <input
                type="text"
                dir="rtl"
                value={nameAr}
                onChange={(e) => setNameAr(e.target.value)}
                required
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'الاسم (بالإنجليزية) *' : 'Name (English) *'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={nameEn}
                onChange={(e) => setNameEn(e.target.value)}
                required
                className={fieldClass}
              />
            </div>
          </div>

          {/* Short descriptions */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'وصف قصير (عربي) *' : 'Short Description (Arabic) *'}
              </label>
              <textarea
                rows={3}
                dir="rtl"
                value={shortAr}
                onChange={(e) => setShortAr(e.target.value)}
                required
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'وصف قصير (إنجليزي) *' : 'Short Description (English) *'}
              </label>
              <textarea
                rows={3}
                dir="ltr"
                value={shortEn}
                onChange={(e) => setShortEn(e.target.value)}
                required
                className={fieldClass}
              />
            </div>
          </div>

          {/* Links & Roles */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'رابط المعاينة المباشرة' : 'Live Demo URL'}
              </label>
              <input
                type="url"
                dir="ltr"
                value={liveUrl}
                onChange={(e) => setLiveUrl(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar'
                  ? 'رابط فيديو المعاينة المتكرر اختيارياً (WebM/MP4)'
                  : 'Optional Looping Preview Video URL (WebM/MP4)'}
              </label>
              <input
                type="url"
                dir="ltr"
                value={demoVideoUrl}
                onChange={(e) => setDemoVideoUrl(e.target.value)}
                className={fieldClass}
              />
              {demoVideoUrl && (
                <video
                  src={demoVideoUrl}
                  controls
                  muted
                  playsInline
                  className="mt-2 h-32 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] object-cover"
                />
              )}
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'الدور (عربي)' : 'Role (Arabic)'}
              </label>
              <input
                type="text"
                dir="rtl"
                value={roleAr}
                onChange={(e) => setRoleAr(e.target.value)}
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'الدور (إنجليزي)' : 'Role (English)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={roleEn}
                onChange={(e) => setRoleEn(e.target.value)}
                className={fieldClass}
              />
            </div>
          </div>

          {/* Overview / Problem / Solution */}
          <div className="space-y-4">
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                  {lang === 'ar' ? 'نظرة عامة (عربي)' : 'Overview (Arabic)'}
                </label>
                <textarea rows={3} dir="rtl" value={overviewAr} onChange={(e) => setOverviewAr(e.target.value)} className={fieldClass} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                  {lang === 'ar' ? 'نظرة عامة (إنجليزي)' : 'Overview (English)'}
                </label>
                <textarea rows={3} dir="ltr" value={overviewEn} onChange={(e) => setOverviewEn(e.target.value)} className={fieldClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                  {lang === 'ar' ? 'المشكلة (عربي)' : 'Problem (Arabic)'}
                </label>
                <textarea rows={3} dir="rtl" value={problemAr} onChange={(e) => setProblemAr(e.target.value)} className={fieldClass} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                  {lang === 'ar' ? 'المشكلة (إنجليزي)' : 'Problem (English)'}
                </label>
                <textarea rows={3} dir="ltr" value={problemEn} onChange={(e) => setProblemEn(e.target.value)} className={fieldClass} />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                  {lang === 'ar' ? 'الحل (عربي)' : 'Solution (Arabic)'}
                </label>
                <textarea rows={3} dir="rtl" value={solutionAr} onChange={(e) => setSolutionAr(e.target.value)} className={fieldClass} />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                  {lang === 'ar' ? 'الحل (إنجليزي)' : 'Solution (English)'}
                </label>
                <textarea rows={3} dir="ltr" value={solutionEn} onChange={(e) => setSolutionEn(e.target.value)} className={fieldClass} />
              </div>
            </div>
          </div>

          {/* Features (one per line) */}
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'المميزات (عربي — ميزة في كل سطر)' : 'Features (Arabic — one per line)'}
              </label>
              <textarea rows={4} dir="rtl" value={featuresAr} onChange={(e) => setFeaturesAr(e.target.value)} className={fieldClass} />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'المميزات (إنجليزي — ميزة في كل سطر)' : 'Features (English — one per line)'}
              </label>
              <textarea rows={4} dir="ltr" value={featuresEn} onChange={(e) => setFeaturesEn(e.target.value)} className={fieldClass} />
            </div>
          </div>

          {/* Technologies multi-select */}
          <div>
            <p className="mb-2.5 text-sm font-medium text-[#E2E8F0]">
              {lang === 'ar' ? 'التقنيات المستخدمة' : 'Technologies'}
            </p>
            <div className="flex flex-wrap gap-2">
              {ALL_TECHS.map((tech) => {
                const active = technologies.includes(tech);
                const Icon = TECH_META[tech].icon;
                return (
                  <button
                    key={tech}
                    type="button"
                    onClick={() => toggleTech(tech)}
                    className={`inline-flex items-center gap-1.5 rounded-lg border px-3 py-1.5 text-xs font-medium transition-colors cursor-pointer ${
                      active
                        ? 'border-[#6366F1] bg-[#6366F1]/15 text-[#818CF8]'
                        : 'border-[#6366F1]/20 bg-[#0B1020] text-[#94A3B8] hover:border-[#6366F1]/45'
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{TECH_META[tech].label}</span>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Cover image upload */}
          <div className="rounded-xl border border-[#6366F1]/18 bg-[#0E1529] p-4 space-y-4">
            <WebPImageUploader
              value={coverImage}
              onChange={setCoverImage}
              folder={slug || 'covers'}
              label={lang === 'ar' ? 'صورة الغلاف (Cover)' : 'Cover Image'}
              maxWidth={1400}
            />
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <input
                type="text"
                dir="rtl"
                value={coverAltAr}
                onChange={(e) => setCoverAltAr(e.target.value)}
                placeholder={lang === 'ar' ? 'نص بديل للصورة (عربي)' : 'Cover Alt Text (Arabic)'}
                className={fieldClass}
              />
              <input
                type="text"
                dir="ltr"
                value={coverAltEn}
                onChange={(e) => setCoverAltEn(e.target.value)}
                placeholder={lang === 'ar' ? 'نص بديل للصورة (إنجليزي)' : 'Cover Alt Text (English)'}
                className={fieldClass}
              />
            </div>
            <label className="inline-flex items-center gap-2 text-xs text-[#94A3B8] cursor-pointer">
              <input
                type="checkbox"
                checked={isCoverPlaceholder}
                onChange={(e) => setIsCoverPlaceholder(e.target.checked)}
                className="accent-[#6366F1]"
              />
              <span>
                {lang === 'ar'
                  ? 'هذه الصورة معاينة توضيحية مؤقتة'
                  : 'Mark cover image as illustrative placeholder'}
              </span>
            </label>
          </div>

          {/* Screenshot Gallery */}
          <div className="space-y-4 rounded-xl border border-[#6366F1]/18 bg-[#0E1529] p-4">
            <div className="flex items-center justify-between gap-4">
              <h3 className="text-sm font-semibold text-[#818CF8]">
                {lang === 'ar' ? 'معرض الصور (Gallery)' : 'Screenshot Gallery'}
              </h3>
              <button
                type="button"
                onClick={addGalleryItem}
                className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/35 bg-[#16203D] px-3 text-xs font-medium text-[#818CF8] hover:border-[#6366F1] cursor-pointer"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{lang === 'ar' ? 'إضافة صورة' : 'Add Screenshot'}</span>
              </button>
            </div>

            {gallery.length === 0 ? (
              <p className="text-xs text-[#94A3B8]">
                {lang === 'ar'
                  ? 'لا توجد صور إضافية في المعرض بعد.'
                  : 'No additional gallery screenshots added yet.'}
              </p>
            ) : (
              <div className="space-y-5">
                {gallery.map((item, idx) => (
                  <div
                    key={idx}
                    className="rounded-xl border border-[#6366F1]/15 bg-[#121A33] p-4 space-y-3"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-[#6366F1] tabular-nums">
                        #{idx + 1}
                      </span>
                      <button
                        type="button"
                        onClick={() => removeGalleryItem(idx)}
                        className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'حذف' : 'Remove'}</span>
                      </button>
                    </div>

                    <WebPImageUploader
                      value={item.src}
                      onChange={(url) => updateGalleryItem(idx, {src: url})}
                      folder={`${slug || 'project'}-gallery`}
                      label={lang === 'ar' ? `صورة المعرض ${idx + 1}` : `Gallery Image ${idx + 1}`}
                      maxWidth={1200}
                      aspectClass="aspect-[4/3]"
                    />

                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                      <input
                        type="text"
                        dir="rtl"
                        value={item.alt.ar}
                        onChange={(e) =>
                          updateGalleryItem(idx, {alt: {...item.alt, ar: e.target.value}})
                        }
                        placeholder="Alt (عربي)"
                        className={fieldClass}
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={item.alt.en}
                        onChange={(e) =>
                          updateGalleryItem(idx, {alt: {...item.alt, en: e.target.value}})
                        }
                        placeholder="Alt (English)"
                        className={fieldClass}
                      />
                      <input
                        type="text"
                        dir="rtl"
                        value={item.caption?.ar || ''}
                        onChange={(e) =>
                          updateGalleryItem(idx, {
                            caption: {ar: e.target.value, en: item.caption?.en || ''},
                          })
                        }
                        placeholder="Caption (عربي)"
                        className={fieldClass}
                      />
                      <input
                        type="text"
                        dir="ltr"
                        value={item.caption?.en || ''}
                        onChange={(e) =>
                          updateGalleryItem(idx, {
                            caption: {ar: item.caption?.ar || '', en: e.target.value},
                          })
                        }
                        placeholder="Caption (English)"
                        className={fieldClass}
                      />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>

          {error && (
            <div
              role="alert"
              className="flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-300"
            >
              <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex items-center justify-end gap-3 border-t border-[#6366F1]/18 pt-5">
            <button
              type="button"
              onClick={onClose}
              className="h-11 rounded-lg border border-[#6366F1]/30 px-5 text-sm font-medium text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
            >
              {lang === 'ar' ? 'إلغاء' : 'Cancel'}
            </button>
            <button
              type="submit"
              disabled={saving}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
            >
              {saving && <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />}
              <span>
                {saving
                  ? lang === 'ar'
                    ? 'جاري الحفظ...'
                    : 'Saving...'
                  : lang === 'ar'
                    ? 'حفظ المشروع'
                    : 'Save Project'}
              </span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
