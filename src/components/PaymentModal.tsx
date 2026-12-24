import React, {useEffect, useMemo, useRef, useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Lock,
  Smartphone,
  Tag,
  Trash2,
  Upload,
  Wallet,
  X,
} from 'lucide-react';
import type {PackageItem} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {
  submitPaymentRequest,
  type PaymentMethod,
} from '../lib/paymentService';
import {
  incrementPromoCodeUse,
  validatePromoCode,
  type PromoCodeDoc,
} from '../lib/promoCodesService';
import {
  getSavedReferralCode,
  recordReferralForOrder,
} from '../lib/referralsService';
import {compressReceiptScreenshot} from '../lib/receiptCompression';
import {
  applyPercentDiscount,
  computeDiscountPercent,
  formatPackagePrice,
} from '../lib/priceFormatter';
import {
  PAYMENT_PLANS,
  computePaymentPlanSummary,
  type PaymentPlanKey,
} from '../lib/budgetConfig';
import {WhatsAppIcon} from './SocialIcons';

interface PaymentModalProps {
  pkg: PackageItem;
  onClose: () => void;
  onSubmitted?: (requestId: string) => void;
  initialClientName?: string;
  initialClientPhone?: string;
  initialNotes?: string;
  fixedScopeUnder4k?: boolean;
}

const METHOD_LABELS: Record<PaymentMethod, {ar: string; en: string}> = {
  vodafone_cash: {ar: 'فودافون كاش', en: 'Vodafone Cash'},
  etisalat_cash: {ar: 'اتصالات كاش', en: 'Etisalat Cash'},
  instapay: {ar: 'إنستاباي', en: 'InstaPay'},
};

