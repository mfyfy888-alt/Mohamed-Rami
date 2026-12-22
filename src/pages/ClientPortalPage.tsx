import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {
  Calendar,
  CheckCircle2,
  Clock,
  FileDown,
  Loader2,
  LogIn,
  Package,
  Printer,
  ShieldCheck,
  XCircle,
} from 'lucide-react';
import {SITE_CONFIG} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {useSiteData} from '../context/SiteDataContext';
import {useSEO} from '../hooks/useSEO';
import {
  fetchClientPaymentRequests,
  type PaymentRequestDoc,
  type ProjectStage,
} from '../lib/paymentService';
import {
  BOOKING_STATUS_META,
  BOOKING_TOPIC_LABELS,
  fetchClientBookings,
  type BookingDoc,
} from '../lib/bookingsService';
import {triggerBookingModal} from '../components/CommandPalette';
import {WhatsAppIcon} from '../components/SocialIcons';

const PROJECT_STAGES: Array<{key: ProjectStage; ar: string; en: string}> = [
  {key: 'received', ar: 'تم الاستلام', en: 'Received'},
  {key: 'design', ar: 'جاري التصميم', en: 'Design'},
  {key: 'development', ar: 'جاري البرمجة', en: 'Development'},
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
  const {buildDynamicWhatsAppUrl} = useSiteData();

  const [orders, setOrders] = useState<PaymentRequestDoc[]>([]);
  const [bookings, setBookings] = useState<BookingDoc[]>([]);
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
      setBookings([]);
      return;
    }
    let active = true;
    setLoading(true);
    Promise.all([
      fetchClientPaymentRequests(user.uid).catch(() => [] as PaymentRequestDoc[]),
      fetchClientBookings(user.uid).catch(() => [] as BookingDoc[]),
    ])
      .then(([ordList, bkList]) => {
        if (!active) return;
        setOrders(ordList);
        setBookings(bkList);
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [user]);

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
            <Link
              to="/resume"
              className="col-span-2 inline-flex h-10 items-center justify-center gap-2 rounded-xl border border-[#6366F1]/35 bg-[#121A33] px-4 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] sm:col-span-1"
            >
              <FileDown className="h-3.5 w-3.5 shrink-0" />
              <span>{lang === 'ar' ? 'الملف التعريفي PDF' : 'Portfolio PDF'}</span>
            </Link>
          </div>
        </div>

        {loading ? (
          <div className="flex justify-center py-20">
            <Loader2 className="h-7 w-7 animate-spin text-[#22D3EE]" />
          </div>
        ) : (
          <div className="print-sheet space-y-8">
            {/* Orders & Invoices */}
            <div className="space-y-4">
              <div className="flex items-center gap-2">
                <Package className="h-5 w-5 text-[#22D3EE]" />
                <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
                  {lang === 'ar'
                    ? `طلبات الباقات والفواتير (${orders.length})`
                    : `Package Orders & Invoices (${orders.length})`}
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
                    to="/#packages"
                    className="inline-flex h-10 items-center rounded-xl brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9]"
                  >
                    {lang === 'ar' ? 'تصفح الباقات' : 'Browse Packages'}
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
                                : lang === 'ar'
                                  ? 'فودافون كاش'
                                  : 'Vodafone Cash'}
                            </p>
                          </div>
                        </div>

                        {(order.status === 'verified' || order.status === 'completed') && (
                          <div className="border-t border-[#6366F1]/18 pt-4">
                            <p className="mb-2.5 text-xs font-semibold text-[#E2E8F0]">
                              {lang === 'ar' ? 'مراحل تنفيذ المشروع:' : 'Project Progress:'}
                            </p>
                            <div className="grid grid-cols-4 gap-1.5 sm:gap-2">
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
                        )}

                        <div className="no-print flex flex-wrap gap-2 border-t border-[#6366F1]/15 pt-3">
                          <a
                            href={buildDynamicWhatsAppUrl(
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
    </section>
  );
};

export default ClientPortalPage;
