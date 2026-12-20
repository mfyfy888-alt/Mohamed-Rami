import React, {useEffect, useMemo, useState} from 'react';
import {useSearchParams} from 'react-router-dom';
import {Check, CheckCircle2, Clock, CreditCard, HelpCircle, Loader2, Search, XCircle} from 'lucide-react';
import {UI_TEXT, type PackageItem} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {useSiteData} from '../../context/SiteDataContext';
import {
  fetchPaymentStatusById,
  getSavedOrderIds,
  saveOrderIdLocal,
  subscribePaymentStatus,
  type PaymentMethod,
  type PaymentStatusDoc,
} from '../../lib/paymentService';
import {WhatsAppIcon} from '../SocialIcons';
import {PaymentModal} from '../PaymentModal';
import {PaymentGuideModal} from '../PaymentGuideModal';
import {Reveal} from '../Reveal';

const METHOD_LABELS: Record<PaymentMethod, {ar: string; en: string}> = {
  vodafone_cash: {ar: 'فودافون كاش', en: 'Vodafone Cash'},
  instapay: {ar: 'إنستاباي', en: 'InstaPay'},
  paypal: {ar: 'باي بال', en: 'PayPal'},
};

export const PackagesSection: React.FC = () => {
  const {lang} = useLanguage();
  const {settings, paymentSettings, buildDynamicWhatsAppUrl} = useSiteData();
  const [searchParams] = useSearchParams();
  const [selectedPkg, setSelectedPkg] = useState<PackageItem | null>(null);
  const [guideOpen, setGuideOpen] = useState(false);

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

  // Sync URL ?order= changes (e.g. clicking link from WhatsApp)
  useEffect(() => {
    const urlOrder = searchParams.get('order')?.trim() || '';
    if (urlOrder && /^[a-zA-Z0-9_\-]+$/.test(urlOrder)) {
      saveOrderIdLocal(urlOrder);
      setTrackedIds((prev) => Array.from(new Set([urlOrder, ...prev])).slice(0, 3));
    }
  }, [searchParams]);

  // Live Firestore subscriptions for tracked order IDs
  useEffect(() => {
    if (trackedIds.length === 0) return;
    const unsubscribers = trackedIds.map((id) =>
      subscribePaymentStatus(id, (docData) => {
        setStatusesMap((prev) => {
          if (!docData) {
            if (!(id in prev)) return prev;
            const copy = {...prev};
            delete copy[id];
            return copy;
          }
          return {...prev, [id]: docData};
        });
      }),
    );
    return () => {
      unsubscribers.forEach((unsub) => unsub());
    };
  }, [trackedIds]);

  const trackedOrders = useMemo(
    () =>
      trackedIds
        .map((id) => statusesMap[id])
        .filter((item): item is PaymentStatusDoc => Boolean(item)),
    [trackedIds, statusesMap],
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

  const handleTrackLookup = async (e: React.FormEvent) => {
    e.preventDefault();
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
  if (paymentSettings.instapayEnabled) {
    enabledMethodNames.push(lang === 'ar' ? 'إنستاباي' : 'InstaPay');
  }
  if (paymentSettings.paypalEnabled) {
    enabledMethodNames.push(lang === 'ar' ? 'باي بال' : 'PayPal');
  }

  return (
    <section id="packages" className="scroll-mt-20 border-t border-[#6366F1]/12 bg-[#0B1020] py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-4 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {UI_TEXT.packages.sectionTitle[lang]}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
                {UI_TEXT.packages.sectionSubtitle[lang]}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2 self-start md:self-auto">
              <button
                type="button"
                onClick={() => setGuideOpen(true)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
              >
                <HelpCircle className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'طريقة الدفع' : 'How to Pay'}</span>
              </button>
              <button
                type="button"
                onClick={() => setLookupOpen((v) => !v)}
                className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3.5 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
              >
                <Search className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'متابعة حالة طلب' : 'Track Order Status'}</span>
              </button>
            </div>
          </div>
        </Reveal>

        {/* Manual order ID lookup */}
        {lookupOpen && (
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
              className="h-10 flex-1 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none"
            />
            <button
              type="submit"
              disabled={lookupBusy}
              className="inline-flex h-10 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
            >
              {lookupBusy && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
              <span>{lang === 'ar' ? 'عرض الحالة' : 'Check Status'}</span>
            </button>
            {lookupError && (
              <p className="text-xs text-red-400 sm:ms-2">{lookupError}</p>
            )}
          </form>
        )}

        {/* Live status banner for the client's most recent tracked order */}
        {trackedOrders.length > 0 && (
          <div className="mt-6 space-y-2.5">
            {trackedOrders.slice(0, 1).map((order) => {
              const isVerified = order.status === 'verified';
              const isRejected = order.status === 'rejected';
              const isCompleted = order.status === 'completed';
              return (
                <div
                  key={order.id}
                  className={`flex flex-col gap-3 rounded-xl border px-5 py-4 sm:flex-row sm:items-center sm:justify-between ${
                    isVerified
                      ? 'border-emerald-500/50 bg-emerald-500/10'
                      : isCompleted
                        ? 'border-[#6366F1]/45 bg-[#6366F1]/10'
                        : isRejected
                          ? 'border-red-500/40 bg-red-950/30'
                          : 'border-amber-500/35 bg-amber-500/10'
                  }`}
                >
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
                      className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors whitespace-nowrap"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'ابدأ المشروع عبر واتساب' : 'Start via WhatsApp'}</span>
                    </a>
                  )}
                </div>
              );
            })}
          </div>
        )}

        <div className="mt-10 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
          {settings.packages.map((pkg, index) => {
            const msg = UI_TEXT.packages.quoteWhatsappMsg[lang].replace(
              '{pkg}',
              pkg.name[lang],
            );
            const whatsappUrl = buildDynamicWhatsAppUrl(msg);
            const hasVisiblePrice = pkg.showPrice && pkg.price?.[lang]?.trim();
            const pkgOrder = latestByPackage[pkg.id];
            const isPkgActive = pkgOrder?.status === 'verified';
            const isPkgPending = pkgOrder?.status === 'pending';

            return (
              <Reveal key={pkg.id} delay={index * 0.07} className="flex">
                <div
                  className={`flex w-full flex-col justify-between rounded-2xl p-7 transition-colors ${
                    isPkgActive
                      ? 'border border-emerald-500/60 bg-[#12262E] shadow-[0_18px_50px_-24px_rgba(16,185,129,0.32)]'
                      : pkg.recommended
                        ? 'border border-[#6366F1]/60 bg-[#151E3B] shadow-[0_18px_50px_-24px_rgba(99,102,241,0.32)]'
                        : 'theme-card'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-2xl font-bold text-[#F1F5F9]">
                        {pkg.name[lang]}
                      </h3>
                      {isPkgActive ? (
                        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400 whitespace-nowrap">
                          <CheckCircle2 className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'مفعّلة' : 'Active'}</span>
                        </span>
                      ) : isPkgPending ? (
                        <span className="text-xs font-semibold text-amber-300 whitespace-nowrap">
                          {lang === 'ar' ? 'قيد المراجعة' : 'Pending'}
                        </span>
                      ) : pkg.recommended ? (
                        <span className="text-xs font-semibold text-[#818CF8] whitespace-nowrap">
                          {UI_TEXT.packages.recommendedLabel[lang]}
                        </span>
                      ) : null}
                    </div>

                    <p className="mt-3 text-sm leading-relaxed text-[#94A3B8]">
                      {pkg.summary[lang]}
                    </p>

                    {hasVisiblePrice && (
                      <p className="mt-5 text-2xl font-bold brand-gradient-text tabular-nums">
                        {pkg.price?.[lang]}
                      </p>
                    )}

                    <div className="theme-divider my-6" />

                    <ul className="space-y-3">
                      {pkg.features[lang].map((feature, i) => (
                        <li key={i} className="flex items-start gap-2.5 text-sm text-[#E2E8F0]">
                          <Check
                            className={`mt-0.5 h-4 w-4 shrink-0 ${
                              isPkgActive ? 'text-emerald-400' : 'text-[#6366F1]'
                            }`}
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <div className="mt-8 space-y-2.5">
                    {isPkgActive && pkgOrder ? (
                      <a
                        href={buildDynamicWhatsAppUrl(
                          lang === 'ar'
                            ? `مرحباً، تم تفعيل باقتي "${pkg.name.ar}" (رقم الطلب: ${pkgOrder.id}). أود البدء في تفاصيل المشروع.`
                            : `Hello, my "${pkg.name.en}" package is activated (Order ID: ${pkgOrder.id}). Let's start my project!`,
                        )}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg bg-[#25D366] px-4 text-sm font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors whitespace-nowrap"
                      >
                        <WhatsAppIcon className="h-4 w-4 shrink-0" />
                        <span>
                          {lang === 'ar' ? 'مفعّلة — ابدأ عبر واتساب' : 'Active — Start on WhatsApp'}
                        </span>
                      </a>
                    ) : enabledMethodNames.length > 0 ? (
                      <button
                        type="button"
                        onClick={() => setSelectedPkg(pkg)}
                        className={`inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all whitespace-nowrap cursor-pointer ${
                          pkg.recommended
                            ? 'brand-gradient-bg text-[#F1F5F9] hover:opacity-90'
                            : 'border border-[#6366F1]/50 bg-[#1B2547] text-[#F1F5F9] hover:border-[#22D3EE] hover:text-[#22D3EE]'
                        }`}
                      >
                        <CreditCard className="h-4 w-4 shrink-0" aria-hidden="true" />
                        <span>{lang === 'ar' ? 'ادفع واحجز الباقة' : 'Pay & Book Package'}</span>
                      </button>
                    ) : null}

                    {!isPkgActive && (
                      <a
                        href={whatsappUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-lg border border-[#6366F1]/25 bg-transparent px-4 text-xs font-medium text-[#CBD5E1] transition-colors hover:border-[#25D366]/60 hover:text-[#25D366] whitespace-nowrap"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5 shrink-0" />
                        <span>{UI_TEXT.packages.requestQuote[lang]}</span>
                      </a>
                    )}
                  </div>
                </div>
              </Reveal>
            );
          })}
        </div>

        <div className="mt-6 space-y-1.5 text-center text-xs text-[#94A3B8]">
          {enabledMethodNames.length > 0 && (
            <p>
              {lang === 'ar'
                ? `طرق الدفع المتاحة: ${enabledMethodNames.join(' · ')}`
                : `Accepted payment methods: ${enabledMethodNames.join(' · ')}`}
            </p>
          )}
          <p>{UI_TEXT.packages.priceNote[lang]}</p>
        </div>
      </div>

      {selectedPkg && (
        <PaymentModal
          pkg={selectedPkg}
          onClose={() => setSelectedPkg(null)}
          onSubmitted={(requestId) => {
            setTrackedIds((prev) => Array.from(new Set([requestId, ...prev])).slice(0, 3));
          }}
        />
      )}

      {guideOpen && <PaymentGuideModal onClose={() => setGuideOpen(false)} />}
    </section>
  );
};