export const PaymentModal: React.FC<PaymentModalProps> = ({
  pkg,
  onClose,
  onSubmitted,
  initialClientName,
  initialClientPhone,
  initialNotes,
  fixedScopeUnder4k = false,
}) => {
  const {lang} = useLanguage();
  const {paymentSettings, buildDynamicWhatsAppUrl} = useSiteData();
  const {user, openAuthModal} = useClientAuth();

  const availableMethods = useMemo<PaymentMethod[]>(() => {
    const list: PaymentMethod[] = [];
    if (paymentSettings.vodafoneEnabled) list.push('vodafone_cash');
    if (paymentSettings.etisalatEnabled) list.push('etisalat_cash');
    if (paymentSettings.instapayEnabled) list.push('instapay');
    return list;
  }, [paymentSettings]);

  const [selectedMethod, setSelectedMethod] = useState<PaymentMethod>(
    availableMethods[0] || 'vodafone_cash',
  );
  const [copiedField, setCopiedField] = useState<string | null>(null);

  // Live sync: if the currently selected payment method is disabled from Admin, switch automatically
  useEffect(() => {
    if (availableMethods.length > 0 && !availableMethods.includes(selectedMethod)) {
      setSelectedMethod(availableMethods[0]);
      setError(null);
    }
  }, [availableMethods, selectedMethod]);

  // Form fields
  const [clientName, setClientName] = useState(initialClientName || user?.displayName || '');
  const [clientPhone, setClientPhone] = useState(initialClientPhone || '');
  const [senderOrRef, setSenderOrRef] = useState('');
  const [notes, setNotes] = useState(initialNotes || '');
  const [receiptDataUrl, setReceiptDataUrl] = useState('');
  const [receiptSizeLabel, setReceiptSizeLabel] = useState('');
  const [receiptBusy, setReceiptBusy] = useState(false);
  const [receiptError, setReceiptError] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedRef, setSubmittedRef] = useState<{
    id: string;
    method: PaymentMethod;
    senderOrRef: string;
    clientName: string;
    clientPhone: string;
  } | null>(null);

  // Promo code state
  const [promoInput, setPromoInput] = useState('');
  const [promoBusy, setPromoBusy] = useState(false);
  const [promoError, setPromoError] = useState<string | null>(null);
  const [appliedPromo, setAppliedPromo] = useState<PromoCodeDoc | null>(null);
  const [selectedPlan, setSelectedPlan] = useState<PaymentPlanKey>('full');
  const [referralCodeInput, setReferralCodeInput] = useState(() => getSavedReferralCode());

  const availablePlans = useMemo(
    () => (fixedScopeUnder4k ? PAYMENT_PLANS.filter((p) => p.key !== 'monthly') : PAYMENT_PLANS),
    [fixedScopeUnder4k],
  );

  useEffect(() => {
    if (fixedScopeUnder4k && selectedPlan === 'monthly') {
      setSelectedPlan('full');
    }
  }, [fixedScopeUnder4k, selectedPlan]);

  const originalPrice = pkg.showPrice ? formatPackagePrice(pkg.price, lang) : '';
  const discountedPrice =
    pkg.showPrice && pkg.discountEnabled ? formatPackagePrice(pkg.discountPrice, lang) : '';
  const hasDiscount = Boolean(pkg.discountEnabled && discountedPrice && originalPrice);
  const discountPct = hasDiscount
    ? computeDiscountPercent(originalPrice, discountedPrice)
    : null;
  const baseDisplayAmount = hasDiscount ? discountedPrice : originalPrice || discountedPrice;
  const promoDiscountedAmount =
    appliedPromo && baseDisplayAmount
      ? formatPackagePrice(
          applyPercentDiscount(
            {ar: baseDisplayAmount, en: baseDisplayAmount},
            appliedPromo.discountPercent,
          ),
          lang,
        )
      : '';
  const displayAmount = promoDiscountedAmount || baseDisplayAmount;
  const planSummary = useMemo(
    () => computePaymentPlanSummary(displayAmount, selectedPlan, lang),
    [displayAmount, selectedPlan, lang],
  );
  const activePlanObj =
    PAYMENT_PLANS.find((p) => p.key === selectedPlan) || PAYMENT_PLANS[0];
  const submittedAmountString = (
    planSummary.dueNow
      ? selectedPlan === 'full'
        ? planSummary.dueNow
        : `${planSummary.dueNow} (${activePlanObj.shortLabel[lang]})`
      : displayAmount
        ? `${displayAmount} (${activePlanObj.shortLabel[lang]})`
        : activePlanObj.shortLabel[lang]
  ).slice(0, 80);

  const handleApplyPromo = async () => {
    setPromoError(null);
    if (!promoInput.trim()) return;
    setPromoBusy(true);
    try {
      const result = await validatePromoCode(promoInput);
      if (!result.valid || !result.promo) {
        setAppliedPromo(null);
        if (result.reason === 'expired') {
          setPromoError(lang === 'ar' ? 'انتهت صلاحية هذا الكود.' : 'This promo code has expired.');
        } else if (result.reason === 'limit_reached') {
          setPromoError(
            lang === 'ar'
              ? 'تم استنفاد عدد مرات استخدام هذا الكود.'
              : 'This promo code has reached its usage limit.',
          );
        } else if (result.reason === 'inactive') {
          setPromoError(lang === 'ar' ? 'هذا الكود غير مفعّل حالياً.' : 'This code is currently inactive.');
        } else {
          setPromoError(lang === 'ar' ? 'كود الخصم غير صحيح.' : 'Invalid promo code.');
        }
        return;
      }
      setAppliedPromo(result.promo);
      setPromoInput(result.promo.code);
    } catch {
      setPromoError(
        lang === 'ar' ? 'تعذر التحقق من الكود الآن.' : 'Could not verify code right now.',
      );
    } finally {
      setPromoBusy(false);
    }
  };

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedField(key);
      window.setTimeout(() => setCopiedField(null), 2000);
    } catch {
      // Clipboard API fallback ignored silently
    }
  };

  const handleReceiptFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;

    setReceiptError(null);
    setError(null);
    setReceiptBusy(true);
    try {
      const compressed = await compressReceiptScreenshot(file);
      setReceiptDataUrl(compressed.dataUrl);
      const kb = Math.max(1, Math.round(compressed.sizeBytes / 1024));
      setReceiptSizeLabel(`${kb} KB`);
    } catch (err) {
      const code = err instanceof Error ? err.message : '';
      if (code === 'INVALID_IMAGE_TYPE') {
        setReceiptError(
          lang === 'ar'
            ? 'يرجى اختيار ملف صورة صحيح (JPG / PNG / WebP).'
            : 'Please select a valid image file (JPG / PNG / WebP).',
        );
      } else if (code === 'IMAGE_TOO_LARGE') {
        setReceiptError(
          lang === 'ar'
            ? 'حجم الصورة كبير جداً. الحد الأقصى 15 ميجابايت.'
            : 'Image file is too large. Maximum allowed size is 15 MB.',
        );
      } else if (code === 'COMPRESSION_TOO_LARGE') {
        setReceiptError(
          lang === 'ar'
            ? 'تعذر ضغط الصورة بما يكفي. جرّب لقطة شاشة أوضح وأصغر حجماً.'
            : 'Could not compress the image enough. Please upload a smaller screenshot.',
        );
      } else {
        setReceiptError(
          lang === 'ar'
            ? 'تعذر قراءة الصورة. جرّب صورة أخرى.'
            : 'Could not read the image file. Please try another screenshot.',
        );
      }
    } finally {
      setReceiptBusy(false);
    }
  };

  const handleRemoveReceipt = () => {
    setReceiptDataUrl('');
    setReceiptSizeLabel('');
    setReceiptError(null);
    if (fileInputRef.current) {
      fileInputRef.current.value = '';
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (availableMethods.length === 0 || !availableMethods.includes(selectedMethod)) {
      setError(
        lang === 'ar'
          ? 'طريقة الدفع المختارة لم تعد مفعّلة حالياً. يرجى اختيار طريقة أخرى أو التواصل عبر واتساب.'
          : 'The selected payment method is no longer active. Please pick another method or contact us on WhatsApp.',
      );
      return;
    }

    if (!clientName.trim()) {
      setError(lang === 'ar' ? 'يرجى إدخال اسمك الكامل.' : 'Please enter your name.');
      return;
    }
    if (clientPhone.trim().length < 6) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال رقم هاتف أو واتساب صحيح.'
          : 'Please enter a valid phone or WhatsApp number.',
      );
      return;
    }
    if (!senderOrRef.trim()) {
      setError(
        lang === 'ar'
          ? 'يرجى إدخال رقم التحويل أو المرجع أو عنوان InstaPay.'
          : 'Please enter your sender number, transaction reference, or InstaPay handle.',
      );
      return;
    }
    if (!receiptDataUrl) {
      const msg =
        lang === 'ar'
          ? 'يرجى إرفاق صورة (اسكرين شوت) إثبات التحويل أولاً.'
          : 'Please attach a screenshot of your transfer receipt first.';
      setReceiptError(msg);
      setError(msg);
      return;
    }

    if (!user) {
      openAuthModal(
        lang === 'ar'
          ? 'يرجى تسجيل الدخول بحساب Gmail أولاً لإتمام حجز الباقة.'
          : 'Please sign in with Gmail first to complete your booking.',
      );
      return;
    }

    setSubmitting(true);
    try {
      const planNoteHeader = `[خطة الدفع: ${activePlanObj.label[lang]}${
        planSummary.dueNow ? ` — المطلوب الآن: ${planSummary.dueNow}` : ''
      }${planSummary.remaining ? ` — المتبقي: ${planSummary.remaining}` : ''}${
        fixedScopeUnder4k ? ' — نطاق مخصص ثابت < 4,000 ج' : ''
      }]`;
      const combinedNotes = [planNoteHeader, notes.trim()]
        .filter(Boolean)
        .join('\n')
        .slice(0, 600);

      const id = await submitPaymentRequest({
        packageId: pkg.id,
        packageName: pkg.name,
        amount: submittedAmountString,
        method: selectedMethod,
        clientName,
        clientPhone,
        senderOrRef,
        notes: combinedNotes,
        receiptImage: receiptDataUrl,
        clientUid: user.uid,
        clientEmail: user.email || undefined,
        promoCode: appliedPromo?.code,
        discountAmount: appliedPromo ? `-${appliedPromo.discountPercent}% (${displayAmount})` : undefined,
      });
      if (appliedPromo) {
        void incrementPromoCodeUse(appliedPromo.code);
      }
      if (referralCodeInput.trim()) {
        void recordReferralForOrder({
          referralCode: referralCodeInput,
          referredUid: user.uid,
          referredName: clientName,
          referredEmail: user.email || '',
          orderId: id,
        });
      }
      setSubmittedRef({
        id,
        method: selectedMethod,
        senderOrRef: senderOrRef.trim(),
        clientName: clientName.trim(),
        clientPhone: clientPhone.trim(),
      });
      onSubmitted?.(id);
    } catch {
      setError(
        lang === 'ar'
          ? 'تعذر إرسال طلب التأكيد حالياً. حاول مرة أخرى أو أرسل البيانات عبر واتساب.'
          : 'Could not submit your confirmation right now. Please try again or confirm via WhatsApp.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const requestDetailsWhatsappUrl = buildDynamicWhatsAppUrl(
    lang === 'ar'
      ? `السلام عليكم، أرغب في حجز "${pkg.name.ar}" (${activePlanObj.shortLabel.ar}) عبر ${METHOD_LABELS[selectedMethod].ar}. من فضلك أرسل لي بيانات الدفع.`
      : `Hello, I would like to pay for "${pkg.name.en}" (${activePlanObj.shortLabel.en}) via ${METHOD_LABELS[selectedMethod].en}. Please share the payment details.`,
  );

  const confirmationWhatsappUrl = submittedRef
    ? buildDynamicWhatsAppUrl(
        lang === 'ar'
          ? `السلام عليكم، قمت بإرسال طلب دفع لـ "${pkg.name.ar}" (${submittedAmountString}).\nخطة الدفع: ${activePlanObj.label.ar}${
              planSummary.remaining ? `\nالمتبقي عند التسليم: ${planSummary.remaining}` : ''
            }\nالطريقة: ${METHOD_LABELS[submittedRef.method].ar}\nالاسم: ${submittedRef.clientName}\nالهاتف: ${submittedRef.clientPhone}\nالمرجع / المحول منه: ${submittedRef.senderOrRef}\nرقم الطلب: ${submittedRef.id}`
          : `Hello, I submitted a payment confirmation for "${pkg.name.en}" (${submittedAmountString}).\nPlan: ${activePlanObj.label.en}${
              planSummary.remaining ? `\nRemaining: ${planSummary.remaining}` : ''
            }\nMethod: ${METHOD_LABELS[submittedRef.method].en}\nName: ${submittedRef.clientName}\nPhone: ${submittedRef.clientPhone}\nSender / Ref: ${submittedRef.senderOrRef}\nRequest ID: ${submittedRef.id}`,
      )
    : '';

  const fieldClass =
    'w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none';

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
      className="fixed inset-0 z-50 flex items-end justify-center bg-[#050814]/85 p-0 sm:items-center sm:p-6 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/60 sm:rounded-2xl">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#6366F1]/18 px-5 py-4 sm:px-6">
          <div>
            <h2
              id="payment-modal-title"
              className="font-display text-xl font-bold text-[#F1F5F9]"
            >
              {lang === 'ar'
                ? `حجز ودفع باقة "${pkg.name.ar}"`
                : `Pay & Book "${pkg.name.en}"`}
            </h2>
            {displayAmount && (
              <div className="mt-1 flex flex-wrap items-center gap-2">
                {hasDiscount && (
                  <>
                    <span className="text-xs text-[#94A3B8] line-through decoration-rose-400/80 tabular-nums">
                      {originalPrice}
                    </span>
                    <span className="rounded-md border border-rose-500/35 bg-rose-500/15 px-1.5 py-0.5 text-[10px] font-bold text-rose-300">
                      {pkg.discountLabel?.[lang]?.trim() ||
                        (discountPct
                          ? lang === 'ar'
                            ? `خصم ${discountPct}%`
                            : `${discountPct}% OFF`
                          : lang === 'ar'
                            ? 'خصم'
                            : 'OFF')}
                    </span>
                  </>
                )}
                <p className="text-sm font-bold brand-gradient-text tabular-nums">
                  {displayAmount}
                </p>
              </div>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="flex-1 overflow-y-auto px-4 py-4 pb-[max(1.25rem,env(safe-area-inset-bottom))] sm:px-6 sm:py-5 space-y-5">
          {submittedRef ? (
            <div className="py-4 text-center space-y-4">
              <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                <CheckCircle2 className="h-7 w-7" />
              </div>
              <h3 className="font-display text-xl font-bold text-[#F1F5F9]">
                {lang === 'ar'
                  ? 'تم استلام طلب تأكيد الدفع'
                  : 'Payment Confirmation Received'}
              </h3>
              <p className="mx-auto max-w-md text-sm leading-relaxed text-[#94A3B8]">
                {lang === 'ar'
                  ? 'تم تسجيل طلبك بنجاح وسيتم مراجعة التحويل والتواصل معك في أقرب وقت. يمكنك أيضاً إرسال تفاصيل الطلب على واتساب لتسريع التأكيد.'
                  : 'Your payment request has been recorded for review. You can also send the confirmation summary on WhatsApp for faster approval.'}
              </p>
              <div className="mx-auto inline-flex items-center gap-2 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-4 py-2 text-xs text-[#E2E8F0]">
                <span className="text-[#94A3B8]">
                  {lang === 'ar' ? 'رقم الطلب:' : 'Request ID:'}
                </span>
                <span dir="ltr" className="font-mono font-semibold text-[#22D3EE]">
                  {submittedRef.id}
                </span>
              </div>
              <div className="flex flex-col gap-3 pt-2 sm:flex-row sm:justify-center">
                <a
                  href={confirmationWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-6 text-sm font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  <span>
                    {lang === 'ar' ? 'إرسال التأكيد عبر واتساب' : 'Send Confirmation on WhatsApp'}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={onClose}
                  className="inline-flex h-11 items-center justify-center rounded-lg border border-[#6366F1]/35 bg-[#1B2547] px-6 text-sm font-medium text-[#F1F5F9] hover:border-[#6366F1] cursor-pointer"
                >
                  {lang === 'ar' ? 'إغلاق' : 'Close'}
                </button>
              </div>
            </div>
          ) : availableMethods.length === 0 ? (
            <div className="py-6 text-center space-y-4">
              <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/40 bg-amber-500/12 text-amber-300">
                <AlertCircle className="h-6 w-6" aria-hidden="true" />
              </div>
              <p className="mx-auto max-w-md text-sm font-medium leading-relaxed text-[#E2E8F0]">
                {lang === 'ar'
                  ? 'طرق الدفع غير مفعّلة حالياً — تواصل معنا عبر واتساب لإتمام الحجز.'
                  : 'Payment methods are currently unavailable — contact us on WhatsApp to complete your booking.'}
              </p>
              <a
                href={buildDynamicWhatsAppUrl(
                  lang === 'ar'
                    ? `السلام عليكم، أرغب في حجز باقة "${pkg.name.ar}". من فضلك أرسل لي تفاصيل الدفع.`
                    : `Hello, I would like to book the "${pkg.name.en}" package. Please share payment details.`,
                )}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-6 text-sm font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
              >
                <WhatsAppIcon className="h-4 w-4" />
                <span>{lang === 'ar' ? 'اطلب بيانات الدفع واتساب' : 'Request via WhatsApp'}</span>
              </a>
            </div>
          ) : (
            <>
              {/* Fixed scope banner when budget < 4,000 EGP */}
              {fixedScopeUnder4k && (
                <div className="flex items-start gap-2.5 rounded-xl border border-amber-500/40 bg-amber-950/20 px-4 py-3 text-xs text-amber-100">
                  <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-300" aria-hidden="true" />
                  <span>
                    {lang === 'ar'
                      ? 'طلبك ضمن نطاق مخصص ثابت لميزانية أقل من 4,000 ج (لا يزيد ولا يقل) — يمكنك الدفع كامل أو مقدم 50% أو 30% للبدء.'
                      : 'Your request follows the fixed MVP scope under 4,000 EGP — choose full payment or a 50% / 30% deposit to start.'}
                  </span>
                </div>
              )}

              {/* Flexible Payment Plan selector */}
              <div className="space-y-2.5">
                <p className="text-xs font-medium text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'اختر خطة الدفع المناسبة لميزانيتك:'
                    : 'Choose a payment plan:'}
                </p>
                <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                  {availablePlans.map((plan) => {
                    const active = selectedPlan === plan.key;
                    return (
                      <button
                        key={plan.key}
                        type="button"
                        onClick={() => setSelectedPlan(plan.key)}
                        className={`rounded-xl border px-3 py-2.5 text-start transition-all cursor-pointer ${
                          active
                            ? 'border-[#22D3EE]/80 bg-[#1B2547] text-[#F1F5F9] shadow-sm shadow-[#22D3EE]/15'
                            : 'border-[#6366F1]/22 bg-[#0B1020] text-[#CBD5E1] hover:border-[#6366F1]/55'
                        }`}
                      >
                        <div className="text-xs font-bold">{plan.shortLabel[lang]}</div>
                        <div className="mt-0.5 text-[10px] leading-snug text-[#94A3B8]">
                          {plan.key === 'full'
                            ? lang === 'ar'
                              ? 'أولوية فورية'
                              : 'Immediate start'
                            : plan.key === 'deposit_50'
                              ? lang === 'ar'
                                ? '+ 50% عند التسليم'
                                : '+ 50% on delivery'
                              : plan.key === 'deposit_30'
                                ? lang === 'ar'
                                  ? '+ دفعات مراحل'
                                  : '+ milestones'
                                : lang === 'ar'
                                  ? 'للأنظمة الكبيرة'
                                  : 'For large systems'}
                        </div>
                      </button>
                    );
                  })}
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#22D3EE]/25 bg-[#0B1020]/80 px-3.5 py-2.5 text-xs">
                  <span className="text-[#CBD5E1]">{activePlanObj.desc[lang]}</span>
                  {planSummary.dueNow && (
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="rounded-md bg-[#22D3EE]/15 px-2.5 py-1 font-bold text-[#22D3EE] tabular-nums">
                        {lang === 'ar'
                          ? `المطلوب الآن: ${planSummary.dueNow}`
                          : `Due now: ${planSummary.dueNow}`}
                      </span>
                      {planSummary.remaining && (
                        <span className="text-[11px] text-[#94A3B8] tabular-nums">
                          {lang === 'ar'
                            ? `(المتبقي: ${planSummary.remaining})`
                            : `(Remaining: ${planSummary.remaining})`}
                        </span>
                      )}
                    </div>
                  )}
                </div>
              </div>

              {/* Method selector tabs */}
              <div>
                <p className="mb-2.5 text-xs font-medium text-[#94A3B8]">
                  {lang === 'ar' ? 'اختر طريقة الدفع المناسبة:' : 'Select a payment method:'}
                </p>
                <div
                  className={`grid grid-cols-1 gap-2.5 ${
                    availableMethods.length >= 3 ? 'sm:grid-cols-3' : 'sm:grid-cols-2'
                  }`}
                >
                  {availableMethods.map((method) => {
                    const active = selectedMethod === method;
                    const Icon = method === 'instapay' ? Wallet : Smartphone;
                    const iconColor =
                      method === 'vodafone_cash'
                        ? 'text-red-400'
                        : method === 'etisalat_cash'
                          ? 'text-emerald-400'
                          : 'text-[#A78BFA]';
                    return (
                      <button
                        key={method}
                        type="button"
                        onClick={() => {
                          setSelectedMethod(method);
                          setError(null);
                        }}
                        className={`flex items-center justify-center gap-2 rounded-xl border px-3 py-3 text-sm font-semibold transition-all cursor-pointer ${
                          active
                            ? 'border-[#22D3EE]/70 bg-[#1B2547] text-[#F1F5F9] shadow-md shadow-[#6366F1]/20'
                            : 'border-[#6366F1]/20 bg-[#0B1020] text-[#94A3B8] hover:border-[#6366F1]/50 hover:text-[#E2E8F0]'
                        }`}
                      >
                        <Icon
                          className={`h-4 w-4 shrink-0 ${iconColor}`}
                          aria-hidden="true"
                        />
                        <span className="truncate">{METHOD_LABELS[method][lang]}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Method Instructions Panel */}
              <div className="rounded-xl border border-[#6366F1]/25 bg-[#0B1020] p-4 sm:p-5 space-y-3">
                {selectedMethod === 'vodafone_cash' && (
                  <>
                    <p className="text-sm font-semibold text-[#F1F5F9]">
                      {lang === 'ar'
                        ? 'التحويل عبر محفظة فودافون كاش'
                        : 'Transfer via Vodafone Cash'}
                    </p>
                    {paymentSettings.vodafoneNumber ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#6366F1]/20 bg-[#121A33] px-4 py-3">
                          <div>
                            <p className="text-xs text-[#94A3B8]">
                              {lang === 'ar' ? 'رقم المحفظة' : 'Wallet Number'}
                            </p>
                            <p
                              dir="ltr"
                              className="mt-0.5 text-lg font-bold tracking-wider text-[#F1F5F9] tabular-nums"
                            >
                              {paymentSettings.vodafoneNumber}
                            </p>
                            {paymentSettings.vodafoneHolder && (
                              <p className="mt-0.5 text-xs text-[#94A3B8]">
                                {paymentSettings.vodafoneHolder}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(paymentSettings.vodafoneNumber, 'vf')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/35 bg-[#1B2547] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer"
                          >
                            {copiedField === 'vf' ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                                <span>{lang === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>{lang === 'ar' ? 'نسخ الرقم' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-xs leading-relaxed text-[#94A3B8]">
                          {lang === 'ar'
                            ? 'حوّل المبلغ المتفق عليه إلى الرقم أعلاه، ثم أدخل الرقم المحوّل منه أو رقم العملية بالأسفل لتأكيد الحجز.'
                            : 'Transfer the agreed amount to the number above, then enter your sender wallet number or transaction ID below to confirm.'}
                        </p>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <p className="text-xs text-[#94A3B8]">
                          {lang === 'ar'
                            ? 'رقم محفظة فودافون كاش غير مضاف بعد. اطلبه مباشرة عبر واتساب.'
                            : 'Vodafone Cash number is not configured yet. Request it directly via WhatsApp.'}
                        </p>
                        <a
                          href={requestDetailsWhatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16]"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'اطلب الرقم عبر واتساب' : 'Ask on WhatsApp'}</span>
                        </a>
                      </div>
                    )}
                  </>
                )}

                {selectedMethod === 'etisalat_cash' && (
                  <>
                    <p className="text-sm font-semibold text-[#F1F5F9]">
                      {lang === 'ar'
                        ? 'التحويل عبر محفظة اتصالات كاش'
                        : 'Transfer via Etisalat Cash'}
                    </p>
                    {paymentSettings.etisalatNumber ? (
                      <>
                        <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-emerald-500/25 bg-[#121A33] px-4 py-3">
                          <div>
                            <p className="text-xs text-[#94A3B8]">
                              {lang === 'ar' ? 'رقم المحفظة' : 'Wallet Number'}
                            </p>
                            <p
                              dir="ltr"
                              className="mt-0.5 text-lg font-bold tracking-wider text-[#F1F5F9] tabular-nums"
                            >
                              {paymentSettings.etisalatNumber}
                            </p>
                            {paymentSettings.etisalatHolder && (
                              <p className="mt-0.5 text-xs text-[#94A3B8]">
                                {paymentSettings.etisalatHolder}
                              </p>
                            )}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(paymentSettings.etisalatNumber, 'et')}
                            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/35 bg-[#1B2547] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer"
                          >
                            {copiedField === 'et' ? (
                              <>
                                <Check className="h-3.5 w-3.5 text-emerald-400" />
                                <span>{lang === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3.5 w-3.5" />
                                <span>{lang === 'ar' ? 'نسخ الرقم' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                        </div>
                        <p className="text-xs leading-relaxed text-[#94A3B8]">
                          {lang === 'ar'
                            ? 'اطلب *777# أو استخدم تطبيق My e& Egypt لتحويل المبلغ المتفق عليه إلى الرقم أعلاه، ثم أدخل الرقم المحوّل منه أو رقم العملية بالأسفل لتأكيد الحجز.'
                            : 'Dial *777# or use the My e& Egypt app to transfer the agreed amount to the number above, then enter your sender number or transaction ID below to confirm.'}
                        </p>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <p className="text-xs text-[#94A3B8]">
                          {lang === 'ar'
                            ? 'رقم محفظة اتصالات كاش غير مضاف بعد. اطلبه مباشرة عبر واتساب.'
                            : 'Etisalat Cash number is not configured yet. Request it directly via WhatsApp.'}
                        </p>
                        <a
                          href={requestDetailsWhatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16]"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'اطلب الرقم عبر واتساب' : 'Ask on WhatsApp'}</span>
                        </a>
                      </div>
                    )}
                  </>
                )}

                {selectedMethod === 'instapay' && (
                  <>
                    <p className="text-sm font-semibold text-[#F1F5F9]">
                      {lang === 'ar' ? 'التحويل الفوري عبر إنستاباي (InstaPay)' : 'Transfer via InstaPay'}
                    </p>
                    {paymentSettings.instapayHandle || paymentSettings.instapayLink ? (
                      <>
                        {paymentSettings.instapayHandle && (
                          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[#6366F1]/20 bg-[#121A33] px-4 py-3">
                            <div className="min-w-0">
                              <p className="text-xs text-[#94A3B8]">
                                {lang === 'ar' ? 'عنوان الدفع (IPA)' : 'InstaPay Address (IPA)'}
                              </p>
                              <p
                                dir="ltr"
                                className="mt-0.5 truncate text-base font-bold text-[#F1F5F9]"
                              >
                                {paymentSettings.instapayHandle}
                              </p>
                              {paymentSettings.instapayHolder && (
                                <p className="mt-0.5 text-xs text-[#94A3B8]">
                                  {paymentSettings.instapayHolder}
                                </p>
                              )}
                            </div>
                            <button
                              type="button"
                              onClick={() => handleCopy(paymentSettings.instapayHandle, 'ip')}
                              className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/35 bg-[#1B2547] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer"
                            >
                              {copiedField === 'ip' ? (
                                <>
                                  <Check className="h-3.5 w-3.5 text-emerald-400" />
                                  <span>{lang === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                                </>
                              ) : (
                                <>
                                  <Copy className="h-3.5 w-3.5" />
                                  <span>{lang === 'ar' ? 'نسخ العنوان' : 'Copy'}</span>
                                </>
                              )}
                            </button>
                          </div>
                        )}
                        {paymentSettings.instapayLink && (
                          <a
                            href={paymentSettings.instapayLink}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-10 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] hover:opacity-92"
                          >
                            <span>
                              {lang === 'ar' ? 'فتح رابط الدفع عبر InstaPay' : 'Open InstaPay Payment Link'}
                            </span>
                            <ExternalLink className="h-3.5 w-3.5" />
                          </a>
                        )}
                        <p className="text-xs leading-relaxed text-[#94A3B8]">
                          {lang === 'ar'
                            ? 'بعد التحويل من تطبيق InstaPay، أدخل عنوانك أو الرقم المرجعي للعملية بالأسفل لتأكيد الحجز.'
                            : 'After sending via the InstaPay app, enter your sender address or reference number below to confirm.'}
                        </p>
                      </>
                    ) : (
                      <div className="space-y-3">
                        <p className="text-xs text-[#94A3B8]">
                          {lang === 'ar'
                            ? 'عنوان InstaPay غير مضاف بعد. يمكنك طلبه مباشرة عبر واتساب.'
                            : 'InstaPay handle is not configured yet. Request it directly via WhatsApp.'}
                        </p>
                        <a
                          href={requestDetailsWhatsappUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-2 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16]"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'اطلب بيانات InstaPay' : 'Ask on WhatsApp'}</span>
                        </a>
                      </div>
                    )}
                  </>
                )}
              </div>

              {/* Confirmation Form */}
              <form onSubmit={handleSubmit} className="space-y-4">
                <p className="text-sm font-semibold text-[#F1F5F9]">
                  {lang === 'ar'
                    ? 'بيانات تأكيد الدفع:'
                    : 'Payment Confirmation Details:'}
                </p>

                <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                  <div>
                    <label className="mb-1 block text-xs text-[#CBD5E1]">
                      {lang === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
                    </label>
                    <input
                      type="text"
                      required
                      maxLength={120}
                      value={clientName}
                      onChange={(e) => setClientName(e.target.value)}
                      className={fieldClass}
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-xs text-[#CBD5E1]">
                      {lang === 'ar' ? 'رقم الهاتف / واتساب *' : 'Phone / WhatsApp *'}
                    </label>
                    <input
                      type="tel"
                      dir="ltr"
                      required
                      maxLength={30}
                      value={clientPhone}
                      onChange={(e) => setClientPhone(e.target.value)}
                      placeholder="01XXXXXXXXX"
                      className={fieldClass}
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#CBD5E1]">
                    {selectedMethod === 'instapay'
                      ? lang === 'ar'
                        ? 'عنوان InstaPay المحوّل منه أو رقم المرجع *'
                        : 'Sender InstaPay Address or Reference *'
                      : lang === 'ar'
                        ? 'الرقم المحوّل منه أو رقم العملية *'
                        : 'Sender Wallet Number or Transaction Ref *'}
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    required
                    maxLength={160}
                    value={senderOrRef}
                    onChange={(e) => setSenderOrRef(e.target.value)}
                    placeholder={
                      selectedMethod === 'instapay'
                        ? 'name@instapay / REF-...'
                        : selectedMethod === 'etisalat_cash'
                          ? '011XXXXXXXX'
                          : '010XXXXXXXX'
                    }
                    className={fieldClass}
                  />
                </div>

                <div>
                  <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                    {lang === 'ar'
                      ? 'صورة إثبات التحويل (اسكرين شوت) *'
                      : 'Transfer Receipt Screenshot *'}
                  </label>
                  <input
                    ref={fileInputRef}
                    type="file"
                    accept="image/*"
                    onChange={(e) => void handleReceiptFileChange(e)}
                    className="sr-only"
                    aria-label={
                      lang === 'ar'
                        ? 'رفع صورة إثبات التحويل'
                        : 'Upload transfer receipt screenshot'
                    }
                  />

                  {receiptDataUrl ? (
                    <div className="flex flex-wrap items-center gap-3 rounded-xl border border-emerald-500/35 bg-[#0B1020] p-3">
                      <img
                        src={receiptDataUrl}
                        alt={
                          lang === 'ar'
                            ? 'معاينة صورة التحويل'
                            : 'Transfer receipt preview'
                        }
                        className="h-20 w-20 rounded-lg border border-[#6366F1]/25 object-cover bg-[#121A33]"
                      />
                      <div className="min-w-0 flex-1 space-y-1">
                        <div className="flex items-center gap-1.5 text-xs font-semibold text-emerald-400">
                          <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                          <span>
                            {lang === 'ar'
                              ? 'تم إرفاق اسكرين التحويل'
                              : 'Receipt screenshot attached'}
                          </span>
                        </div>
                        {receiptSizeLabel && (
                          <p className="text-[11px] text-[#94A3B8] tabular-nums">
                            {lang === 'ar'
                              ? `الحجم بعد الضغط: ${receiptSizeLabel}`
                              : `Compressed size: ${receiptSizeLabel}`}
                          </p>
                        )}
                        <div className="flex flex-wrap gap-2 pt-1">
                          <button
                            type="button"
                            disabled={receiptBusy || submitting}
                            onClick={() => fileInputRef.current?.click()}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-[#6366F1]/35 bg-[#1B2547] px-2.5 text-[11px] font-medium text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer disabled:opacity-50"
                          >
                            <Upload className="h-3 w-3" />
                            <span>{lang === 'ar' ? 'تغيير الصورة' : 'Change'}</span>
                          </button>
                          <button
                            type="button"
                            disabled={receiptBusy || submitting}
                            onClick={handleRemoveReceipt}
                            className="inline-flex h-7 items-center gap-1 rounded-md border border-red-500/35 bg-red-950/30 px-2.5 text-[11px] font-medium text-red-300 hover:bg-red-950/50 cursor-pointer disabled:opacity-50"
                          >
                            <Trash2 className="h-3 w-3" />
                            <span>{lang === 'ar' ? 'إزالة' : 'Remove'}</span>
                          </button>
                        </div>
                      </div>
                    </div>
                  ) : (
                    <button
                      type="button"
                      disabled={receiptBusy || submitting}
                      onClick={() => fileInputRef.current?.click()}
                      className={`flex w-full flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed px-4 py-5 text-center transition-colors cursor-pointer disabled:opacity-60 ${
                        receiptError
                          ? 'border-red-500/50 bg-red-950/15 hover:border-red-400'
                          : 'border-[#6366F1]/35 bg-[#0B1020] hover:border-[#22D3EE]/70 hover:bg-[#121A33]/70'
                      }`}
                    >
                      {receiptBusy ? (
                        <>
                          <Loader2 className="h-6 w-6 animate-spin text-[#22D3EE]" />
                          <span className="text-xs text-[#CBD5E1]">
                            {lang === 'ar'
                              ? 'جارٍ تجهيز وضغط الصورة...'
                              : 'Optimizing screenshot...'}
                          </span>
                        </>
                      ) : (
                        <>
                          <div className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#6366F1]/30 bg-[#1B2547] text-[#818CF8]">
                            <ImageIcon className="h-5 w-5" />
                          </div>
                          <div>
                            <p className="text-xs font-semibold text-[#F1F5F9]">
                              {lang === 'ar'
                                ? 'اضغط لإرفاق اسكرين شوت التحويل (إجباري)'
                                : 'Tap to upload transfer screenshot (required)'}
                            </p>
                            <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                              {lang === 'ar'
                                ? 'JPG أو PNG أو WebP — يتم ضغطها تلقائياً لتسريع الإرسال'
                                : 'JPG, PNG, or WebP — auto-compressed for fast upload'}
                            </p>
                          </div>
                        </>
                      )}
                    </button>
                  )}

                  {receiptError && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-300">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" />
                      <span>{receiptError}</span>
                    </p>
                  )}
                </div>

                {/* Promo Code Input */}
                <div className="rounded-xl border border-[#6366F1]/22 bg-[#0B1020]/65 p-3.5 space-y-2">
                  <label className="flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                    <Tag className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                    <span>{lang === 'ar' ? 'هل لديك كود خصم؟' : 'Have a promo code?'}</span>
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={32}
                      value={promoInput}
                      disabled={Boolean(appliedPromo)}
                      onChange={(e) => {
                        setPromoInput(e.target.value.toUpperCase());
                        setPromoError(null);
                      }}
                      className="h-10 flex-1 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 font-mono text-xs uppercase text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none disabled:opacity-60"
                    />
                    {appliedPromo ? (
                      <button
                        type="button"
                        onClick={() => {
                          setAppliedPromo(null);
                          setPromoInput('');
                        }}
                        className="h-10 rounded-lg border border-red-500/35 bg-red-950/30 px-4 text-xs font-semibold text-red-300 cursor-pointer"
                      >
                        {lang === 'ar' ? 'إزالة' : 'Remove'}
                      </button>
                    ) : (
                      <button
                        type="button"
                        disabled={promoBusy || !promoInput.trim()}
                        onClick={() => void handleApplyPromo()}
                        className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#22D3EE]/45 bg-[#1B2547] px-4 text-xs font-semibold text-[#22D3EE] hover:bg-[#22D3EE] hover:text-[#0B1020] disabled:opacity-50 cursor-pointer"
                      >
                        {promoBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{lang === 'ar' ? 'تطبيق' : 'Apply'}</span>
                      </button>
                    )}
                  </div>
                  {appliedPromo && (
                    <p className="flex items-center gap-1.5 text-xs font-medium text-emerald-400">
                      <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                      <span>
                        {lang === 'ar'
                          ? `تم تطبيق كود ${appliedPromo.code} — خصم ${appliedPromo.discountPercent}%! الإجمالي الآن: ${displayAmount}`
                          : `Code ${appliedPromo.code} applied — ${appliedPromo.discountPercent}% OFF! Total: ${displayAmount}`}
                      </span>
                    </p>
                  )}
                  {promoError && (
                    <p className="text-xs text-red-300">{promoError}</p>
                  )}
                </div>

                {/* Optional Referral Code */}
                <div className="rounded-xl border border-[#6366F1]/18 bg-[#0B1020]/50 p-3 space-y-1.5">
                  <label className="block text-xs font-medium text-[#CBD5E1]">
                    {lang === 'ar'
                      ? 'كود ترشيح من عميل سابق (اختياري)'
                      : 'Referral code from a friend (optional)'}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      dir="ltr"
                      maxLength={24}
                      value={referralCodeInput}
                      onChange={(e) =>
                        setReferralCodeInput(e.target.value.toUpperCase().replace(/[^A-Z0-9_\-]/g, ''))
                      }
                      placeholder="MR-XXXXXX"
                      className="h-9 flex-1 rounded-lg border border-[#6366F1]/22 bg-[#0B1020] px-3 font-mono text-xs uppercase text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                    />
                    {referralCodeInput && (
                      <button
                        type="button"
                        onClick={() => setReferralCodeInput('')}
                        className="h-9 rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 text-xs text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                      >
                        {lang === 'ar' ? 'مسح' : 'Clear'}
                      </button>
                    )}
                  </div>
                  {referralCodeInput && (
                    <p className="text-[11px] text-emerald-300/90">
                      {lang === 'ar'
                        ? 'سيتم ربط الطلب بكود الترشيح ليحصل صديقك على مكافأة خصم بعد التأكيد.'
                        : 'Your friend will earn a discount reward once this order is confirmed.'}
                    </p>
                  )}
                </div>

                <div>
                  <label className="mb-1 block text-xs text-[#CBD5E1]">
                    {lang === 'ar' ? 'ملاحظات إضافية (اختياري)' : 'Additional Notes (optional)'}
                  </label>
                  <textarea
                    rows={2}
                    maxLength={600}
                    value={notes}
                    onChange={(e) => setNotes(e.target.value)}
                    placeholder={
                      lang === 'ar'
                        ? 'مثال: تفاصيل سريعة عن مشروعك...'
                        : 'Example: brief note about your project...'
                    }
                    className={fieldClass}
                  />
                </div>

                {error && (
                  <div
                    role="alert"
                    className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-300"
                  >
                    <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                    <span>{error}</span>
                  </div>
                )}

                <div className="flex flex-col gap-2.5 pt-1 sm:flex-row">
                  <button
                    type="submit"
                    disabled={submitting || receiptBusy}
                    className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-5 text-sm font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
                  >
                    {submitting && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>
                      {lang === 'ar' ? 'إرسال تأكيد الدفع' : 'Submit Payment Confirmation'}
                    </span>
                  </button>
                  <button
                    type="button"
                    onClick={onClose}
                    className="inline-flex h-11 items-center justify-center rounded-lg border border-[#6366F1]/30 px-5 text-sm text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                  >
                    {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                  </button>
                </div>
              </form>
            </>
          )}
        </div>
      </div>
    </div>
  );
};
