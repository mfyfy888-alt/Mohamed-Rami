import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Calendar,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  CreditCard,
  ExternalLink,
  Gift,
  Loader2,
  Lock,
  LogIn,
  Package,
  Printer,
  Send,
  ShieldCheck,
  Sparkles,
  Star,
  Wrench,
  XCircle,
} from 'lucide-react';
import {SITE_CONFIG, type PackageItem} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {useSiteData} from '../context/SiteDataContext';
import {useSEO} from '../hooks/useSEO';
import {
  subscribeClientPaymentRequests,
  type PaymentRequestDoc,
  type ProjectStage,
} from '../lib/paymentService';
import {
  CUSTOM_REQUEST_STATUS_META,
  subscribeClientCustomRequests,
  type CustomRequestDoc,
} from '../lib/customRequestsService';
import {
  BOOKING_STATUS_META,
  BOOKING_TOPIC_LABELS,
  subscribeClientBookings,
  type BookingDoc,
} from '../lib/bookingsService';
import {
  MAINTENANCE_STATUS_META,
  MAINTENANCE_TYPE_META,
  subscribeClientMaintenanceRequests,
  type MaintenanceRequestDoc,
} from '../lib/maintenanceService';
import {
  buildReferralShareUrl,
  ensureClientReferralCode,
  fetchClientReferrals,
  type ReferralCodeDoc,
  type ReferralDoc,
} from '../lib/referralsService';
import {
  fetchClientSubmittedReviews,
  submitClientReview,
  type TestimonialDoc,
} from '../lib/testimonialsService';
import {isUnder4kBudget, parseSingleBudgetNumber} from '../lib/budgetConfig';
import {getPackageSupportWindow} from '../lib/packageMeta';
import {triggerBookingModal} from '../lib/bookingEvents';
import {PaymentModal} from '../components/PaymentModal';
import {MaintenanceRequestModal} from '../components/MaintenanceRequestModal';
import {WhatsAppIcon} from '../components/SocialIcons';

const PROJECT_STAGES: Array<{key: ProjectStage; ar: string; en: string}> = [
  {key: 'received', ar: 'تم الاستلام', en: 'Received'},
  {key: 'design', ar: 'جاري التصميم والتنفيذ', en: 'Design & Build'},
  {key: 'delivered', ar: 'تم التسليم', en: 'Delivered'},
];

const STATUS_BADGE: Record<string, {ar: string; en: string; cls: string}> = {
  pending: {
    ar: 'قيد المراجعة',
    en: 'Pending',
    cls: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
  },
  verified: {
    ar: 'مفعّل — جاري التنفيذ',
    en: 'Active',
    cls: 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300',
  },
  completed: {
    ar: 'مكتمل',
    en: 'Completed',
    cls: 'border-[#6366F1]/40 bg-[#6366F1]/15 text-[#A5B4FC]',
  },
  rejected: {
    ar: 'مرفوض',
    en: 'Rejected',
    cls: 'border-red-500/40 bg-red-950/30 text-red-300',
  },
};

