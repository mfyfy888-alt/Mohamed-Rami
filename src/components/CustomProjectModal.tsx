import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  Send,
  Sparkles,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {submitCustomRequest} from '../lib/customRequestsService';
import {WhatsAppIcon} from './SocialIcons';

export interface CustomProjectPrefill {
  projectType?: string;
  budgetEstimate?: string;
  addons?: string[];
  details?: string;
}

interface CustomProjectModalProps {
  prefill?: CustomProjectPrefill;
  onClose: () => void;
}

const DEFAULT_PROJECT_TYPES = {
  ar: [
    'منيو إلكتروني لمطعم',
    'موقع تعريفي لشركة',
    'متجر إلكتروني',
    'لوحة تحكم / نظام خاص',
    'فكرة مخصصة أخرى',
  ],
  en: [
    'Digital Restaurant Menu',
    'Business Website',
    'E-commerce Store',
    'Custom Dashboard / System',
    'Other Custom Idea',
  ],
};

export const CustomProjectModal: React.FC<CustomProjectModalProps> = ({
  prefill,
  onClose,
}) => {
  const {lang} = useLanguage();
  const {buildDynamicWhatsAppUrl} = useSiteData();
  const {user} = useClientAuth();

  const [name, setName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [projectType, setProjectType] = useState(
    prefill?.projectType || DEFAULT_PROJECT_TYPES[lang][0],
  );
  const [budgetEstimate, setBudgetEstimate] = useState(prefill?.budgetEstimate || '');
  const [addons] = useState<string[]>(prefill?.addons || []);
  const [details, setDetails] = useState(prefill?.details || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError(lang === 'ar' ? 'يرجى كتابة الاسم بالكامل.' : 'Please enter your full name.');
      return;
    }
    if (phone.trim().length < 6) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة رقم هاتف أو واتساب صحيح.'
          : 'Please enter a valid phone or WhatsApp number.',
      );
      return;
    }
    if (details.trim().length < 8) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة وصف بسيط لفكرة المشروع (8 أحرف على الأقل).'
          : 'Please describe your project idea briefly (at least 8 characters).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const id = await submitCustomRequest({
        name,
        phone,
        projectType,
        budgetEstimate,
        addons,
        details,
      });
      setRequestId(id);
    } catch {
      setError(
        lang === 'ar'
          ? 'تعذر إرسال الطلب حالياً. حاول مرة أخرى أو تواصل عبر واتساب.'
          : 'Could not submit your request right now. Please try again or reach us via WhatsApp.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyId = async () => {
    if (!requestId) return;
    try {
      await navigator.clipboard.writeText(requestId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard errors
    }
  };

  const waUrl = buildDynamicWhatsAppUrl(
    lang === 'ar'
      ? `السلام عليكم، أرسلت طلب مشروع مخصص (${requestId || ''})\nالاسم: ${name}\nنوع المشروع: ${projectType}${
          budgetEstimate ? `\nالتقدير المبدئي: ${budgetEstimate}` : ''
        }${addons.length ? `\nالإضافات: ${addons.join('، ')}` : ''}\nالتفاصيل: ${details}`
      : `Hello, I submitted a custom project request (${requestId || ''})\nName: ${name}\nProject Type: ${projectType}${
          budgetEstimate ? `\nEstimated Budget: ${budgetEstimate}` : ''
        }${addons.length ? `\nAdd-ons: ${addons.join(', ')}` : ''}\nDetails: ${details}`,
  );

  const fieldClass =
    'w-full rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#22D3EE] focus:outline-none';

  return (
    <AnimatePresence>
      <motion.div
        initial={{opacity: 0}}
        animate={{opacity: 1}}
        exit={{opacity: 0}}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/82 p-3 sm:p-6 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-project-modal-title"
      >
        <motion.div
          initial={{opacity: 0, scale: 0.94, y: 18}}
          animate={{opacity: 1, scale: 1, y: 0}}
          exit={{opacity: 0, scale: 0.95, y: 14}}
          transition={{type: 'spring', stiffness: 360, damping: 28}}
          className="flex max-h-[92svh] w-full max-w-lg flex-col overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/75"
        >
          {/* Header */}
          <div className="flex items-start justify-between gap-3 border-b border-[#6366F1]/20 bg-gradient-to-r from-[#17214A] to-[#121A33] px-5 py-4">
            <div className="flex items-center gap-3">
              <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-[#0B1020]">
                <Sparkles className="h-5 w-5" aria-hidden="true" />
              </div>
              <div>
                <h2
                  id="custom-project-modal-title"
                  className="font-display text-lg font-bold text-[#F1F5F9]"
                >
                  {lang === 'ar' ? 'طلب مشروع مخصص' : 'Request a Custom Project'}
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'يصل طلبك فوراً للوحة الإدارة لمراجعته والرد عليك'
                    : 'Sent directly to our dashboard for review and quote'}
                </p>
              </div>
            </div>
            <button
              type="button"
              onClick={onClose}
              aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
            >
              <X className="h-4.5 w-4.5" />
            </button>
          </div>

          <div className="flex-1 overflow-y-auto px-5 py-5">
            {requestId ? (
              <div className="space-y-4 py-2 text-center">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
                  <CheckCircle2 className="h-7 w-7" />
                </div>
                <h3 className="font-display text-xl font-bold text-[#F1F5F9]">
                  {lang === 'ar'
                    ? 'تم استلام طلب مشروعك بنجاح!'
                    : 'Custom Request Received!'}
                </h3>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'سأراجع تفاصيل مشروعك وأتواصل معك على واتساب أو هاتفك قريباً بعرض السعر وخطة التنفيذ.'
                    : 'I will review your specifications and follow up shortly with a clear quote and timeline.'}
                </p>

                <div className="mx-auto inline-flex items-center gap-2 rounded-xl border border-[#22D3EE]/30 bg-[#0B1020] px-3.5 py-2">
                  <span className="text-xs text-[#94A3B8]">
                    {lang === 'ar' ? 'رقم الطلب:' : 'Request ID:'}
                  </span>
                  <span dir="ltr" className="font-mono text-xs font-semibold text-[#22D3EE]">
                    {requestId}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopyId()}
                    aria-label={lang === 'ar' ? 'نسخ رقم الطلب' : 'Copy request ID'}
                    className="rounded-md p-1 text-[#94A3B8] hover:text-[#22D3EE] cursor-pointer"
                  >
                    {copiedId ? (
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                    ) : (
                      <Copy className="h-3.5 w-3.5" />
                    )}
                  </button>
                </div>

                <div className="flex flex-col gap-2.5 pt-2">
                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-[#052E16] transition-colors hover:bg-[#1DA851] hover:text-white"
                  >
                    <WhatsAppIcon className="h-4.5 w-4.5" />
                    <span>
                      {lang === 'ar'
                        ? 'متابعة الطلب عبر واتساب'
                        : 'Continue on WhatsApp'}
                    </span>
                  </a>
                  <button
                    type="button"
                    onClick={onClose}
                    className="h-10 rounded-xl border border-[#6366F1]/25 text-xs font-medium text-[#CBD5E1] hover:border-[#22D3EE] cursor-pointer"
                  >
                    {lang === 'ar' ? 'إغلاق' : 'Close'}
                  </button>
                </div>
              </div>
            ) : (
              <form onSubmit={handleSubmit} className="space-y-4">
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                      {lang === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={name}
                      onChange={(e) => setName(e.target.value)}
                      placeholder={lang === 'ar' ? 'مثال: محمود حسن' : 'Your full name'}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                      {lang === 'ar' ? 'رقم الهاتف / واتساب *' : 'Phone / WhatsApp *'}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      maxLength={30}
                      value={phone}
                      onChange={(e) => setPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                      {lang === 'ar' ? 'نوع المشروع *' : 'Project Type *'}
                    </label>
                    <select
                      value={projectType}
                      onChange={(e) => setProjectType(e.target.value)}
                      className={fieldClass}
                    >
                      {!DEFAULT_PROJECT_TYPES[lang].includes(projectType) && (
                        <option value={projectType} className="bg-[#0B1020]">
                          {projectType}
                        </option>
                      )}
                      {DEFAULT_PROJECT_TYPES[lang].map((typeLabel) => (
                        <option key={typeLabel} value={typeLabel} className="bg-[#0B1020]">
                          {typeLabel}
                        </option>
                      ))}
                    </select>
                  </div>
                  <div>
                    <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                      {lang === 'ar' ? 'الميزانية التقديرية' : 'Estimated Budget'}
                    </label>
                    <input
                      type="text"
                      maxLength={100}
                      value={budgetEstimate}
                      onChange={(e) => setBudgetEstimate(e.target.value)}
                      placeholder={
                        lang === 'ar' ? 'مثال: 4,000 - 7,000 ج.م' : 'e.g. $150 - $300'
                      }
                      className={fieldClass}
                    />
                  </div>
                </div>

                {addons.length > 0 && (
                  <div className="rounded-xl border border-[#22D3EE]/25 bg-[#0B1020]/80 p-3">
                    <p className="mb-2 text-[11px] font-medium text-[#22D3EE]">
                      {lang === 'ar' ? 'الإضافات المختارة:' : 'Selected add-ons:'}
                    </p>
                    <div className="flex flex-wrap gap-1.5">
                      {addons.map((addon) => (
                        <span
                          key={addon}
                          className="rounded-lg border border-[#6366F1]/30 bg-[#1B2547] px-2.5 py-1 text-[11px] text-[#E2E8F0]"
                        >
                          {addon}
                        </span>
                      ))}
                    </div>
                  </div>
                )}

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    {lang === 'ar' ? 'تفاصيل المشروع وفكرتك *' : 'Project Details *'}
                  </label>
                  <textarea
                    rows={4}
                    required
                    maxLength={1500}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder={
                      lang === 'ar'
                        ? 'اكتب فكرة الموقع، عدد الصفحات، أو أي مزايا إضافية تحتاجها...'
                        : 'Describe your goals, key pages, or custom features needed...'
                    }
                    className={fieldClass}
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <button
                  type="submit"
                  disabled={submitting}
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-semibold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/25 disabled:opacity-60 cursor-pointer"
                >
                  {submitting ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Send className="h-4 w-4" />
                  )}
                  <span>
                    {lang === 'ar' ? 'إرسال طلب المشروع' : 'Submit Project Request'}
                  </span>
                </button>
              </form>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
