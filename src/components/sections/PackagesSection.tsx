import React, {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  CheckCircle2,
  ChevronDown,
  Clock,
  Copy,
  CreditCard,
  HelpCircle,
  Loader2,
  RefreshCw,
  Search,
  ShieldCheck,
  Sparkles,
  Tag,
  X,
  XCircle,
} from 'lucide-react';
import {UI_TEXT, type PackageItem} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {useSiteData} from '../../context/SiteDataContext';
import {useClientAuth} from '../../context/ClientAuthContext';
import {
  fetchPaymentStatusById,
  getSavedOrderIds,
  removeSavedOrderIdLocal,
  saveOrderIdLocal,
  subscribePaymentStatus,
  type PaymentMethod,
  type PaymentStatusDoc,
  type ProjectStage,
} from '../../lib/paymentService';
import {computeDiscountPercent, formatPackagePrice} from '../../lib/priceFormatter';
import {getPackageTierMeta} from '../../lib/packageMeta';
import {WhatsAppIcon} from '../SocialIcons';
import {PaymentModal} from '../PaymentModal';
import {PaymentGuideModal} from '../PaymentGuideModal';
import {CustomProjectModal} from '../CustomProjectModal';
import {PackageComparisonTable} from './PackageComparisonTable';
import {trackAnalyticsEvent} from '../../lib/analyticsService';
import {Reveal} from '../Reveal';

const METHOD_LABELS: Record<PaymentMethod, {ar: string; en: string}> = {
  vodafone_cash: {ar: 'فودافون كاش', en: 'Vodafone Cash'},
  etisalat_cash: {ar: 'اتصالات كاش', en: 'Etisalat Cash'},
  instapay: {ar: 'إنستاباي', en: 'InstaPay'},
};

const PROJECT_STAGES: Array<{key: ProjectStage; ar: string; en: string}> = [
  {key: 'received', ar: 'تم الاستلام', en: 'Received'},
  {key: 'design', ar: 'جاري التصميم والتنفيذ', en: 'Design & Build'},
  {key: 'delivered', ar: 'تم التسليم', en: 'Delivered'},
];

interface BookingConfirmation {
  requestId: string;
  packageName: string;
  amount: string;
}

