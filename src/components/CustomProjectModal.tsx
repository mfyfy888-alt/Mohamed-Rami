import React, {useEffect, useMemo, useState} from 'react';
import {Link} from 'react-router-dom';
import {AnimatePresence, motion} from 'framer-motion';
import {
  AlertCircle,
  Ban,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Info,
  Loader2,
  Lock,
  LogIn,
  Send,
  Sparkles,
  Wallet,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {submitCustomRequest} from '../lib/customRequestsService';
import {
  BUDGET_SCOPES,
  BUDGET_TIERS,
  FIXED_SCOPE_ADDON_TAG,
  FIXED_SCOPE_THRESHOLD_EGP,
  isUnder4kBudget,
  parseSingleBudgetNumber,
  resolveBudgetScopeKey,
  type BudgetTierKey,
} from '../lib/budgetConfig';
import {WhatsAppIcon} from './SocialIcons';

export interface CustomProjectPrefill {
  projectType?: string;
  budgetEstimate?: string;
  budgetTier?: BudgetTierKey;
  addons?: string[];
  details?: string;
}

interface CustomProjectModalProps {
  prefill?: CustomProjectPrefill;
  onClose: () => void;
}

const DEFAULT_PROJECT_TYPES = {
  ar: [
    'سيستم إدارة عيادة / دكتور',
    'سيستم إدارة طلاب / سنتر / مدرسة',
    'منيو إلكتروني / سيستم مطعم',
    'سيستم مخازن / مبيعات / شركة',
    'موقع تعريفي لشركة',
    'متجر إلكتروني',
    'لوحة تحكم / نظام خاص',
    'سيستم / فكرة مخصصة أخرى',
  ],
  en: [
    'Clinic / Doctor Management System',
    'Student / School Management System',
    'Digital Restaurant Menu / POS',
    'Inventory / Sales / Company System',
    'Business Website',
    'E-commerce Store',
    'Custom Dashboard / System',
    'Other Custom System / Idea',
  ],
};

function inferInitialTier(prefill?: CustomProjectPrefill): BudgetTierKey {
  if (prefill?.budgetTier) return prefill.budgetTier;
  const est = (prefill?.budgetEstimate || '').trim();
  if (!est) return '4k_8k';
  if (isUnder4kBudget(est, prefill?.addons)) return 'under_4k';
  const num = parseSingleBudgetNumber(est, true);
  if (num !== null) {
    if (num < FIXED_SCOPE_THRESHOLD_EGP) return 'under_4k';
    if (num <= 8000) return '4k_8k';
    if (num <= 15000) return '8k_15k';
    return 'over_15k';
  }
  return 'custom';
}

export const CustomProjectModal: React.FC<CustomProjectModalProps> = ({
  prefill,
  onClose,
}) => {
  const {lang} = useLanguage();
  const {buildDynamicWhatsAppUrl} = useSiteData();
  const {user, openAuthModal} = useClientAuth();

  const [name, setName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [projectType, setProjectType] = useState(
    prefill?.projectType || DEFAULT_PROJECT_TYPES[lang][0],
  );
  const [budgetTier, setBudgetTier] = useState<BudgetTierKey>(() => inferInitialTier(prefill));
  const [exactBudgetInput, setExactBudgetInput] = useState(() => {
    const raw = (prefill?.budgetEstimate || '').trim();
    const num = parseSingleBudgetNumber(raw, true);
    return num ? String(Math.round(num)) : '';
  });
  const [fixedScopeAgreed, setFixedScopeAgreed] = useState(false);
  const [addons] = useState<string[]>(prefill?.addons || []);
  const [details, setDetails] = useState(prefill?.details || '');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [requestId, setRequestId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  // Autofill name when user signs in via Google while modal is open
  useEffect(() => {
    if (user?.displayName && !name.trim()) {
      setName(user.displayName);
    }
  }, [user, name]);

  const parsedExactBudget = useMemo(
    () => parseSingleBudgetNumber(exactBudgetInput, true),
    [exactBudgetInput],
  );

  const activeScopeKey = useMemo(
    () => resolveBudgetScopeKey(budgetTier, parsedExactBudget),
    [budgetTier, parsedExactBudget],
  );
  const activeScope = BUDGET_SCOPES[activeScopeKey];
  const isFixedScopeUnder4k = Boolean(activeScope.lockedFixedScope);

  useEffect(() => {
    if (!isFixedScopeUnder4k) {
      setFixedScopeAgreed(false);
    }
  }, [isFixedScopeUnder4k]);

  const effectiveBudgetEstimate = useMemo(() => {
    const tier = BUDGET_TIERS.find((t) => t.key === budgetTier) || BUDGET_TIERS[1];
    if (budgetTier === 'under_4k') {
      if (parsedExactBudget && parsedExactBudget > 0 && parsedExactBudget < FIXED_SCOPE_THRESHOLD_EGP) {
        const formatted = Math.round(parsedExactBudget).toLocaleString('en-US');
        return lang === 'ar'
          ? `${formatted} ج (نطاق مخصص ثابت < 4,000)`
          : `${formatted} EGP (Fixed Scope < 4,000)`;
      }
      return tier.defaultEstimate[lang];
    }
    if (budgetTier === 'custom') {
      if (exactBudgetInput.trim()) {
        const num = parsedExactBudget;
        if (num && num < FIXED_SCOPE_THRESHOLD_EGP) {
          const formatted = Math.round(num).toLocaleString('en-US');
          return lang === 'ar'
            ? `${formatted} ج (نطاق مخصص ثابت < 4,000)`
            : `${formatted} EGP (Fixed Scope < 4,000)`;
        }
        return num
          ? lang === 'ar'
            ? `${Math.round(num).toLocaleString('en-US')} ج.م`
            : `${Math.round(num).toLocaleString('en-US')} EGP`
          : exactBudgetInput.trim().slice(0, 100);
      }
      return lang === 'ar' ? 'مبلغ محدد (غير مكتوب)' : 'Custom Amount';
    }
    return tier.defaultEstimate[lang];
  }, [budgetTier, exactBudgetInput, parsedExactBudget, lang]);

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

    if (!user) {
      openAuthModal(
        lang === 'ar'
          ? 'سجّل الدخول بحساب جوجل أولاً عشان طلبك يتحفظ في حسابك على الموقع وتتابع موافقتنا والدفع فور القبول.'
          : 'Sign in with Google first so your request stays saved in your account until approved for payment.',
      );
      return;
    }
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
    if (budgetTier === 'custom' && !exactBudgetInput.trim()) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة الميزانية المتوقعة أو اختيار شريحة جاهزة.'
          : 'Please enter your budget amount or pick a tier.',
      );
      return;
    }
    if (
      budgetTier === 'under_4k' &&
      parsedExactBudget !== null &&
      parsedExactBudget >= FIXED_SCOPE_THRESHOLD_EGP
    ) {
      setError(
        lang === 'ar'
          ? 'المبلغ المكتوب 4,000 ج أو أكثر — اختر شريحة «4,000 – 8,000 ج» أو «مبلغ محدد».'
          : 'Amount is 4,000 EGP or more — pick the 4,000–8,000 EGP or Exact Amount tier.',
      );
      return;
    }
    if (isFixedScopeUnder4k && !fixedScopeAgreed) {
      setError(
        lang === 'ar'
          ? 'يرجى الموافقة على شروط النطاق المخصص الثابت لميزانية أقل من 4,000 ج للمتابعة.'
          : 'Please agree to the fixed MVP scope terms for budgets under 4,000 EGP to continue.',
      );
      return;
    }
    if (details.trim().length < 8) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة وصف بسيط لفكرة المشروع أو السيستم (8 أحرف على الأقل).'
          : 'Please describe your project or system idea briefly (at least 8 characters).',
      );
      return;
    }

    const finalAddons = isFixedScopeUnder4k
      ? Array.from(new Set([FIXED_SCOPE_ADDON_TAG, ...addons])).slice(0, 12)
      : addons.slice(0, 12);

    const fixedScopeNote = isFixedScopeUnder4k
      ? lang === 'ar'
        ? '\n\n[موافقة العميل: نطاق مخصص ثابت أقل من 4,000 ج — لا يزيد ولا يقل، قابل للتطوير في مراحل لاحقة]'
        : '\n\n[Client Confirmed: Fixed MVP scope under 4,000 EGP — exact scope, expandable later]'
      : '';

    const finalDetails = (details.trim() + fixedScopeNote).slice(0, 1500);

    setSubmitting(true);
    try {
      const id = await submitCustomRequest({
        name,
        phone,
        projectType,
        budgetEstimate: effectiveBudgetEstimate.slice(0, 100),
        addons: finalAddons,
        details: finalDetails,
        clientUid: user.uid,
        clientEmail: user.email || undefined,
      });
      setRequestId(id);
    } catch {
      setError(
        lang === 'ar'
          ? 'تعذر حفظ الطلب حالياً. حاول مرة أخرى أو تواصل عبر واتساب.'
          : 'Could not save your request right now. Please try again or reach us via WhatsApp.',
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
      ? `السلام عليكم، أرسلت طلب مشروع مخصص (${requestId || ''}) وحُفظ في حسابي على الموقع\nالاسم: ${name}\nنوع المشروع: ${projectType}\nالميزانية: ${effectiveBudgetEstimate}${
          isFixedScopeUnder4k ? '\nالنطاق: نطاق مخصص ثابت أقل من 4,000 ج (لا يزيد ولا يقل)' : ''
        }${addons.length ? `\nالإضافات: ${addons.join('، ')}` : ''}\nالتفاصيل: ${details}`
      : `Hello, I submitted a custom project request (${requestId || ''}) saved in my account\nName: ${name}\nProject Type: ${projectType}\nBudget: ${effectiveBudgetEstimate}${
          isFixedScopeUnder4k ? '\nScope: Fixed MVP scope under 4,000 EGP' : ''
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
        transition={{duration: 0.16}}
        onClick={(e) => {
          if (e.target === e.currentTarget) onClose();
        }}
        className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/82 p-3 sm:p-6 backdrop-blur-sm"
        role="dialog"
        aria-modal="true"
        aria-labelledby="custom-project-modal-title"
      >
        <motion.div
          initial={{opacity: 0, scale: 0.96, y: 14}}
          animate={{opacity: 1, scale: 1, y: 0}}
          exit={{opacity: 0, scale: 0.96, y: 10}}
          transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
          className="flex max-h-[92svh] w-full max-w-xl flex-col overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/75"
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
                  {lang === 'ar' ? 'طلب موقع أو سيستم مخصص' : 'Request a Custom Project'}
                </h2>
                <p className="text-xs text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'طلبك يتحفظ في حسابك على الموقع حتى نوافق عليه — بعدها يظهرلك زر الدفع فوراً'
                    : 'Saved in your account until approved — then payment unlocks automatically'}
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
                    ? 'تم إرسال طلبك وحفظه في حسابك!'
                    : 'Request Saved to Your Account!'}
                </h3>
                <p className="text-sm leading-relaxed text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'طلبك محفوظ الآن في صفحة «حسابي وطلباتي» وهو قيد المراجعة. أول ما نراجع التفاصيل ونوافق عليه هيظهرلك زر «التوجه للدفع الآن» تلقائياً داخل طلبك.'
                    : 'Your request is safely saved in your Client Portal under review. As soon as we approve it, the "Proceed to Payment" button will appear directly on your order.'}
                </p>

                {isFixedScopeUnder4k && (
                  <div className="mx-auto inline-flex items-center gap-2 rounded-xl border border-amber-500/40 bg-amber-500/12 px-3.5 py-2 text-xs font-semibold text-amber-200">
                    <Lock className="h-3.5 w-3.5 shrink-0" />
                    <span>
                      {lang === 'ar'
                        ? 'نطاق مخصص ثابت (أقل من 4,000 ج — لا يزيد ولا يقل)'
                        : 'Fixed MVP scope (under 4,000 EGP)'}
                    </span>
                  </div>
                )}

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
                  <Link
                    to="/portal"
                    onClick={onClose}
                    className="inline-flex h-12 items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-bold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/30 transition-opacity hover:opacity-92"
                  >
                    <Clock className="h-4.5 w-4.5 shrink-0" aria-hidden="true" />
                    <span>
                      {lang === 'ar'
                        ? 'متابعة حالة طلبي في حسابي'
                        : 'Track My Request in Portal'}
                    </span>
                  </Link>

                  <a
                    href={waUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-[#052E16] transition-colors hover:bg-[#1DA851] hover:text-white"
                  >
                    <WhatsAppIcon className="h-4.5 w-4.5" />
                    <span>
                      {lang === 'ar'
                        ? 'تسريع المراجعة عبر واتساب'
                        : 'Follow Up on WhatsApp'}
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
                {!user && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#22D3EE]/35 bg-[#0D1A32] px-3.5 py-2.5 text-xs text-[#E0F7FF]">
                    <span>
                      {lang === 'ar'
                        ? 'سجّل الدخول بجوجل لحفظ طلبك ومتابعة الموافقة والدفع تلقائياً.'
                        : 'Sign in with Google to save your request and unlock payment once approved.'}
                    </span>
                    <button
                      type="button"
                      onClick={() =>
                        openAuthModal(
                          lang === 'ar'
                            ? 'سجّل الدخول بحساب جوجل لحفظ طلبك على الموقع.'
                            : 'Sign in with Google to save your request.',
                        )
                      }
                      className="inline-flex h-8 shrink-0 items-center gap-1.5 rounded-lg bg-[#22D3EE] px-3 text-[11px] font-bold text-[#06121C] cursor-pointer"
                    >
                      <LogIn className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'تسجيل بجوجل' : 'Google Sign In'}</span>
                    </button>
                  </div>
                )}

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

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    {lang === 'ar' ? 'نوع الموقع أو السيستم *' : 'Project / System Type *'}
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

                {/* Budget Tier Selector */}
                <div className="space-y-2.5">
                  <label className="flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]">
                    <Wallet className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                    <span>
                      {lang === 'ar' ? 'ميزانيتك المتاحة *' : 'Your Available Budget *'}
                    </span>
                  </label>

                  <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">
                    {BUDGET_TIERS.map((tier) => {
                      const active = budgetTier === tier.key;
                      const isUnder = tier.key === 'under_4k';
                      return (
                        <button
                          key={tier.key}
                          type="button"
                          onClick={() => {
                            setBudgetTier(tier.key);
                            setError(null);
                          }}
                          className={`rounded-xl border px-3 py-2.5 text-start transition-all cursor-pointer ${
                            active
                              ? isUnder
                                ? 'border-amber-400/80 bg-amber-500/15 text-amber-100 shadow-sm shadow-amber-500/15'
                                : 'border-[#22D3EE]/80 bg-[#1B2547] text-[#F1F5F9] shadow-sm shadow-[#22D3EE]/15'
                              : isUnder
                                ? 'border-amber-500/25 bg-[#0B1020] text-[#E2E8F0] hover:border-amber-400/60'
                                : 'border-[#6366F1]/22 bg-[#0B1020] text-[#CBD5E1] hover:border-[#6366F1]/55'
                          }`}
                        >
                          <div className="text-xs font-bold tabular-nums">
                            {tier.label[lang]}
                          </div>
                          <div
                            className={`mt-0.5 text-[10px] ${
                              active && isUnder ? 'text-amber-300' : 'text-[#94A3B8]'
                            }`}
                          >
                            {tier.hint[lang]}
                          </div>
                        </button>
                      );
                    })}
                  </div>

                  {(budgetTier === 'custom' || budgetTier === 'under_4k') && (
                    <div>
                      <label className="mb-1 block text-[11px] text-[#94A3B8]">
                        {budgetTier === 'under_4k'
                          ? lang === 'ar'
                            ? 'حدد المبلغ بالظبط بالجنيه المصري (اختياري — أقل من 4,000 ج)'
                            : 'Exact amount in EGP (optional — under 4,000 EGP)'
                          : lang === 'ar'
                            ? 'اكتب المبلغ المتاح بالجنيه المصري *'
                            : 'Enter your exact budget in EGP *'}
                      </label>
                      <input
                        type="number"
                        inputMode="numeric"
                        min={500}
                        max={budgetTier === 'under_4k' ? 3999 : 500000}
                        value={exactBudgetInput}
                        onChange={(e) => {
                          setExactBudgetInput(e.target.value);
                          setError(null);
                        }}
                        placeholder={
                          budgetTier === 'under_4k'
                            ? lang === 'ar'
                              ? 'مثال: 3000'
                              : 'e.g. 3000'
                            : lang === 'ar'
                              ? 'مثال: 6500'
                              : 'e.g. 6500'
                        }
                        className={`${fieldClass} tabular-nums`}
                      />
                    </div>
                  )}

                  {/* Dynamic Scope Card for EVERY budget tier */}
                  {(() => {
                    const toneStyles =
                      activeScope.tone === 'amber'
                        ? {
                            card: 'border-amber-500/45 bg-amber-950/20',
                            iconBox: 'border-amber-500/40 bg-amber-500/15 text-amber-300',
                            title: 'text-amber-200',
                            subtitle: 'text-amber-100/85',
                            badge: 'border-amber-500/40 bg-amber-500/15 text-amber-200',
                          }
                        : activeScope.tone === 'cyan'
                          ? {
                              card: 'border-[#22D3EE]/35 bg-[#0D1A32]',
                              iconBox: 'border-[#22D3EE]/35 bg-[#22D3EE]/12 text-[#22D3EE]',
                              title: 'text-[#E0F7FF]',
                              subtitle: 'text-[#CBD5E1]',
                              badge: 'border-[#22D3EE]/35 bg-[#22D3EE]/12 text-[#22D3EE]',
                            }
                          : activeScope.tone === 'indigo'
                            ? {
                                card: 'border-[#6366F1]/40 bg-[#12183A]',
                                iconBox: 'border-[#6366F1]/40 bg-[#6366F1]/15 text-[#A5B4FC]',
                                title: 'text-[#E0E7FF]',
                                subtitle: 'text-[#CBD5E1]',
                                badge: 'border-[#6366F1]/40 bg-[#6366F1]/15 text-[#C7D2FE]',
                              }
                            : activeScope.tone === 'emerald'
                              ? {
                                  card: 'border-emerald-500/35 bg-emerald-950/15',
                                  iconBox: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-300',
                                  title: 'text-emerald-200',
                                  subtitle: 'text-emerald-100/85',
                                  badge: 'border-emerald-500/35 bg-emerald-500/15 text-emerald-200',
                                }
                              : {
                                  card: 'border-[#6366F1]/25 bg-[#0B1020]/90',
                                  iconBox: 'border-[#6366F1]/30 bg-[#1B2547] text-[#CBD5E1]',
                                  title: 'text-[#F1F5F9]',
                                  subtitle: 'text-[#94A3B8]',
                                  badge: 'border-[#6366F1]/30 bg-[#1B2547] text-[#CBD5E1]',
                                };

                    const ScopeIcon = activeScope.lockedFixedScope ? Lock : Info;

                    return (
                      <div className={`space-y-3 rounded-2xl border p-4 ${toneStyles.card}`}>
                        <div className="flex items-start gap-2.5">
                          <div
                            className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border ${toneStyles.iconBox}`}
                          >
                            <ScopeIcon className="h-4 w-4" aria-hidden="true" />
                          </div>
                          <div className="min-w-0 flex-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h4 className={`text-xs font-bold sm:text-sm ${toneStyles.title}`}>
                                {activeScope.title[lang]}
                              </h4>
                              <span
                                className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${toneStyles.badge}`}
                              >
                                <Clock className="h-2.5 w-2.5 shrink-0" />
                                <span>{activeScope.delivery[lang]}</span>
                              </span>
                            </div>
                            <p className={`mt-1 text-[11px] leading-relaxed ${toneStyles.subtitle}`}>
                              {activeScope.subtitle[lang]}
                            </p>
                          </div>
                        </div>

                        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                          <div className="rounded-xl border border-emerald-500/25 bg-[#0B1020]/70 p-3">
                            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-emerald-300">
                              <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                              <span>{activeScope.includedTitle[lang]}</span>
                            </p>
                            <ul className="space-y-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                              {activeScope.included[lang].map((line, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-emerald-400" />
                                  <span>{line}</span>
                                </li>
                              ))}
                            </ul>
                          </div>

                          <div className="rounded-xl border border-rose-500/25 bg-[#0B1020]/70 p-3">
                            <p className="mb-1.5 flex items-center gap-1.5 text-[11px] font-bold text-rose-300">
                              <Ban className="h-3.5 w-3.5 shrink-0" />
                              <span>{activeScope.excludedTitle[lang]}</span>
                            </p>
                            <ul className="space-y-1 text-[11px] leading-relaxed text-[#CBD5E1]">
                              {activeScope.excluded[lang].map((line, i) => (
                                <li key={i} className="flex items-start gap-1.5">
                                  <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-rose-400" />
                                  <span>{line}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        </div>

                        {activeScope.lockedFixedScope && activeScope.consentLabel && (
                          <label className="flex items-start gap-2.5 rounded-xl border border-amber-500/30 bg-[#0B1020]/80 p-3 text-[11px] leading-relaxed text-amber-100 cursor-pointer">
                            <input
                              type="checkbox"
                              checked={fixedScopeAgreed}
                              onChange={(e) => {
                                setFixedScopeAgreed(e.target.checked);
                                setError(null);
                              }}
                              className="mt-0.5 h-4 w-4 shrink-0 accent-amber-400"
                            />
                            <span>{activeScope.consentLabel[lang]}</span>
                          </label>
                        )}
                      </div>
                    );
                  })()}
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
                    {lang === 'ar' ? 'تفاصيل المشروع أو السيستم وفكرتك *' : 'Project / System Details *'}
                  </label>
                  <textarea
                    rows={3}
                    required
                    maxLength={1350}
                    value={details}
                    onChange={(e) => setDetails(e.target.value)}
                    placeholder={
                      isFixedScopeUnder4k
                        ? lang === 'ar'
                          ? 'مثال: صفحة واحدة لعرض خدماتي مع نموذج حجز بسيط وزر واتساب...'
                          : 'e.g. One landing page showcasing my service with a simple form & WhatsApp button...'
                        : lang === 'ar'
                          ? 'مثال: أريد سيستم عيادة لحجز المرضى والروشتات، أو سيستم إدارة طلاب ومصروفات، أو موقع متجر إلكتروني...'
                          : 'e.g. Clinic booking & patient records system, student management platform, or custom website...'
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

                <div className="space-y-2 pt-1">
                  {user ? (
                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-bold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/30 transition-opacity hover:opacity-92 disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="h-4.5 w-4.5 animate-spin" />
                      ) : (
                        <Send className="h-4.5 w-4.5" aria-hidden="true" />
                      )}
                      <span>
                        {lang === 'ar'
                          ? 'إرسال الطلب وحفظه للمراجعة'
                          : 'Submit & Save Request for Review'}
                      </span>
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() =>
                        openAuthModal(
                          lang === 'ar'
                            ? 'يجب تسجيل الدخول بحساب جوجل أولاً لإرسال طلبك وحفظه في حسابك.'
                            : 'You must sign in with Google first to submit and save your request.',
                        )
                      }
                      className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-bold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/30 transition-opacity hover:opacity-92 cursor-pointer"
                    >
                      <LogIn className="h-4.5 w-4.5" aria-hidden="true" />
                      <span>
                        {lang === 'ar'
                          ? 'سجّل الدخول بحساب جوجل أولاً لإرسال الطلب'
                          : 'Sign In with Google First to Submit'}
                      </span>
                    </button>
                  )}
                  <p className="text-center text-[11px] text-[#94A3B8]">
                    {lang === 'ar'
                      ? 'مش هتدفع أي حاجة دلوقتي — طلبك هيتحفظ في حسابك وأول ما نوافق عليه هيظهرلك زر الدفع فوراً'
                      : 'No payment now — your request is saved in your account until approved for payment'}
                  </p>
                </div>
              </form>
            )}
          </div>
        </motion.div>
      </motion.div>
    </AnimatePresence>
  );
};
