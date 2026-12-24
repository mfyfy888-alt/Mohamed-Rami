import React, {useState} from 'react';
import {AlertCircle, CheckCircle2, Loader2, Send, Wrench, X} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {
  MAINTENANCE_TYPE_META,
  submitMaintenanceRequest,
  type MaintenanceRequestType,
  type MaintenanceUrgency,
} from '../lib/maintenanceService';

interface MaintenanceRequestModalProps {
  orderId: string;
  projectName: string;
  clientName?: string;
  clientPhone?: string;
  onClose: () => void;
  onSubmitted?: (id: string) => void;
}

const REQUEST_TYPES: MaintenanceRequestType[] = [
  'modification',
  'bug_fix',
  'new_feature',
  'monthly_plan',
];

export const MaintenanceRequestModal: React.FC<MaintenanceRequestModalProps> = ({
  orderId,
  projectName,
  clientName,
  clientPhone,
  onClose,
  onSubmitted,
}) => {
  const {lang} = useLanguage();
  const {user} = useClientAuth();

  const [requestType, setRequestType] = useState<MaintenanceRequestType>('modification');
  const [urgency, setUrgency] = useState<MaintenanceUrgency>('normal');
  const [title, setTitle] = useState('');
  const [details, setDetails] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [createdId, setCreatedId] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!user) return;
    if (title.trim().length < 3) {
      setError(
        lang === 'ar'
          ? 'اكتب عنواناً مختصراً للطلب (3 أحرف على الأقل).'
          : 'Please enter a short title (at least 3 characters).',
      );
      return;
    }
    if (details.trim().length < 5) {
      setError(
        lang === 'ar'
          ? 'اكتب تفاصيل التعديل أو الميزة المطلوبة.'
          : 'Please describe the requested update or feature.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const id = await submitMaintenanceRequest({
        clientUid: user.uid,
        clientEmail: user.email || '',
        clientName: (clientName || user.displayName || 'Client').trim(),
        clientPhone: (clientPhone || '').trim(),
        orderId,
        projectName,
        requestType,
        title,
        details,
        urgency,
      });
      setCreatedId(id);
      onSubmitted?.(id);
    } catch {
      setError(
        lang === 'ar'
          ? 'تعذر إرسال الطلب حالياً. حاول مرة أخرى.'
          : 'Could not submit your request right now. Please try again.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/82 p-3 backdrop-blur-sm sm:p-4"
    >
      <div className="theme-card relative max-h-[92svh] w-full max-w-lg overflow-y-auto rounded-2xl p-5 sm:p-6">
        <div className="flex items-start justify-between gap-3 border-b border-[#6366F1]/18 pb-4">
          <div className="flex items-center gap-2.5">
            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#22D3EE]/35 bg-[#22D3EE]/10 text-[#22D3EE]">
              <Wrench className="h-5 w-5" />
            </span>
            <div>
              <h2 className="font-display text-lg font-bold text-[#F1F5F9]">
                {lang === 'ar'
                  ? 'طلب صيانة أو إضافة ميزة'
                  : 'Maintenance or Feature Request'}
              </h2>
              <p className="text-xs text-[#94A3B8]">{projectName}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="rounded-lg p-1.5 text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {createdId ? (
          <div className="py-8 text-center space-y-4">
            <CheckCircle2 className="mx-auto h-12 w-12 text-emerald-400" />
            <h3 className="text-lg font-bold text-[#F1F5F9]">
              {lang === 'ar' ? 'تم استلام طلبك بنجاح!' : 'Request Received!'}
            </h3>
            <p className="text-xs leading-relaxed text-[#94A3B8]">
              {lang === 'ar'
                ? 'تم حفظ الطلب في بوابتك، وهيوصلك إشعار فوري أول ما نراجعه ونحدد التكلفة والمدة.'
                : 'Your request is saved in your portal. You will get an instant notification once we review and quote it.'}
            </p>
            <p dir="ltr" className="font-mono text-xs text-[#22D3EE]">
              {createdId}
            </p>
            <button
              type="button"
              onClick={onClose}
              className="inline-flex h-10 items-center justify-center rounded-xl brand-gradient-bg px-6 text-xs font-bold text-white cursor-pointer"
            >
              {lang === 'ar' ? 'العودة لبوابتي' : 'Back to Portal'}
            </button>
          </div>
        ) : (
          <form onSubmit={handleSubmit} className="mt-4 space-y-4">
            <div>
              <label className="mb-2 block text-xs font-semibold text-[#CBD5E1]">
                {lang === 'ar' ? 'نوع الطلب' : 'Request Type'}
              </label>
              <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                {REQUEST_TYPES.map((type) => {
                  const meta = MAINTENANCE_TYPE_META[type];
                  const active = requestType === type;
                  return (
                    <button
                      key={type}
                      type="button"
                      onClick={() => setRequestType(type)}
                      className={`rounded-xl border p-3 text-start transition-colors cursor-pointer ${
                        active
                          ? 'border-[#22D3EE] bg-[#22D3EE]/10 text-[#F1F5F9]'
                          : 'border-[#6366F1]/22 bg-[#0B1020] text-[#CBD5E1] hover:border-[#6366F1]/45'
                      }`}
                    >
                      <p className="text-xs font-bold">{meta[lang]}</p>
                      <p className="mt-0.5 text-[11px] leading-snug text-[#94A3B8]">
                        {lang === 'ar' ? meta.descAr : meta.descEn}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                {lang === 'ar' ? 'عنوان مختصر' : 'Short Title'}
              </label>
              <input
                type="text"
                required
                maxLength={140}
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'مثال: إضافة طباعة فاتورة PDF أو تعديل لوحة التحكم'
                    : 'e.g. Add PDF invoice export or dashboard tweak'
                }
                className="w-full rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                {lang === 'ar' ? 'تفاصيل الطلب' : 'Details'}
              </label>
              <textarea
                rows={4}
                required
                maxLength={1500}
                value={details}
                onChange={(e) => setDetails(e.target.value)}
                placeholder={
                  lang === 'ar'
                    ? 'اشرح التعديل أو الميزة أو المشكلة بشكل واضح عشان نقدّر التكلفة والوقت بدقة...'
                    : 'Describe the change, feature, or issue clearly so we can quote it accurately...'
                }
                className="w-full rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
              />
            </div>

            <div>
              <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                {lang === 'ar' ? 'الأولوية' : 'Priority'}
              </label>
              <div className="grid grid-cols-2 gap-2">
                {(
                  [
                    {key: 'normal', ar: 'عادي', en: 'Normal'},
                    {key: 'urgent', ar: 'عاجل', en: 'Urgent'},
                  ] as Array<{key: MaintenanceUrgency; ar: string; en: string}>
                ).map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => setUrgency(item.key)}
                    className={`h-9 rounded-lg border text-xs font-semibold transition-colors cursor-pointer ${
                      urgency === item.key
                        ? item.key === 'urgent'
                          ? 'border-amber-400 bg-amber-500/15 text-amber-200'
                          : 'border-[#22D3EE] bg-[#22D3EE]/12 text-[#22D3EE]'
                        : 'border-[#6366F1]/22 bg-[#0B1020] text-[#94A3B8]'
                    }`}
                  >
                    {item[lang]}
                  </button>
                ))}
              </div>
            </div>

            {error && (
              <div className="flex items-center gap-2 rounded-xl border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-300">
                <AlertCircle className="h-4 w-4 shrink-0" />
                <span>{error}</span>
              </div>
            )}

            <div className="flex items-center justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={onClose}
                className="h-10 rounded-xl border border-[#6366F1]/30 px-4 text-xs font-medium text-[#CBD5E1] hover:border-[#22D3EE] cursor-pointer"
              >
                {lang === 'ar' ? 'إلغاء' : 'Cancel'}
              </button>
              <button
                type="submit"
                disabled={submitting}
                className="inline-flex h-10 items-center gap-2 rounded-xl brand-gradient-bg px-5 text-xs font-bold text-white hover:opacity-95 disabled:opacity-60 cursor-pointer"
              >
                {submitting ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <Send className="h-4 w-4" />
                )}
                <span>{lang === 'ar' ? 'إرسال الطلب' : 'Submit Request'}</span>
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