export const PackagesSection: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const {settings, paymentSettings, buildDynamicWhatsAppUrl} = useSiteData();
  const {user, openAuthModal} = useClientAuth();
  const [searchParams] = useSearchParams();
  const [selectedPkg, setSelectedPkg] = useState<PackageItem | null>(null);
  const activeSelectedPkg = useMemo(
    () =>
      selectedPkg
        ? settings.packages.find((p) => p.id === selectedPkg.id) || selectedPkg
        : null,
    [selectedPkg, settings.packages],
  );
  const [guideOpen, setGuideOpen] = useState(false);
  const [customModalOpen, setCustomModalOpen] = useState(false);
  const [comparisonOpen, setComparisonOpen] = useState(false);
  const [bookingConfirmation, setBookingConfirmation] = useState<BookingConfirmation | null>(null);
  const [copiedConfirmId, setCopiedConfirmId] = useState(false);

  const BtnArrow = isRTL ? ArrowLeft : ArrowRight;

  // Tracked order IDs (from ?order=... URL param + local browser history)
  const [trackedIds, setTrackedIds] = useState<string[]>(() => {
    const urlOrder = searchParams.get('order')?.trim() || '';
    const saved = getSavedOrderIds();
    const validUrl = /^[a-zA-Z0-9_\-]+$/.test(urlOrder) ? [urlOrder] : [];
    return Array.from(new Set([...validUrl, ...saved])).slice(0, 3);
  });
  const [statusesMap, setStatusesMap] = useState<Record<string, PaymentStatusDoc>>({});

  // Manual tracking lookup state
  const [lookupOpen, setLookupOpen] = useState(false);
  const [lookupInput, setLookupInput] = useState('');
  const [lookupBusy, setLookupBusy] = useState(false);
  const [lookupError, setLookupError] = useState<string | null>(null);

  const requireAuth = (reasonAr: string, reasonEn: string): boolean => {
    if (user) return true;
    openAuthModal(lang === 'ar' ? reasonAr : reasonEn);
    return false;
  };

  // Sync URL ?order= changes (e.g. clicking link from WhatsApp)
  useEffect(() => {
    const urlOrder = searchParams.get('order')?.trim() || '';
    if (urlOrder && /^[a-zA-Z0-9_\-]+$/.test(urlOrder)) {
      saveOrderIdLocal(urlOrder);
      setTrackedIds((prev) => Array.from(new Set([urlOrder, ...prev])).slice(0, 3));
    }
  }, [searchParams]);

  // Live Firestore subscriptions for tracked order IDs (only when signed in)
  useEffect(() => {
    if (!user || trackedIds.length === 0) return;
    const unsubscribers = trackedIds.map((id) =>
      subscribePaymentStatus(id, (docData) => {
        if (
          !docData ||
          docData.status === 'completed' ||
          docData.projectStage === 'delivered'
        ) {
          removeSavedOrderIdLocal(id);
          setStatusesMap((prev) => {
            if (!(id in prev)) return prev;
            const copy = {...prev};
            delete copy[id];
            return copy;
          });
          setTrackedIds((prev) => prev.filter((item) => item !== id));
          setBookingConfirmation((prev) => (prev?.requestId === id ? null : prev));
          return;
        }
        setStatusesMap((prev) => ({...prev, [id]: docData}));
      }),
    );
    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [user, trackedIds]);

  const trackedOrders = useMemo(
    () =>
      user
        ? trackedIds
            .map((id) => statusesMap[id])
            .filter(
              (item): item is PaymentStatusDoc =>
                Boolean(item) &&
                item.status !== 'completed' &&
                item.projectStage !== 'delivered',
            )
        : [],
    [user, trackedIds, statusesMap],
  );

  // Map latest status per packageId
  const latestByPackage = useMemo(() => {
    const map: Record<string, PaymentStatusDoc> = {};
    for (const order of trackedOrders) {
      if (!map[order.packageId]) {
        map[order.packageId] = order;
      }
    }
    return map;
  }, [trackedOrders]);

  const handleCopyConfirmId = async (id: string) => {
    try {
      await navigator.clipboard.writeText(id);
      setCopiedConfirmId(true);
      window.setTimeout(() => setCopiedConfirmId(false), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
    if (
      !requireAuth(
        'سجّل الدخول بحساب Gmail أولاً لمتابعة حالة طلبك.',
        'Sign in with Gmail first to track your order status.',
      )
    ) {
      return;
    }
    const id = lookupInput.trim();
    if (!id) return;
    setLookupBusy(true);
    setLookupError(null);
    try {
      const found = await fetchPaymentStatusById(id);
      if (!found) {
        setLookupError(
          lang === 'ar'
            ? 'لم يتم العثور على طلب بهذا الرقم. تأكد من رقم الطلب.'
            : 'No order found with this ID. Please double-check your Request ID.',
        );
        return;
      }
      saveOrderIdLocal(found.id);
      setTrackedIds((prev) => Array.from(new Set([found.id, ...prev])).slice(0, 3));
      setStatusesMap((prev) => ({...prev, [found.id]: found}));
      setLookupInput('');
      setLookupOpen(false);
    } catch {
      setLookupError(
        lang === 'ar'
          ? 'تعذر البحث عن الطلب حالياً.'
          : 'Unable to check order status right now.',
      );
    } finally {
      setLookupBusy(false);
    }
  };

  const enabledMethodNames: string[] = [];
  if (paymentSettings.vodafoneEnabled) {
    enabledMethodNames.push(lang === 'ar' ? 'فودافون كاش' : 'Vodafone Cash');
  }
  if (paymentSettings.etisalatEnabled) {
    enabledMethodNames.push(lang === 'ar' ? 'اتصالات كاش' : 'Etisalat Cash');
  }
  if (paymentSettings.instapayEnabled) {
    enabledMethodNames.push(lang === 'ar' ? 'إنستاباي' : 'InstaPay');
  }

  return (
    <section
      id="packages"
      className="scroll-mt-20 border-t border-[#6366F1]/12 bg-[#0B1020] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {UI_TEXT.packages.sectionTitle[lang]}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8] sm:mt-3 sm:text-base">
                {UI_TEXT.packages.sectionSubtitle[lang]}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
              <button
                type="button"
                onClick={() => {
                  if (
                    requireAuth(
                      'سجّل الدخول بحساب Gmail أولاً لعرض طريقة الدفع وحجز الباقات.',
                      'Sign in with Gmail first to view payment instructions.',
                    )
                  ) {
                    setGuideOpen(true);
                  }
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#6366F1]/30 bg-[#121A33] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer sm:h-9 sm:rounded-lg"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'طريقة الدفع' : 'How to Pay'}</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  if (
                    requireAuth(
                      'سجّل الدخول بحساب Gmail أولاً لمتابعة حالة طلبك.',
                      'Sign in with Gmail first to track your order status.',
                    )
                  ) {
                    setLookupOpen((v) => !v);
                  }
                }}
                className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl border border-[#6366F1]/30 bg-[#121A33] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer sm:h-9 sm:rounded-lg"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'متابعة حالة طلب' : 'Track Order Status'}</span>
              </button>
            </div>
          </div>
        </Reveal>

        {/* Manual order ID lookup */}
        {user && lookupOpen && (
          <form
            onSubmit={handleTrackLookup}
            className="mt-5 rounded-xl border border-[#6366F1]/25 bg-[#121A33] p-4 flex flex-col gap-3 sm:flex-row sm:items-center"
          >
            <input
              type="text"
              dir="ltr"
              value={lookupInput}
              onChange={(e) => setLookupInput(e.target.value)}
              placeholder="pay-1797..."
              className="h-11 flex-1 rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-3.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none sm:h-10 sm:rounded-lg"
            />
            <button
              type="submit"
              disabled={lookupBusy}
              className="inline-flex h-11 items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer sm:h-10 sm:rounded-lg"
            >
              {lookupBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{lang === 'ar' ? 'عرض الحالة' : 'Check Status'}</span>
            </button>
            {lookupError && (
              <p className="text-xs text-red-400 sm:ms-2">{lookupError}</p>
            )}
          </form>
        )}

        {/* Booking success confirmation banner */}
        <AnimatePresence>
          {bookingConfirmation && (
            <motion.div
              role="status"
              initial={{opacity: 0, y: -12, scale: 0.98}}
              animate={{opacity: 1, y: 0, scale: 1}}
              exit={{opacity: 0, y: -10, scale: 0.98}}
              transition={{duration: 0.25, ease: [0.16, 1, 0.3, 1]}}
              className="mt-6 flex flex-col gap-3 rounded-2xl border border-emerald-500/50 bg-gradient-to-br from-emerald-500/15 via-[#0F2429] to-[#121A33] p-4 shadow-lg shadow-emerald-950/35 sm:flex-row sm:items-center sm:justify-between sm:p-5"
            >
              <div className="flex items-start gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-emerald-400/40 bg-emerald-500/20 text-emerald-300">
                  <CheckCircle2 className="h-5 w-5" />
                </div>
                <div>
                  <p className="text-sm font-bold text-[#F1F5F9] sm:text-base">
                    {lang === 'ar'
                      ? `تم إتمام حجز باقة "${bookingConfirmation.packageName}" بنجاح!`
                      : `Your "${bookingConfirmation.packageName}" booking is confirmed!`}
                  </p>
                  <p className="mt-0.5 text-xs leading-relaxed text-[#CBD5E1]">
                    {lang === 'ar'
                      ? 'تم تسجيل طلبك وجاري مراجعة التحويل وتفعيل الباقة لك في أقرب وقت.'
                      : 'Your payment request has been received and is now under review.'}
                    {bookingConfirmation.amount ? ` · ${bookingConfirmation.amount}` : ''}
                  </p>
                  <div className="mt-2 inline-flex items-center gap-2 rounded-lg border border-emerald-400/30 bg-[#0B1020]/70 px-2.5 py-1 text-[11px]">
                    <span className="text-[#94A3B8]">
                      {lang === 'ar' ? 'رقم الطلب:' : 'Order ID:'}
                    </span>
                    <span dir="ltr" className="font-mono font-semibold text-[#22D3EE]">
                      {bookingConfirmation.requestId}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyConfirmId(bookingConfirmation.requestId)}
                      className="inline-flex items-center gap-1 text-emerald-300 hover:text-white cursor-pointer"
                      aria-label={lang === 'ar' ? 'نسخ رقم الطلب' : 'Copy Order ID'}
                    >
                      {copiedConfirmId ? (
                        <Check className="h-3 w-3" />
                      ) : (
                        <Copy className="h-3 w-3" />
                      )}
                    </button>
                  </div>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setBookingConfirmation(null)}
                aria-label={lang === 'ar' ? 'إغلاق الرسالة' : 'Dismiss confirmation'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center self-end rounded-lg text-[#94A3B8] hover:bg-white/10 hover:text-[#F1F5F9] cursor-pointer sm:self-start"
              >
                <X className="h-4 w-4" />
              </button>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Live status banner for the client's most recent tracked order */}
        {trackedOrders.length > 0 && (
          <div className="mt-6 space-y-2.5">
            {trackedOrders.slice(0, 1).map((order) => {
              const isVerified = order.status === 'verified';
              const isRejected = order.status === 'rejected';
              const isCompleted = order.status === 'completed';
              const currentStage: ProjectStage =
                order.projectStage || (isCompleted ? 'delivered' : 'received');
              const activeStageIdx = Math.max(
                0,
                PROJECT_STAGES.findIndex((s) => s.key === currentStage),
              );
              const showProgressBar = isVerified || isCompleted;

              return (
                <div
                  key={order.id}
                  className={`rounded-xl border px-4 py-4 sm:px-5 ${
                    isVerified
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : isCompleted
                        ? 'border-[#6366F1]/45 bg-[#6366F1]/10'
                        : isRejected
                          ? 'border-red-500/40 bg-red-950/30'
                          : 'border-amber-500/35 bg-amber-500/10'
                  }`}
                >
                  <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
                    <div className="flex items-start gap-3">
                      {isVerified ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-emerald-400" />
                      ) : isCompleted ? (
                        <CheckCircle2 className="mt-0.5 h-5 w-5 shrink-0 text-[#818CF8]" />
                      ) : isRejected ? (
                        <XCircle className="mt-0.5 h-5 w-5 shrink-0 text-red-400" />
                      ) : (
                        <Clock className="mt-0.5 h-5 w-5 shrink-0 text-amber-300" />
                      )}
                      <div>
                        <p className="text-sm font-bold text-[#F1F5F9]">
                          {isVerified
                            ? lang === 'ar'
                              ? `تم تأكيد الدفع وتفعيل باقة "${order.packageName.ar}"`
                              : `Payment verified — "${order.packageName.en}" is active`
                            : isCompleted
                              ? lang === 'ar'
                                ? `تم تنفيذ مشروعك وإلغاء تفعيل باقة "${order.packageName.ar}"`
                                : `Project completed — "${order.packageName.en}" plan deactivated`
                              : isRejected
                                ? lang === 'ar'
                                  ? `لم يتم تأكيد تحويل باقة "${order.packageName.ar}"`
                                  : `Transfer not verified for "${order.packageName.en}"`
                                : lang === 'ar'
                                  ? `طلب باقة "${order.packageName.ar}" قيد المراجعة`
                                  : `Your order for "${order.packageName.en}" is pending review`}
                        </p>
                        <p className="mt-0.5 text-xs text-[#CBD5E1]">
                          {METHOD_LABELS[order.method][lang]}
                          {order.amount ? ` · ${order.amount}` : ''}
                          {' · '}
                          <span dir="ltr" className="font-mono text-[#22D3EE]">
                            {order.id}
                          </span>
                        </p>
                      </div>
                    </div>
                    {isVerified && (
                      <a
                        href={buildDynamicWhatsAppUrl(
                          lang === 'ar'
                            ? `مرحباً، باقتي "${order.packageName.ar}" تم تفعيلها (رقم الطلب: ${order.id}). جاهز للبدء في تنفيذ المشروع!`
                            : `Hello, my "${order.packageName.en}" package is active (Order ID: ${order.id}). Ready to kick off the project!`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors whitespace-nowrap sm:h-9 sm:rounded-lg"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'ابدأ المشروع عبر واتساب' : 'Start via WhatsApp'}</span>
                      </a>
                    )}
                  </div>

                  {/* Live 3-step Project Execution Stepper */}
                  {showProgressBar && (
                    <div className="mt-4 border-t border-white/10 pt-4">
                      <div className="mb-2.5 flex items-center justify-between text-[11px]">
                        <span className="font-semibold text-[#E2E8F0]">
                          {lang === 'ar' ? 'مراحل تنفيذ مشروعك:' : 'Live Project Progress:'}
                        </span>
                        <span className="font-semibold text-[#22D3EE]">
                          {PROJECT_STAGES[activeStageIdx]?.[lang]}
                        </span>
                      </div>
                      <div className="grid grid-cols-3 gap-2">
                        {PROJECT_STAGES.map((stage, idx) => {
                          const done = idx <= activeStageIdx;
                          const isCurrent = idx === activeStageIdx;
                          return (
                            <div key={stage.key} className="space-y-1.5">
                              <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B1020]/70">
                                <motion.div
                                  initial={{width: 0}}
                                  animate={{width: done ? '100%' : '0%'}}
                                  transition={{duration: 0.45, delay: idx * 0.08}}
                                  className={`h-full rounded-full ${
                                    isCurrent
                                      ? 'bg-gradient-to-r from-[#6366F1] to-[#22D3EE]'
                                      : 'bg-emerald-400'
                                  }`}
                                />
                              </div>
                              <p
                                className={`text-center text-[10px] sm:text-[11px] font-medium ${
                                  isCurrent
                                    ? 'text-[#22D3EE]'
                                    : done
                                      ? 'text-emerald-300'
                                      : 'text-[#64748B]'
                                }`}
                              >
                                {stage[lang]}
                              </p>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-8 grid grid-cols-1 items-stretch gap-5 sm:mt-10 sm:gap-6 lg:grid-cols-3">
          {settings.packages.map((pkg, index) => {
            const originalPrice = pkg.showPrice ? formatPackagePrice(pkg.price, lang) : '';
            const discountedPrice =
              pkg.showPrice && pkg.discountEnabled
                ? formatPackagePrice(pkg.discountPrice, lang)
                : '';
            const hasDiscount = Boolean(pkg.discountEnabled && discountedPrice && originalPrice);
            const hasVisiblePrice = Boolean(originalPrice || discountedPrice);
            const discountPct = hasDiscount
              ? computeDiscountPercent(originalPrice, discountedPrice)
              : null;
            const customDiscountLabel = pkg.discountLabel?.[lang]?.trim();
            const discountBadgeText = hasDiscount
              ? customDiscountLabel ||
                (discountPct
                  ? lang === 'ar'
                    ? `خصم ${discountPct}%`
                    : `${discountPct}% OFF`
                  : lang === 'ar'
                    ? 'خصم خاص'
                    : 'Special Offer')
              : '';

            const pkgOrder = latestByPackage[pkg.id];
            const isPkgActive = pkgOrder?.status === 'verified';
            const isPkgPending = pkgOrder?.status === 'pending';
            const tierMeta = getPackageTierMeta(pkg, index, settings.packages.length);

            return (
              <Reveal key={pkg.id} delay={index * 0.07} className="flex">
                <div
                  className={`relative flex w-full flex-col justify-between rounded-2xl p-5 transition-all duration-300 sm:p-7 ${
                    isPkgActive
                      ? 'border border-emerald-500/60 bg-[#12262E] shadow-[0_18px_50px_-24px_rgba(16,185,129,0.32)]'
                      : pkg.recommended
                        ? 'border border-[#6366F1]/65 bg-gradient-to-b from-[#172144] to-[#121A33] shadow-[0_20px_55px_-24px_rgba(99,102,241,0.42)]'
                        : 'theme-card hover:border-[#6366F1]/45'
                  }`}
                >
                  <div>
                    <div className="flex items-start justify-between gap-3">
                      <h3 className="font-display text-xl font-bold text-[#F1F5F9] sm:text-2xl">
                        {pkg.name[lang]}
                      </h3>
                      {isPkgActive ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-emerald-300 whitespace-nowrap">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'مفعّلة' : 'Active'}</span>
                        </span>
                      ) : isPkgPending ? (
                        <span className="rounded-full border border-amber-500/35 bg-amber-500/10 px-2.5 py-0.5 text-[11px] font-semibold text-amber-300 whitespace-nowrap">
                          {lang === 'ar' ? 'قيد المراجعة' : 'Pending'}
                        </span>
                      ) : pkg.recommended ? (
                        <span className="inline-flex items-center gap-1 rounded-full border border-[#6366F1]/45 bg-[#6366F1]/15 px-2.5 py-0.5 text-[11px] font-semibold text-[#A5B4FC] whitespace-nowrap">
                          <Sparkles className="h-3 w-3 text-[#22D3EE]" />
                          <span>{UI_TEXT.packages.recommendedLabel[lang]}</span>
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8] sm:mt-3">
                      {pkg.summary[lang]}
                    </p>

                    {hasVisiblePrice && (
                      <div className="mt-4 sm:mt-5">
                        <p className="mb-1 text-[11px] font-semibold text-[#94A3B8]">
                          {lang === 'ar' ? 'يبدأ من' : 'Starting from'}
                        </p>
                        {hasDiscount ? (
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span className="text-sm font-medium text-[#94A3B8] line-through decoration-rose-400/80 decoration-2 tabular-nums">
                                {originalPrice}
                              </span>
                              <span className="inline-flex items-center gap-1 rounded-md border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[11px] font-bold text-rose-300">
                                <Tag className="h-3 w-3" aria-hidden="true" />
                                <span>{discountBadgeText}</span>
                              </span>
                            </div>
                            <div className="flex flex-wrap items-baseline gap-2">
                              <p className="text-2xl font-extrabold brand-gradient-text tabular-nums sm:text-3xl">
                                {discountedPrice}
                              </p>
                              <span className="text-[11px] font-medium text-[#94A3B8]">
                                {lang === 'ar' ? 'جنيه مصري' : 'USD'}
                              </span>
                            </div>
                          </div>
                        ) : (
                          <div className="flex flex-wrap items-baseline gap-2">
                            <p className="text-2xl font-extrabold brand-gradient-text tabular-nums sm:text-3xl">
                              {originalPrice || discountedPrice}
                            </p>
                            <span className="text-[11px] font-medium text-[#94A3B8]">
                              {lang === 'ar' ? 'جنيه مصري' : 'USD'}
                            </span>
                          </div>
                        )}
                      </div>
                    )}

                    {/* Delivery time, free revisions, and post-launch support */}
                    <div className="mt-4 grid grid-cols-1 gap-2 rounded-xl border border-[#6366F1]/18 bg-[#0B1020]/55 p-3 text-xs sm:mt-5">
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                          <Clock className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'مدة التنفيذ:' : 'Delivery:'}</span>
                        </span>
                        <span className="font-semibold text-[#F1F5F9]">
                          {tierMeta.deliveryTime[lang]}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                          <RefreshCw className="h-3.5 w-3.5 shrink-0 text-[#818CF8]" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'التعديلات:' : 'Revisions:'}</span>
                        </span>
                        <span className="font-semibold text-[#F1F5F9]">
                          {tierMeta.revisions[lang]}
                        </span>
                      </div>
                      <div className="flex items-center justify-between gap-2">
                        <span className="inline-flex items-center gap-1.5 text-[#94A3B8]">
                          <ShieldCheck className="h-3.5 w-3.5 shrink-0 text-emerald-400" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'الدعم بعد التسليم:' : 'Support:'}</span>
                        </span>
                        <span className="font-semibold text-[#F1F5F9]">
                          {tierMeta.supportDuration[lang]}
                        </span>
                      </div>
                    </div>

                    <div className="theme-divider my-5 sm:my-6" />

                    <ul className="space-y-2.5 sm:space-y-3">
                      {pkg.features[lang].map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-[#E2E8F0]">
                          <Check
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              isPkgActive ? 'text-emerald-400' : 'text-[#22D3EE]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-7 sm:mt-8">
                    {isPkgActive && pkgOrder ? (
                      <a
                        href={buildDynamicWhatsAppUrl(
                          lang === 'ar'
                            ? `مرحباً، تم تفعيل باقتي "${pkg.name.ar}" (رقم الطلب: ${pkgOrder.id}). أود البدء في تفاصيل المشروع.`
                            : `Hello, my "${pkg.name.en}" package is activated (Order ID: ${pkgOrder.id}). Let's start my project!`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group relative inline-flex h-12 w-full items-center justify-center gap-2 overflow-hidden rounded-xl bg-[#25D366] px-5 text-sm font-bold text-[#052E16] shadow-lg shadow-emerald-900/30 transition-all hover:bg-[#1DA851] hover:text-white active:scale-[0.985] whitespace-nowrap"
                      >
                        <WhatsAppIcon className="h-4 w-4 shrink-0" />
                        <span>
                          {lang === 'ar' ? 'مفعّلة — ابدأ عبر واتساب' : 'Active — Start on WhatsApp'}
                        </span>
                      </a>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          trackAnalyticsEvent('package_click', pkg.id, pkg.name.ar || pkg.name.en);
                          if (
                            requireAuth(
                              `سجّل الدخول بحساب Gmail أولاً لحجز باقة "${pkg.name.ar}".`,
                              `Sign in with Gmail first to book the "${pkg.name.en}" package.`,
                            )
                          ) {
                            setSelectedPkg(pkg);
                          }
                        }}
                        className={`group relative inline-flex h-12 w-full items-center justify-center gap-2.5 overflow-hidden rounded-xl px-5 text-sm font-bold tracking-tight transition-all duration-300 active:scale-[0.98] whitespace-nowrap cursor-pointer ${
                          pkg.recommended
                            ? 'bg-gradient-to-l from-[#22D3EE] via-[#6366F1] to-[#4F46E5] text-white shadow-[0_12px_30px_-10px_rgba(99,102,241,0.75)] hover:shadow-[0_16px_38px_-10px_rgba(34,211,238,0.65)] hover:brightness-110'
                            : 'border border-[#6366F1]/55 bg-gradient-to-br from-[#1B2547] to-[#141D3B] text-[#F1F5F9] shadow-[0_10px_24px_-14px_rgba(99,102,241,0.35)] hover:border-[#22D3EE] hover:text-[#22D3EE] hover:shadow-[0_14px_30px_-12px_rgba(34,211,238,0.32)]'
                        }`}
                      >
                        {/* Subtle diagonal light sweep on hover */}
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute inset-y-0 -start-1/2 w-1/2 -skew-x-20 bg-gradient-to-r from-transparent via-white/25 to-transparent opacity-0 transition-all duration-700 group-hover:start-[110%] group-hover:opacity-100"
                        />
                        <CreditCard
                          className={`relative z-10 h-4 w-4 shrink-0 transition-transform duration-300 group-hover:scale-110 ${
                            pkg.recommended ? 'text-white' : 'text-[#22D3EE]'
                          }`}
                          aria-hidden="true"
                        />
                        <span className="relative z-10">
                          {lang === 'ar' ? 'ادفع لحجز الباقة' : 'Pay to Book Package'}
                        </span>
                        <BtnArrow
                          className={`relative z-10 h-4 w-4 shrink-0 transition-transform duration-300 ${
                            isRTL
                              ? 'group-hover:-translate-x-1'
                              : 'group-hover:translate-x-1'
                          }`}
                          aria-hidden="true"
                        />
                      </button>
                    )}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        {settings.packages.length >= 2 && (
          <div className="mt-7">
            <div className="flex justify-center">
              <button
                type="button"
                onClick={() => setComparisonOpen((prev) => !prev)}
                aria-expanded={comparisonOpen}
                className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#6366F1]/30 bg-[#121A33] px-5 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-[#22D3EE]/60 hover:text-[#22D3EE] cursor-pointer"
              >
                <span>
                  {comparisonOpen
                    ? lang === 'ar'
                      ? 'إخفاء مقارنة الباقات'
                      : 'Hide Feature Comparison'
                    : lang === 'ar'
                      ? 'مقارنة تفصيلية بين الباقات'
                      : 'Compare All Package Features'}
                </span>
                <ChevronDown
                  className={`h-4 w-4 transition-transform duration-200 ${
                    comparisonOpen ? 'rotate-180 text-[#22D3EE]' : ''
                  }`}
                  aria-hidden="true"
                />
              </button>
            </div>
            <AnimatePresence initial={false}>
              {comparisonOpen && (
                <motion.div
                  initial={{opacity: 0, height: 0}}
                  animate={{opacity: 1, height: 'auto'}}
                  exit={{opacity: 0, height: 0}}
                  transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
                  className="overflow-hidden"
                >
                  <PackageComparisonTable
                    packages={settings.packages}
                    onSelectPackage={(pkg) => {
                      trackAnalyticsEvent('package_click', pkg.id, pkg.name.ar || pkg.name.en);
                      if (
                        requireAuth(
                          `سجّل الدخول بحساب Gmail أولاً لحجز باقة "${pkg.name.ar}".`,
                          `Sign in with Gmail first to book the "${pkg.name.en}" package.`,
                        )
                      ) {
                        setSelectedPkg(pkg);
                      }
                    }}
                  />
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        )}

        <div className="mt-10 flex flex-col items-center gap-5 text-center text-xs text-[#94A3B8]">
          {/* Standout Custom Project Banner CTA */}
          <button
            type="button"
            onClick={() => setCustomModalOpen(true)}
            className="group relative w-full max-w-3xl overflow-hidden rounded-2xl bg-gradient-to-r from-[#6366F1] via-[#22D3EE] to-[#6366F1] p-[1.5px] text-start shadow-[0_18px_50px_-18px_rgba(34,211,238,0.45)] transition-all duration-300 hover:scale-[1.01] hover:shadow-[0_22px_60px_-16px_rgba(99,102,241,0.65)] active:scale-[0.99] cursor-pointer"
          >
            <div className="relative flex flex-col items-center justify-between gap-4 rounded-[14.5px] bg-gradient-to-br from-[#162045] via-[#101830] to-[#0D1F36] px-5 py-5 sm:flex-row sm:px-7 sm:py-6">
              <div className="flex flex-col items-center gap-3 sm:flex-row sm:items-center sm:gap-4">
                <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-2xl bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-[#06121C] shadow-lg shadow-[#22D3EE]/30 transition-transform duration-300 group-hover:rotate-6 group-hover:scale-105">
                  <Sparkles className="h-6 w-6" aria-hidden="true" />
                </div>
                <div className="text-center sm:text-start">
                  <p className="font-display text-base font-extrabold text-[#F8FAFC] sm:text-lg">
                    {lang === 'ar'
                      ? 'تحتاج مشروع مخصص بمواصفات خاصة؟'
                      : 'Need a Custom Project With Tailored Specs?'}
                  </p>
                  <p className="mt-1 text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                    {lang === 'ar'
                      ? 'حدد فكرتك وميزانيتك ومميزاتك الخاصة وسأرسل لك عرض سعر وخطة تنفيذ مناسبة.'
                      : 'Share your goals, budget, and unique features to receive a tailored proposal and timeline.'}
                  </p>
                </div>
              </div>
              <span className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl bg-gradient-to-l from-[#22D3EE] via-[#6366F1] to-[#4F46E5] px-5 text-xs font-extrabold text-white shadow-lg shadow-[#6366F1]/40 transition-all duration-300 group-hover:brightness-110 whitespace-nowrap sm:text-sm">
                <span>{lang === 'ar' ? 'اطلب مشروعك المخصص الآن' : 'Request Custom Project'}</span>
                <BtnArrow
                  className={`h-4 w-4 shrink-0 transition-transform duration-300 ${
                    isRTL ? 'group-hover:-translate-x-1' : 'group-hover:translate-x-1'
                  }`}
                  aria-hidden="true"
                />
              </span>
            </div>
          </button>

          <div className="space-y-1.5">
          {enabledMethodNames.length > 0 && (
            <p>
              {lang === 'ar'
                ? `طرق الدفع المتاحة: ${enabledMethodNames.join(' · ')}`
                : `Accepted payment methods: ${enabledMethodNames.join(' · ')}`}
            </p>
          )}
          <p>
            {lang === 'ar'
              ? 'الأسعار تُعرض تلقائياً بالجنيه المصري (ج.م) عند اختيار اللغة العربية، وبالدولار ($) عند التبديل إلى الإنجليزية.'
              : 'Prices automatically display in USD ($) in English and Egyptian Pounds (ج.م) when switched to Arabic.'}
          </p>
          <p>{UI_TEXT.packages.priceNote[lang]}</p>
          </div>
        </div>
      </div>

      {user && activeSelectedPkg && (
        <PaymentModal
          pkg={activeSelectedPkg}
          onClose={() => setSelectedPkg(null)}
          onSubmitted={(requestId) => {
            const orig = activeSelectedPkg.showPrice
              ? formatPackagePrice(activeSelectedPkg.price, lang)
              : '';
            const disc =
              activeSelectedPkg.showPrice && activeSelectedPkg.discountEnabled
                ? formatPackagePrice(activeSelectedPkg.discountPrice, lang)
                : '';
            setTrackedIds((prev) => Array.from(new Set([requestId, ...prev])).slice(0, 3));
            setBookingConfirmation({
              requestId,
              packageName: activeSelectedPkg.name[lang],
              amount: disc || orig,
            });
          }}
        />
      )}

      {user && guideOpen && <PaymentGuideModal onClose={() => setGuideOpen(false)} />}
      {customModalOpen && (
        <CustomProjectModal onClose={() => setCustomModalOpen(false)} />
      )}
    </section>
  );
};