export const ClientPortalPage: React.FC = () => {
  const {lang} = useLanguage();
  const {user, loading: authLoading, openAuthModal} = useClientAuth();
  const {buildSupportWhatsAppUrl} = useSiteData();

  const [orders, setOrders] = useState<PaymentRequestDoc[]>([]);
  const [customRequests, setCustomRequests] = useState<CustomRequestDoc[]>([]);
  const [payingRequest, setPayingRequest] = useState<CustomRequestDoc | null>(null);
  const [maintenanceRequests, setMaintenanceRequests] = useState<MaintenanceRequestDoc[]>([]);
  const [maintTarget, setMaintTarget] = useState<{
    orderId: string;
    projectName: string;
    clientName: string;
    clientPhone: string;
  } | null>(null);
  const [payingMaintenance, setPayingMaintenance] = useState<MaintenanceRequestDoc | null>(null);
  const [referralCode, setReferralCode] = useState<ReferralCodeDoc | null>(null);
  const [referrals, setReferrals] = useState<ReferralDoc[]>([]);
  const [referralLoading, setReferralLoading] = useState(false);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  const [bookings, setBookings] = useState<BookingDoc[]>([]);
  const [submittedReviews, setSubmittedReviews] = useState<Record<string, TestimonialDoc>>({});
  const [reviewDrafts, setReviewDrafts] = useState<
    Record<string, {rating: number; business: string; quote: string}>
  >({});
  const [reviewBusyId, setReviewBusyId] = useState<string | null>(null);
  const [reviewError, setReviewError] = useState<Record<string, string>>({});
  const [loading, setLoading] = useState(false);

  useSEO({
    title:
      lang === 'ar'
        ? `بوابة العميل | ${SITE_CONFIG.name.ar}`
        : `Client Portal | ${SITE_CONFIG.name.en}`,
    description:
      lang === 'ar'
        ? 'تابع حالة مشاريعك، الفواتير، والمواعيد المحجوزة مع محمد رامي.'
        : 'Track your active projects, invoices, and scheduled calls with Mohamed Rami.',
    lang,
    path: '/portal',
  });

  useEffect(() => {
    if (!user) {
      setOrders([]);
      setCustomRequests([]);
      setMaintenanceRequests([]);
      setReferralCode(null);
      setReferrals([]);
      setBookings([]);
      setSubmittedReviews({});
      setLoading(false);
      return;
    }
    let ordersReady = false;
    let customReady = false;
    let bookingsReady = false;
    setLoading(true);
    const finishIfReady = () => {
      if (ordersReady && customReady && bookingsReady) setLoading(false);
    };

    const unsubOrders = subscribeClientPaymentRequests(user.uid, (ordList) => {
      setOrders(ordList);
      ordersReady = true;
      finishIfReady();
    });
    const unsubCustom = subscribeClientCustomRequests(user.uid, (reqList) => {
      setCustomRequests(reqList);
      customReady = true;
      finishIfReady();
    });
    const unsubMaintenance = subscribeClientMaintenanceRequests(user.uid, (mList) => {
      setMaintenanceRequests(mList);
    });
    const unsubBookings = subscribeClientBookings(user.uid, (bkList) => {
      setBookings(bkList);
      bookingsReady = true;
      finishIfReady();
    });
    fetchClientSubmittedReviews(user.uid)
      .then((list) => {
        const map: Record<string, TestimonialDoc> = {};
        for (const rev of list) {
          if (rev.orderId) map[rev.orderId] = rev;
        }
        setSubmittedReviews(map);
      })
      .catch(() => {});

    setReferralLoading(true);
    Promise.all([
      ensureClientReferralCode(user.uid, user.displayName),
      fetchClientReferrals(user.uid),
    ])
      .then(([codeDoc, refList]) => {
        setReferralCode(codeDoc);
        setReferrals(refList);
      })
      .catch(() => {})
      .finally(() => setReferralLoading(false));

    const fallbackTimer = window.setTimeout(() => setLoading(false), 3500);

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubOrders();
      unsubCustom();
      unsubMaintenance();
      unsubBookings();
    };
  }, [user]);

  const handleCopyText = async (key: string, value: string) => {
    try {
      await navigator.clipboard.writeText(value);
      setCopiedKey(key);
      window.setTimeout(() => {
        setCopiedKey((prev) => (prev === key ? null : prev));
      }, 1800);
    } catch {
      // Ignore clipboard failures
    }
  };

  const handleReviewSubmit = async (order: PaymentRequestDoc) => {
    if (!user) return;
    const draft = reviewDrafts[order.id] || {rating: 5, business: '', quote: ''};
    if (draft.quote.trim().length < 5) {
      setReviewError((prev) => ({
        ...prev,
        [order.id]:
          lang === 'ar'
            ? 'يرجى كتابة رأيك بإيجاز (5 أحرف على الأقل).'
            : 'Please write a short review (at least 5 characters).',
      }));
      return;
    }
    setReviewBusyId(order.id);
    setReviewError((prev) => {
      const next = {...prev};
      delete next[order.id];
      return next;
    });
    try {
      const created = await submitClientReview({
        orderId: order.id,
        clientUid: user.uid,
        clientName: order.clientName || user.displayName || 'Client',
        business: draft.business,
        quote: draft.quote,
        rating: draft.rating,
      });
      setSubmittedReviews((prev) => ({...prev, [order.id]: created}));
    } catch {
      setReviewError((prev) => ({
        ...prev,
        [order.id]:
          lang === 'ar'
            ? 'تعذر إرسال التقييم حالياً. حاول مرة أخرى.'
            : 'Could not submit your review right now. Please try again.',
      }));
    } finally {
      setReviewBusyId(null);
    }
  };

  useEffect(() => {
    if (!user) return;
    const onBookingCreated = (e: Event) => {
      const created = (e as CustomEvent<BookingDoc>).detail;
      if (!created?.id) return;
      if (created.clientUid && created.clientUid !== user.uid) return;
      setBookings((prev) => [created, ...prev.filter((b) => b.id !== created.id)]);
    };
    window.addEventListener('mr:booking-created', onBookingCreated);
    return () => window.removeEventListener('mr:booking-created', onBookingCreated);
  }, [user]);

  if (authLoading) {
    return (
      <div className="flex min-h-[60svh] items-center justify-center bg-[#0B1020]">
        <Loader2 className="h-8 w-8 animate-spin text-[#22D3EE]" />
      </div>
    );
  }

  if (!user) {
    return (
      <section className="flex min-h-[70svh] items-center justify-center bg-[#0B1020] px-4 py-16">
        <div className="theme-card w-full max-w-md space-y-5 rounded-2xl p-8 text-center">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-[#22D3EE]/35 bg-[#22D3EE]/10 text-[#22D3EE]">
            <ShieldCheck className="h-7 w-7" />
          </div>
          <h1 className="font-display text-2xl font-bold text-[#F1F5F9]">
            {lang === 'ar' ? 'بوابة العميل الخاصة' : 'Private Client Portal'}
          </h1>
          <p className="text-sm leading-relaxed text-[#94A3B8]">
            {lang === 'ar'
              ? 'سجّل الدخول بحساب Google / Gmail لمتابعة طلباتك ومراحل تنفيذ مشروعك ومواعيدك المحجوزة.'
              : 'Sign in with your Google / Gmail account to track your orders, project progress, and booked calls.'}
          </p>
          <button
            type="button"
            onClick={() =>
              openAuthModal(
                lang === 'ar'
                  ? 'سجّل الدخول بحساب Gmail للوصول إلى بوابتك الخاصة.'
                  : 'Sign in with Gmail to access your client portal.',
              )
            }
            className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-bold text-[#F1F5F9] cursor-pointer"
          >
            <LogIn className="h-4 w-4" />
            <span>{lang === 'ar' ? 'تسجيل الدخول بحساب Google' : 'Sign In with Google'}</span>
          </button>
        </div>
      </section>
    );
  }

  return (
    <section className="min-h-[75svh] bg-[#0B1020] py-12 sm:py-16">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8 space-y-8">
        {/* Header */}
        <div className="no-print flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <p className="text-xs font-semibold text-[#22D3EE]">
              {lang === 'ar' ? 'بوابة العميل' : 'Client Portal'}
            </p>
            <h1 className="font-display mt-1 text-3xl font-bold text-[#F1F5F9]">
              {lang === 'ar'
                ? `أهلاً ${user.displayName?.split(' ')[0] || 'بك'} 👋`
                : `Welcome, ${user.displayName?.split(' ')[0] || 'Client'}`}
            </h1>
            <p dir="ltr" className="mt-1 text-xs text-[#94A3B8]">
              {user.email}
            </p>
          </div>
          <div className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
            <button
              type="button"
              onClick={() => triggerBookingModal()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#22D3EE]/40 bg-[#121A33] px-3 text-xs font-semibold text-[#22D3EE] hover:bg-[#1B2547] cursor-pointer sm:px-4"
            >
              <Calendar className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{lang === 'ar' ? 'حجز مكالمة' : 'Book Call'}</span>
            </button>
            <button
              type="button"
              onClick={() => window.print()}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#6366F1]/35 bg-[#121A33] px-3 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer sm:px-4"
            >
              <Printer className="h-3.5 w-3.5 shrink-0" />
              <span className="truncate">{lang === 'ar' ? 'طباعة الملخص' : 'Print Summary'}</span>
            </button>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-[#22D3EE]" />
          </div>
        ) : (
          <div className="print-sheet space-y-8">
            {/* Saved Custom Project Requests (awaiting approval -> unlock payment) */}
            {customRequests.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Sparkles className="h-5 w-5 text-[#22D3EE]" />
                  <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                    {lang === 'ar'
                      ? `طلبات المشاريع والأنظمة المخصصة (${customRequests.length})`
                      : `Custom Project Requests (${customRequests.length})`}
                  </h2>
                </div>

                <div className="space-y-4">
                  {customRequests.map((req) => {
                    const meta =
                      CUSTOM_REQUEST_STATUS_META[req.status] || CUSTOM_REQUEST_STATUS_META.new;
                    const isApproved = req.status === 'approved';
                    const isFixedUnder4k = isUnder4kBudget(req.budgetEstimate, req.addons);
                    const dateText = req.createdAt?.toDate
                      ? req.createdAt.toDate().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')
                      : '';
                    const quotedPrice = (req.approvedAmount || '').trim() || req.budgetEstimate;

                    return (
                      <article
                        key={req.id}
                        className={`theme-card rounded-2xl p-4 sm:p-6 space-y-3.5 ${
                          isApproved ? 'ring-1 ring-emerald-500/50' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-bold text-[#F1F5F9]">
                                {req.projectType}
                              </h3>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.classes}`}
                              >
                                {isApproved ? (
                                  <CheckCircle2 className="h-3 w-3" />
                                ) : (
                                  <Clock className="h-3 w-3" />
                                )}
                                <span>{meta[lang]}</span>
                              </span>
                              {isFixedUnder4k && (
                                <span className="inline-flex items-center gap-1 rounded-full border border-amber-500/40 bg-amber-500/12 px-2.5 py-0.5 text-[11px] font-semibold text-amber-200">
                                  <Lock className="h-3 w-3" />
                                  <span>
                                    {lang === 'ar'
                                      ? 'نطاق ثابت (< 4,000 ج)'
                                      : 'Fixed Scope (< 4,000 EGP)'}
                                  </span>
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#94A3B8]">
                              <span dir="ltr" className="font-mono text-[#22D3EE]">
                                {req.id}
                              </span>
                              {dateText ? ` · ${dateText}` : ''}
                            </p>
                          </div>

                          {quotedPrice && (
                            <div className="text-end">
                              <p className="text-[10px] text-[#94A3B8]">
                                {req.approvedAmount
                                  ? lang === 'ar'
                                    ? 'السعر المعتمد:'
                                    : 'Approved Quote:'
                                  : lang === 'ar'
                                    ? 'الميزانية المختارة:'
                                    : 'Selected Budget:'}
                              </p>
                              <p className="text-base font-extrabold brand-gradient-text tabular-nums">
                                {quotedPrice}
                              </p>
                            </div>
                          )}
                        </div>

                        <p className="rounded-xl border border-[#6366F1]/14 bg-[#0B1020]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#CBD5E1] whitespace-pre-line sm:text-sm">
                          {req.details}
                        </p>

                        {req.adminNote && (
                          <div className="rounded-xl border border-[#22D3EE]/30 bg-[#0D1A32] px-3.5 py-2.5 text-xs leading-relaxed text-[#E0F7FF]">
                            <span className="font-bold text-[#22D3EE]">
                              {lang === 'ar' ? 'ملاحظة الإدارة: ' : 'Team Note: '}
                            </span>
                            <span>{req.adminNote}</span>
                          </div>
                        )}

                        {isApproved ? (
                          <div className="no-print flex flex-wrap items-center gap-2.5 border-t border-emerald-500/25 pt-3.5">
                            <button
                              type="button"
                              onClick={() => setPayingRequest(req)}
                              className="inline-flex h-11 flex-1 items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-bold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/25 hover:opacity-92 cursor-pointer sm:flex-initial"
                            >
                              <CreditCard className="h-4 w-4 shrink-0" />
                              <span>
                                {lang === 'ar' ? 'التوجه للدفع الآن' : 'Proceed to Payment'}
                              </span>
                            </button>
                            <a
                              href={buildSupportWhatsAppUrl(
                                lang === 'ar'
                                  ? `مرحباً، تمت الموافقة على طلبي المخصص "${req.projectType}" رقم ${req.id} وجاهز للدفع.`
                                  : `Hello, my custom request "${req.projectType}" (${req.id}) was approved and I am ready to pay.`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-11 items-center justify-center gap-1.5 rounded-xl bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                            >
                              <WhatsAppIcon className="h-3.5 w-3.5" />
                              <span>{lang === 'ar' ? 'تواصل واتساب' : 'WhatsApp'}</span>
                            </a>
                          </div>
                        ) : req.status === 'new' || req.status === 'contacted' ? (
                          <div className="no-print flex flex-wrap items-center justify-between gap-2.5 border-t border-[#6366F1]/15 pt-3">
                            <div className="flex items-center gap-2 text-xs text-amber-200">
                              <Clock className="h-4 w-4 shrink-0 text-amber-300" />
                              <span>
                                {lang === 'ar'
                                  ? 'طلبك محفوظ وبانتظار موافقتنا — سيظهر زر الدفع هنا فور الموافقة.'
                                  : 'Saved & awaiting our approval — payment unlocks here once approved.'}
                              </span>
                            </div>
                            <a
                              href={buildSupportWhatsAppUrl(
                                lang === 'ar'
                                  ? `مرحباً، أتابع حالة طلبي المخصص "${req.projectType}" رقم ${req.id}.`
                                  : `Hello, checking on my custom request "${req.projectType}" (${req.id}).`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-3.5 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                            >
                              <WhatsAppIcon className="h-3.5 w-3.5" />
                              <span>{lang === 'ar' ? 'تسريع المراجعة واتساب' : 'WhatsApp'}</span>
                            </a>
                          </div>
                        ) : null}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Orders & Invoices */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-[#22D3EE]" />
                <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                  {lang === 'ar'
                    ? `طلبات الدفع والفواتير (${orders.length})`
                    : `Payment Orders & Invoices (${orders.length})`}
                </h2>
              </div>

              {orders.length === 0 ? (
                <div className="theme-card rounded-2xl p-8 text-center space-y-3">
                  <p className="text-sm text-[#94A3B8]">
                    {lang === 'ar'
                      ? 'لا توجد طلبات مسجلة على هذا الحساب حتى الآن.'
                      : 'No package orders are linked to this account yet.'}
                  </p>
                  <Link
                    to="/#custom-project"
                    className="inline-flex h-10 items-center rounded-xl brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9]"
                  >
                    {lang === 'ar' ? 'اطلب مشروعك المخصص' : 'Request Custom Project'}
                  </Link>
                </div>
              ) : (
                <div className="space-y-4">
                  {orders.map((order) => {
                    const meta = STATUS_BADGE[order.status] || STATUS_BADGE.pending;
                    const stageKey: ProjectStage =
                      order.projectStage ||
                      (order.status === 'completed' ? 'delivered' : 'received');
                    const stageIdx = Math.max(
                      0,
                      PROJECT_STAGES.findIndex((s) => s.key === stageKey),
                    );
                    const dateText = order.createdAt?.toDate
                      ? order.createdAt.toDate().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')
                      : '';
                    return (
                      <article
                        key={order.id}
                        className="theme-card rounded-2xl p-4 sm:p-6 space-y-4"
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div>
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-lg font-bold text-[#F1F5F9]">
                                {order.packageName[lang]}
                              </h3>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.cls}`}
                              >
                                {order.status === 'verified' || order.status === 'completed' ? (
                                  <CheckCircle2 className="h-3 w-3" />
                                ) : order.status === 'rejected' ? (
                                  <XCircle className="h-3 w-3" />
                                ) : (
                                  <Clock className="h-3 w-3" />
                                )}
                                <span>{meta[lang]}</span>
                              </span>
                            </div>
                            <p className="mt-1 text-xs text-[#94A3B8]">
                              <span dir="ltr" className="font-mono text-[#22D3EE]">
                                {order.id}
                              </span>
                              {dateText ? ` · ${dateText}` : ''}
                              {order.promoCode ? ` · كوبون: ${order.promoCode}` : ''}
                            </p>
                          </div>

                          <div className="text-end">
                            <p className="text-lg font-extrabold brand-gradient-text tabular-nums">
                              {order.amount || (lang === 'ar' ? 'حسب الاتفاق' : 'Custom')}
                            </p>
                            <p className="text-[11px] text-[#94A3B8]">
                              {order.method === 'instapay'
                                ? 'InstaPay'
                                : order.method === 'etisalat_cash'
                                  ? lang === 'ar'
                                    ? 'اتصالات كاش'
                                    : 'Etisalat Cash'
                                  : lang === 'ar'
                                    ? 'فودافون كاش'
                                    : 'Vodafone Cash'}
                            </p>
                          </div>
                        </div>

                        {(order.status === 'verified' || order.status === 'completed') && (
                          <div className="border-t border-[#6366F1]/18 pt-4 space-y-4">
                            <div>
                              <p className="mb-2.5 text-xs font-semibold text-[#E2E8F0]">
                                {lang === 'ar' ? 'مراحل تنفيذ المشروع:' : 'Project Progress:'}
                              </p>
                              <div className="grid grid-cols-3 gap-2">
                                {PROJECT_STAGES.map((st, idx) => {
                                  const done = idx <= stageIdx;
                                  const isCurrent = idx === stageIdx;
                                  return (
                                    <div key={st.key} className="space-y-1.5">
                                      <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#0B1020]">
                                        <div
                                          className={`h-full rounded-full transition-all ${
                                            done
                                              ? isCurrent
                                                ? 'w-full bg-gradient-to-r from-[#6366F1] to-[#22D3EE]'
                                                : 'w-full bg-emerald-400'
                                              : 'w-0'
                                          }`}
                                        />
                                      </div>
                                      <p
                                        className={`text-center text-[10px] font-medium leading-tight sm:text-xs ${
                                          isCurrent
                                            ? 'text-[#22D3EE]'
                                            : done
                                              ? 'text-emerald-300'
                                              : 'text-[#64748B]'
                                        }`}
                                      >
                                        {st[lang]}
                                      </p>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>

                            {(() => {
                              const isDelivered =
                                stageKey === 'delivered' || order.status === 'completed';
                              const startMs =
                                (isDelivered
                                  ? order.updatedAt?.toMillis?.() ?? order.createdAt?.toMillis?.()
                                  : order.createdAt?.toMillis?.()) ?? Date.now();
                              const supportWin = getPackageSupportWindow(order.packageId, startMs);

                              if (!isDelivered) {
                                return (
                                  <div className="flex items-center gap-2 rounded-xl border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-3 py-2 text-xs text-[#E0F2FE]">
                                    <ShieldCheck className="h-4 w-4 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                                    <span>
                                      {lang === 'ar'
                                        ? `يشمل دعم فني للباقة لمدة ${supportWin.totalDays} يوماً يبدأ بعد التسليم`
                                        : `Includes ${supportWin.totalDays} days of package support starting upon delivery`}
                                    </span>
                                  </div>
                                );
                              }

                              return (
                                <div className="space-y-3">
                                  {(order.deliveryUrl || order.deliveryNotes) && (
                                    <div className="space-y-2.5 rounded-xl border border-[#22D3EE]/35 bg-gradient-to-br from-[#0F2438] to-[#121A33] p-4">
                                      <div className="flex flex-wrap items-center justify-between gap-2">
                                        <p className="text-xs font-bold text-[#F1F5F9]">
                                          {lang === 'ar' ? 'ملفات ورابط التسليم النهائي' : 'Final Delivery Details'}
                                        </p>
                                        {order.deliveryUrl && (
                                          <a
                                            href={order.deliveryUrl}
                                            target="_blank"
                                            rel="noopener noreferrer"
                                            className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#22D3EE] px-3 text-xs font-bold text-[#06121C] transition-opacity hover:opacity-90"
                                          >
                                            <span>{lang === 'ar' ? 'زيارة الموقع النهائي' : 'Open Live Site'}</span>
                                            <ExternalLink className="h-3.5 w-3.5" />
                                          </a>
                                        )}
                                      </div>
                                      {order.deliveryNotes && (
                                        <p className="whitespace-pre-line text-xs leading-relaxed text-[#CBD5E1]">
                                          {order.deliveryNotes}
                                        </p>
                                      )}
                                    </div>
                                  )}

                                  {supportWin.isExpired ? (
                                    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-500/40 bg-amber-500/12 px-3 py-2.5 text-xs text-amber-200">
                                      <div className="flex items-center gap-2">
                                        <Lock className="h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                                        <span>
                                          {lang === 'ar'
                                            ? `انتهت مدة الدعم الفني المجاني للباقة (${supportWin.totalDays} يوماً)`
                                            : `Free package support window expired (${supportWin.totalDays} days)`}
                                        </span>
                                      </div>
                                      <a
                                        href={buildSupportWhatsAppUrl(
                                          lang === 'ar'
                                            ? `مرحباً، انتهت مدة الدعم الفني لباقة "${order.packageName.ar}" (رقم الطلب: ${order.id}) وأرغب في تجديد الدعم.`
                                            : `Hello, my support window for "${order.packageName.en}" (#${order.id}) has expired and I'd like to renew support.`,
                                        )}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#25D366] px-2.5 text-[11px] font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                                      >
                                        <WhatsAppIcon className="h-3 w-3" />
                                        <span>{lang === 'ar' ? 'تجديد الدعم' : 'Renew'}</span>
                                      </a>
                                    </div>
                                  ) : (
                                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-2 text-xs text-emerald-200">
                                      <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                                      <span>
                                        {lang === 'ar'
                                          ? `الدعم الفني للباقة متاح — متبقي ${supportWin.remainingDays} يوم (من أصل ${supportWin.totalDays} يوم)`
                                          : `Package support active — ${supportWin.remainingDays} of ${supportWin.totalDays} days remaining`}
                                      </span>
                                    </div>
                                  )}

                                  <div className="no-print flex flex-wrap items-center justify-between gap-2 rounded-xl border border-[#6366F1]/25 bg-[#0B1020]/70 px-3.5 py-2.5">
                                    <div className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                                      <Wrench className="h-4 w-4 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                                      <span>
                                        {lang === 'ar'
                                          ? 'هل تحتاج تعديلاً أو إضافة ميزة جديدة أو باقة صيانة شهرية لهذا المشروع؟'
                                          : 'Need an update, new feature, or monthly maintenance plan for this project?'}
                                      </span>
                                    </div>
                                    <button
                                      type="button"
                                      onClick={() =>
                                        setMaintTarget({
                                          orderId: order.id,
                                          projectName: order.packageName[lang],
                                          clientName: order.clientName || user.displayName || '',
                                          clientPhone: order.clientPhone || '',
                                        })
                                      }
                                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#22D3EE]/40 bg-[#121A33] px-3.5 text-xs font-semibold text-[#22D3EE] transition-colors hover:bg-[#22D3EE] hover:text-[#0B1020] cursor-pointer"
                                    >
                                      <Wrench className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                                      <span>
                                        {lang === 'ar' ? 'طلب صيانة أو إضافة ميزة' : 'Request Maintenance / Feature'}
                                      </span>
                                    </button>
                                  </div>

                                  {(() => {
                                    const existingRev = submittedReviews[order.id];
                                    if (existingRev) {
                                      return (
                                        <div className="flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-emerald-500/10 px-3.5 py-2.5 text-xs text-emerald-200">
                                          <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                                          <span>
                                            {existingRev.published
                                              ? lang === 'ar'
                                                ? 'شكراً لك! تم نشر تقييمك في قسم آراء العملاء.'
                                                : 'Thank you! Your review is live on our homepage.'
                                              : lang === 'ar'
                                                ? 'شكراً لتقييمك! تم استلام رأيك وسيُعرض بعد المراجعة.'
                                                : 'Thank you! Your review was received and awaits approval.'}
                                          </span>
                                        </div>
                                      );
                                    }

                                    const draft = reviewDrafts[order.id] || {
                                      rating: 5,
                                      business: '',
                                      quote: '',
                                    };
                                    const isSubmittingRev = reviewBusyId === order.id;

                                    return (
                                      <div className="no-print space-y-3 rounded-xl border border-amber-400/30 bg-[#0B1020]/85 p-4">
                                        <div className="flex flex-wrap items-center justify-between gap-2">
                                          <p className="text-xs font-bold text-[#F1F5F9]">
                                            {lang === 'ar'
                                              ? 'ما رأيك في تجربتك معنا؟ قيّم مشروعك!'
                                              : 'How was your experience? Rate your project!'}
                                          </p>
                                          <div className="flex items-center gap-0.5">
                                            {[1, 2, 3, 4, 5].map((star) => (
                                              <button
                                                key={star}
                                                type="button"
                                                onClick={() =>
                                                  setReviewDrafts((prev) => ({
                                                    ...prev,
                                                    [order.id]: {...draft, rating: star},
                                                  }))
                                                }
                                                aria-label={`${star} stars`}
                                                className="p-0.5 cursor-pointer"
                                              >
                                                <Star
                                                  className={`h-5 w-5 transition-colors ${
                                                    star <= draft.rating
                                                      ? 'fill-amber-400 text-amber-400'
                                                      : 'text-[#334155] hover:text-amber-300'
                                                  }`}
                                                />
                                              </button>
                                            ))}
                                          </div>
                                        </div>

                                        <input
                                          type="text"
                                          maxLength={120}
                                          value={draft.business}
                                          onChange={(e) =>
                                            setReviewDrafts((prev) => ({
                                              ...prev,
                                              [order.id]: {...draft, business: e.target.value},
                                            }))
                                          }
                                          placeholder={
                                            lang === 'ar'
                                              ? 'اسم مشروعك أو مجالك (اختياري)'
                                              : 'Your business or role (optional)'
                                          }
                                          className="w-full rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 py-2 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                                        />

                                        <textarea
                                          rows={2}
                                          maxLength={600}
                                          value={draft.quote}
                                          onChange={(e) =>
                                            setReviewDrafts((prev) => ({
                                              ...prev,
                                              [order.id]: {...draft, quote: e.target.value},
                                            }))
                                          }
                                          placeholder={
                                            lang === 'ar'
                                              ? 'اكتب رأيك بصراحة عن التصميم والسرعة والتعامل...'
                                              : 'Share your honest feedback about the project...'
                                          }
                                          className="w-full rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 py-2 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                                        />

                                        {reviewError[order.id] && (
                                          <p className="text-[11px] text-red-300">
                                            {reviewError[order.id]}
                                          </p>
                                        )}

                                        <button
                                          type="button"
                                          disabled={isSubmittingRev}
                                          onClick={() => void handleReviewSubmit(order)}
                                          className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg brand-gradient-bg px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                                        >
                                          {isSubmittingRev ? (
                                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                          ) : (
                                            <Send className="h-3.5 w-3.5" />
                                          )}
                                          <span>{lang === 'ar' ? 'إرسال التقييم' : 'Submit Review'}</span>
                                        </button>
                                      </div>
                                    );
                                  })()}
                                </div>
                              );
                            })()}
                          </div>
                        )}

                        <div className="no-print flex flex-wrap gap-2 border-t border-[#6366F1]/15 pt-3">
                          <a
                            href={buildSupportWhatsAppUrl(
                              lang === 'ar'
                                ? `مرحباً، أتابع طلب باقة "${order.packageName.ar}" رقم ${order.id}.`
                                : `Hello, following up on my "${order.packageName.en}" order #${order.id}.`,
                            )}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors sm:h-9 sm:w-auto"
                          >
                            <WhatsAppIcon className="h-3.5 w-3.5" />
                            <span>{lang === 'ar' ? 'تواصل بخصوص الطلب' : 'Message on WhatsApp'}</span>
                          </a>
                        </div>
                      </article>
                    );
                  })}
                </div>
              )}
            </div>

            {/* Maintenance & Add-Feature Requests */}
            {maintenanceRequests.length > 0 && (
              <div className="space-y-4">
                <div className="flex items-center gap-2">
                  <Wrench className="h-5 w-5 text-[#22D3EE]" aria-hidden="true" />
                  <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                    {lang === 'ar'
                      ? `طلبات الصيانة والتعديلات (${maintenanceRequests.length})`
                      : `Maintenance & Feature Requests (${maintenanceRequests.length})`}
                  </h2>
                </div>

                <div className="space-y-4">
                  {maintenanceRequests.map((mReq) => {
                    const stMeta =
                      MAINTENANCE_STATUS_META[mReq.status] || MAINTENANCE_STATUS_META.new;
                    const typeMeta =
                      MAINTENANCE_TYPE_META[mReq.requestType] || MAINTENANCE_TYPE_META.modification;
                    const isApproved = mReq.status === 'approved';
                    const dateText = mReq.createdAt?.toDate
                      ? mReq.createdAt.toDate().toLocaleDateString(lang === 'ar' ? 'ar-EG' : 'en-US')
                      : '';
                    return (
                      <article
                        key={mReq.id}
                        className={`theme-card rounded-2xl p-4 sm:p-5 space-y-3 ${
                          isApproved ? 'ring-1 ring-emerald-500/45' : ''
                        }`}
                      >
                        <div className="flex flex-wrap items-start justify-between gap-3">
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <h3 className="text-base font-bold text-[#F1F5F9]">{mReq.title}</h3>
                              <span
                                className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${stMeta.classes}`}
                              >
                                <span>{stMeta[lang]}</span>
                              </span>
                              <span className="rounded-md border border-[#6366F1]/25 bg-[#0B1020] px-2 py-0.5 text-[11px] text-[#CBD5E1]">
                                {typeMeta[lang]}
                              </span>
                              {mReq.urgency === 'urgent' && (
                                <span className="rounded-md border border-red-500/35 bg-red-950/30 px-2 py-0.5 text-[11px] font-semibold text-red-300">
                                  {lang === 'ar' ? 'عاجل' : 'Urgent'}
                                </span>
                              )}
                            </div>
                            <p className="text-xs text-[#94A3B8]">
                              <span dir="ltr" className="font-mono text-[#22D3EE]">
                                {mReq.id}
                              </span>
                              {' · '}
                              <span>{mReq.projectName}</span>
                              {dateText ? ` · ${dateText}` : ''}
                            </p>
                          </div>

                          {mReq.quotedAmount && (
                            <div className="text-end">
                              <p className="text-[10px] text-[#94A3B8]">
                                {lang === 'ar' ? 'التكلفة المعتمدة:' : 'Approved Quote:'}
                              </p>
                              <p className="text-base font-extrabold brand-gradient-text tabular-nums">
                                {mReq.quotedAmount}
                              </p>
                            </div>
                          )}
                        </div>

                        <p className="rounded-xl border border-[#6366F1]/14 bg-[#0B1020]/70 px-3.5 py-2.5 text-xs leading-relaxed text-[#CBD5E1] whitespace-pre-line">
                          {mReq.details}
                        </p>

                        {mReq.adminNote && (
                          <div className="rounded-xl border border-[#22D3EE]/30 bg-[#0D1A32] px-3.5 py-2.5 text-xs leading-relaxed text-[#E0F7FF]">
                            <span className="font-bold text-[#22D3EE]">
                              {lang === 'ar' ? 'ملاحظة الإدارة: ' : 'Team Note: '}
                            </span>
                            <span>{mReq.adminNote}</span>
                          </div>
                        )}

                        {isApproved && (
                          <div className="no-print flex flex-wrap items-center gap-2.5 border-t border-emerald-500/25 pt-3">
                            <button
                              type="button"
                              onClick={() => setPayingMaintenance(mReq)}
                              className="inline-flex h-10 items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-xs font-bold text-[#F1F5F9] hover:opacity-92 cursor-pointer"
                            >
                              <CreditCard className="h-4 w-4 shrink-0" />
                              <span>
                                {lang === 'ar' ? 'التوجه للدفع الآن' : 'Proceed to Payment'}
                              </span>
                            </button>
                            <a
                              href={buildSupportWhatsAppUrl(
                                lang === 'ar'
                                  ? `مرحباً، تمت الموافقة على طلب الصيانة "${mReq.title}" رقم ${mReq.id}.`
                                  : `Hello, my maintenance request "${mReq.title}" (${mReq.id}) was approved.`,
                              )}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                            >
                              <WhatsAppIcon className="h-3.5 w-3.5" />
                              <span>{lang === 'ar' ? 'واتساب' : 'WhatsApp'}</span>
                            </a>
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </div>
            )}

            {/* Referral Program & Rewards */}
            <div className="no-print space-y-4">
              <div className="flex items-center gap-2">
                <Gift className="h-5 w-5 text-emerald-400" aria-hidden="true" />
                <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                  {lang === 'ar' ? 'برنامج الترشيح ومكافآتك' : 'Referral Program & Rewards'}
                </h2>
              </div>

              <div className="theme-card rounded-2xl p-5 sm:p-6 space-y-5">
                <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:justify-between">
                  <div className="space-y-1 max-w-xl">
                    <h3 className="text-base font-bold text-[#F1F5F9]">
                      {lang === 'ar'
                        ? 'رشّحنا لصاحب مشروع واحصل على كود خصم على صيانة أو تطوير جديد'
                        : 'Refer a new client and earn a discount coupon for your next upgrade'}
                    </h3>
                    <p className="text-xs leading-relaxed text-[#94A3B8]">
                      {lang === 'ar'
                        ? 'شارك رابطك الشخصي أو كودك مع أي صديق. فور إتمام طلبه ومراجعته يصلك تلقائياً كود خصم خاص بك داخل إشعاراتك وهنا.'
                        : 'Share your personal link or code with friends. Once their order is verified, you receive a single-use discount coupon right here and via notifications.'}
                    </p>
                  </div>

                  {referralLoading ? (
                    <Loader2 className="h-5 w-5 animate-spin text-[#22D3EE]" />
                  ) : referralCode ? (
                    <div className="flex flex-wrap items-center gap-2">
                      <div className="flex h-11 items-center gap-2 rounded-xl border border-[#22D3EE]/35 bg-[#0B1020] px-4">
                        <span className="text-[11px] text-[#94A3B8]">
                          {lang === 'ar' ? 'كودك:' : 'Code:'}
                        </span>
                        <span dir="ltr" className="font-mono text-sm font-bold text-[#22D3EE]">
                          {referralCode.code}
                        </span>
                      </div>
                      <button
                        type="button"
                        onClick={() => void handleCopyText('ref-code', referralCode.code)}
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#6366F1]/30 bg-[#121A33] px-3.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer"
                      >
                        {copiedKey === 'ref-code' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === 'ref-code' ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : (lang === 'ar' ? 'نسخ الكود' : 'Copy Code')}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() =>
                          void handleCopyText('ref-link', buildReferralShareUrl(referralCode.code))
                        }
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl border border-[#22D3EE]/35 bg-[#121A33] px-3.5 text-xs font-semibold text-[#22D3EE] hover:bg-[#1B2547] cursor-pointer"
                      >
                        {copiedKey === 'ref-link' ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span>{copiedKey === 'ref-link' ? (lang === 'ar' ? 'تم النسخ' : 'Copied') : (lang === 'ar' ? 'نسخ الرابط' : 'Copy Link')}</span>
                      </button>
                      <a
                        href={`https://wa.me/?text=${encodeURIComponent(
                          lang === 'ar'
                            ? `بأنصحك تتعامل مع محمد رامي لتنفيذ موقعك أو نظامك — استخدم رابط الترشيح الخاص بي: ${buildReferralShareUrl(referralCode.code)} (كود: ${referralCode.code})`
                            : `I recommend Mohamed Rami for your website or web app — use my referral link: ${buildReferralShareUrl(referralCode.code)} (Code: ${referralCode.code})`,
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 items-center gap-1.5 rounded-xl bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'مشاركة واتساب' : 'Share'}</span>
                      </a>
                    </div>
                  ) : null}
                </div>

                {/* Stats Row */}
                <div className="grid grid-cols-3 gap-3 border-t border-[#6366F1]/15 pt-4">
                  <div className="rounded-xl border border-[#6366F1]/18 bg-[#0B1020]/65 px-3 py-2.5 text-center">
                    <p className="text-lg font-extrabold text-[#F1F5F9] tabular-nums">
                      {referrals.length}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {lang === 'ar' ? 'إجمالي الترشيحات' : 'Total Referrals'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-500/22 bg-[#0B1020]/65 px-3 py-2.5 text-center">
                    <p className="text-lg font-extrabold text-amber-300 tabular-nums">
                      {referrals.filter((r) => r.status === 'pending').length}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {lang === 'ar' ? 'قيد المراجعة' : 'Pending'}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-500/22 bg-[#0B1020]/65 px-3 py-2.5 text-center">
                    <p className="text-lg font-extrabold text-emerald-300 tabular-nums">
                      {referrals.filter((r) => r.status === 'rewarded').length}
                    </p>
                    <p className="text-[11px] text-[#94A3B8]">
                      {lang === 'ar' ? 'مكافآت مكتسبة' : 'Rewards Earned'}
                    </p>
                  </div>
                </div>

                {/* Earned Coupons List */}
                {referrals.some((r) => r.status === 'rewarded' && r.rewardPromoCode) && (
                  <div className="space-y-2 border-t border-[#6366F1]/15 pt-4">
                    <p className="text-xs font-bold text-[#F1F5F9]">
                      {lang === 'ar' ? 'أكواد الخصم المكتسبة لك:' : 'Your Earned Discount Coupons:'}
                    </p>
                    <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                      {referrals
                        .filter((r) => r.status === 'rewarded' && r.rewardPromoCode)
                        .map((ref) => (
                          <div
                            key={ref.id}
                            className="flex items-center justify-between gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3.5 py-2.5"
                          >
                            <div className="min-w-0">
                              <p dir="ltr" className="font-mono text-sm font-bold text-emerald-300">
                                {ref.rewardPromoCode}
                              </p>
                              <p className="text-[11px] text-emerald-100/80">
                                {lang === 'ar'
                                  ? `خصم ${ref.rewardPercent}% · ترشيح ${ref.referredName}`
                                  : `${ref.rewardPercent}% off · Referred ${ref.referredName}`}
                              </p>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                void handleCopyText(`coupon-${ref.id}`, ref.rewardPromoCode)
                              }
                              className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-emerald-400/40 bg-[#0B1020] px-2.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                            >
                              {copiedKey === `coupon-${ref.id}` ? (
                                <Check className="h-3 w-3" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>
                                {copiedKey === `coupon-${ref.id}`
                                  ? lang === 'ar'
                                    ? 'نُسخ'
                                    : 'Copied'
                                  : lang === 'ar'
                                    ? 'نسخ'
                                    : 'Copy'}
                              </span>
                            </button>
                          </div>
                        ))}
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Booked Consultation Calls */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Calendar className="h-5 w-5 text-[#818CF8]" />
                <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                  {lang === 'ar'
                    ? `مواعيد المكالمات المحجوزة (${bookings.length})`
                    : `Scheduled Calls (${bookings.length})`}
                </h2>
              </div>

              {bookings.length === 0 ? (
                <div className="theme-card rounded-2xl p-6 text-center text-sm text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'لم تحجز أي مكالمة استشارية بعد.'
                    : 'No consultation calls scheduled yet.'}
                </div>
              ) : (
                <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                  {bookings.map((bk) => {
                    const st = BOOKING_STATUS_META[bk.status] || BOOKING_STATUS_META.pending;
                    return (
                      <div key={bk.id} className="theme-card rounded-2xl p-5 space-y-2">
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-sm font-bold text-[#F1F5F9]">
                            {BOOKING_TOPIC_LABELS[bk.topic][lang]}
                          </span>
                          <span
                            className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${st.className}`}
                          >
                            {st[lang]}
                          </span>
                        </div>
                        <p dir="ltr" className="text-xs font-mono text-[#22D3EE]">
                          {bk.date} · {bk.timeSlot}
                        </p>
                        {bk.notes && (
                          <p className="text-xs text-[#94A3B8]">{bk.notes}</p>
                        )}
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          </div>
        )}
      </div>
      {payingRequest && (() => {
        const rawQuote = (payingRequest.approvedAmount || '').trim() || payingRequest.budgetEstimate;
        const parsedNum = parseSingleBudgetNumber(rawQuote, true);
        const formattedPrice = parsedNum
          ? `${Math.round(parsedNum).toLocaleString('en-US')} ج.م`
          : rawQuote;
        const pkg: PackageItem = {
          id: `custom-${payingRequest.id}`,
          name: {ar: payingRequest.projectType, en: payingRequest.projectType},
          summary: {
            ar: payingRequest.details.slice(0, 140),
            en: payingRequest.details.slice(0, 140),
          },
          showPrice: Boolean(formattedPrice),
          price: formattedPrice ? {ar: formattedPrice, en: formattedPrice} : {ar: '', en: ''},
          features: {ar: [], en: []},
        };
        const notes = [
          `رقم الطلب المعتمد: ${payingRequest.id}`,
          `النوع: ${payingRequest.projectType}`,
          payingRequest.budgetEstimate ? `الميزانية: ${payingRequest.budgetEstimate}` : '',
          payingRequest.adminNote ? `ملاحظة الإدارة: ${payingRequest.adminNote}` : '',
        ]
          .filter(Boolean)
          .join('\n')
          .slice(0, 440);

        return (
          <PaymentModal
            pkg={pkg}
            fixedScopeUnder4k={isUnder4kBudget(payingRequest.budgetEstimate, payingRequest.addons)}
            initialClientName={payingRequest.name}
            initialClientPhone={payingRequest.phone}
            initialNotes={notes}
            onClose={() => setPayingRequest(null)}
          />
        );
      })()}

      {maintTarget && (
        <MaintenanceRequestModal
          orderId={maintTarget.orderId}
          projectName={maintTarget.projectName}
          clientName={maintTarget.clientName}
          clientPhone={maintTarget.clientPhone}
          onClose={() => setMaintTarget(null)}
        />
      )}

      {payingMaintenance && (() => {
        const rawQuote = (payingMaintenance.quotedAmount || '').trim();
        const parsedNum = parseSingleBudgetNumber(rawQuote, true);
        const formattedPrice = parsedNum
          ? `${Math.round(parsedNum).toLocaleString('en-US')} ج.م`
          : rawQuote;
        const typeLabel =
          MAINTENANCE_TYPE_META[payingMaintenance.requestType]?.[lang] || payingMaintenance.requestType;
        const pkg: PackageItem = {
          id: `maint-${payingMaintenance.id}`,
          name: {
            ar: `${typeLabel}: ${payingMaintenance.title}`,
            en: `${typeLabel}: ${payingMaintenance.title}`,
          },
          summary: {
            ar: `${payingMaintenance.projectName} — ${payingMaintenance.details.slice(0, 120)}`,
            en: `${payingMaintenance.projectName} — ${payingMaintenance.details.slice(0, 120)}`,
          },
          showPrice: Boolean(formattedPrice),
          price: formattedPrice ? {ar: formattedPrice, en: formattedPrice} : {ar: '', en: ''},
          features: {ar: [], en: []},
        };
        const notes = [
          `رقم طلب الصيانة: ${payingMaintenance.id}`,
          `المشروع الأصلي: ${payingMaintenance.projectName} (${payingMaintenance.orderId})`,
          `النوع: ${typeLabel}`,
          payingMaintenance.adminNote ? `ملاحظة الإدارة: ${payingMaintenance.adminNote}` : '',
        ]
          .filter(Boolean)
          .join('\n')
          .slice(0, 440);

        return (
          <PaymentModal
            pkg={pkg}
            initialClientName={payingMaintenance.clientName}
            initialClientPhone={payingMaintenance.clientPhone}
            initialNotes={notes}
            onClose={() => setPayingMaintenance(null)}
          />
        );
      })()}
    </section>
  );
};

export default ClientPortalPage;
