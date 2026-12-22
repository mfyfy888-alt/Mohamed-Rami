import React, {useMemo, useState} from 'react';
import {
  Calculator,
  Calendar,
  Check,
  Clock,
  Globe2,
  LayoutDashboard,
  MessageSquareText,
  SearchCheck,
  Send,
  ShoppingBag,
  Sparkles,
  Store,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {useSiteData} from '../../context/SiteDataContext';
import {Reveal} from '../Reveal';
import {WhatsAppIcon} from '../SocialIcons';
import {CustomProjectModal} from '../CustomProjectModal';
import {triggerBookingModal, type BookingModalPrefill} from '../CommandPalette';

interface ProjectTypeOption {
  id: 'menu' | 'business' | 'store' | 'dashboard';
  icon: React.FC<{className?: string}>;
  title: {ar: string; en: string};
  desc: {ar: string; en: string};
  egpMin: number;
  egpMax: number;
  usdMin: number;
  usdMax: number;
  daysMin: number;
  daysMax: number;
}

interface AddonOption {
  id: string;
  icon: React.FC<{className?: string}>;
  label: {ar: string; en: string};
  egp: number;
  usd: number;
  days: number;
}

const PROJECT_TYPES: ProjectTypeOption[] = [
  {
    id: 'menu',
    icon: UtensilsCrossed,
    title: {ar: 'منيو إلكتروني لمطعم', en: 'Digital Restaurant Menu'},
    desc: {ar: 'عرض أصناف وسلة وطلب عبر واتساب', en: 'Menu browsing, cart & WhatsApp orders'},
    egpMin: 2500,
    egpMax: 4500,
    usdMin: 90,
    usdMax: 160,
    daysMin: 2,
    daysMax: 5,
  },
  {
    id: 'business',
    icon: Store,
    title: {ar: 'موقع تعريفي لشركة', en: 'Business Website'},
    desc: {ar: 'عرض الخدمات والهوية بشكل احترافي', en: 'Professional brand & services site'},
    egpMin: 4000,
    egpMax: 7500,
    usdMin: 150,
    usdMax: 260,
    daysMin: 5,
    daysMax: 8,
  },
  {
    id: 'store',
    icon: ShoppingBag,
    title: {ar: 'متجر إلكتروني', en: 'E-commerce Store'},
    desc: {ar: 'منتجات وسلة شراء وإدارة طلبات', en: 'Products, checkout & order management'},
    egpMin: 7000,
    egpMax: 12000,
    usdMin: 250,
    usdMax: 420,
    daysMin: 7,
    daysMax: 14,
  },
  {
    id: 'dashboard',
    icon: LayoutDashboard,
    title: {ar: 'لوحة تحكم / نظام خاص', en: 'Custom Dashboard / System'},
    desc: {ar: 'نظام إدارة كامل مخصص لنشاطك', en: 'Tailored internal management system'},
    egpMin: 9000,
    egpMax: 16000,
    usdMin: 320,
    usdMax: 560,
    daysMin: 10,
    daysMax: 18,
  },
];

const ADDONS: AddonOption[] = [
  {
    id: 'bilingual',
    icon: Globe2,
    label: {ar: 'ثنائي اللغة (عربي / إنجليزي)', en: 'Bilingual (AR / EN)'},
    egp: 1000,
    usd: 35,
    days: 1,
  },
  {
    id: 'admin',
    icon: LayoutDashboard,
    label: {ar: 'لوحة تحكم كاملة', en: 'Full Admin Dashboard'},
    egp: 1800,
    usd: 65,
    days: 2,
  },
  {
    id: 'whatsapp_flow',
    icon: Send,
    label: {ar: 'ربط طلبات واتساب', en: 'WhatsApp Order Flow'},
    egp: 700,
    usd: 25,
    days: 1,
  },
  {
    id: 'ai_assistant',
    icon: MessageSquareText,
    label: {ar: 'مساعد ذكي للموقع', en: 'Smart Site Assistant'},
    egp: 1500,
    usd: 55,
    days: 2,
  },
  {
    id: 'seo',
    icon: SearchCheck,
    label: {ar: 'تحسين SEO والسرعة', en: 'SEO & Speed Boost'},
    egp: 800,
    usd: 30,
    days: 1,
  },
  {
    id: 'payments',
    icon: Wallet,
    label: {ar: 'دفع وحجز إلكتروني', en: 'Online Payment & Booking'},
    egp: 1600,
    usd: 60,
    days: 2,
  },
];

export const CostCalculatorSection: React.FC = () => {
  const {lang} = useLanguage();
  const {buildDynamicWhatsAppUrl} = useSiteData();
  const [selectedTypeId, setSelectedTypeId] = useState<ProjectTypeOption['id']>('business');
  const [selectedAddons, setSelectedAddons] = useState<string[]>(['bilingual']);
  const [modalOpen, setModalOpen] = useState(false);

  const selectedType =
    PROJECT_TYPES.find((p) => p.id === selectedTypeId) || PROJECT_TYPES[0];

  const toggleAddon = (id: string) => {
    setSelectedAddons((prev) =>
      prev.includes(id) ? prev.filter((item) => item !== id) : [...prev, id],
    );
  };

  const estimate = useMemo(() => {
    const activeAddons = ADDONS.filter((a) => selectedAddons.includes(a.id));
    const addEgp = activeAddons.reduce((sum, a) => sum + a.egp, 0);
    const addUsd = activeAddons.reduce((sum, a) => sum + a.usd, 0);
    const addDays = activeAddons.reduce((sum, a) => sum + a.days, 0);

    const minVal = lang === 'ar' ? selectedType.egpMin + addEgp : selectedType.usdMin + addUsd;
    const maxVal = lang === 'ar' ? selectedType.egpMax + addEgp : selectedType.usdMax + addUsd;
    const daysMin = selectedType.daysMin + addDays;
    const daysMax = selectedType.daysMax + addDays;

    const priceLabel =
      lang === 'ar'
        ? `${minVal.toLocaleString('en-US')} – ${maxVal.toLocaleString('en-US')} ج.م`
        : `$${minVal.toLocaleString('en-US')} – $${maxVal.toLocaleString('en-US')}`;

    const durationLabel =
      lang === 'ar' ? `${daysMin} – ${daysMax} أيام` : `${daysMin} – ${daysMax} days`;

    return {
      activeAddons,
      priceLabel,
      durationLabel,
    };
  }, [lang, selectedType, selectedAddons]);

  const addonLabels = estimate.activeAddons.map((a) => a.label[lang]);

  const whatsappMessage =
    lang === 'ar'
      ? `السلام عليكم، استخدمت أداة حساب تكلفة المشروع على الموقع:\n• نوع المشروع: ${selectedType.title.ar}\n• الإضافات: ${
          addonLabels.length ? addonLabels.join('، ') : 'بدون إضافات'
        }\n• التقدير المبدئي: ${estimate.priceLabel}\n• المدة المتوقعة: ${estimate.durationLabel}`
      : `Hello, I used the project cost calculator:\n• Project Type: ${selectedType.title.en}\n• Add-ons: ${
          addonLabels.length ? addonLabels.join(', ') : 'None'
        }\n• Estimated Range: ${estimate.priceLabel}\n• Expected Timeline: ${estimate.durationLabel}`;

  const bookingTopicMap: Record<ProjectTypeOption['id'], NonNullable<BookingModalPrefill['topic']>> = {
    menu: 'restaurant_menu',
    business: 'new_website',
    store: 'ecommerce',
    dashboard: 'dashboard',
  };

  const handleBookWithEstimate = () => {
    const notesText =
      lang === 'ar'
        ? `تقدير الحاسبة: ${selectedType.title.ar} | الإضافات: ${
            addonLabels.length ? addonLabels.join('، ') : 'بدون إضافات'
          } | السعر التقديري: ${estimate.priceLabel} | المدة: ${estimate.durationLabel}`
        : `Calculator Estimate: ${selectedType.title.en} | Add-ons: ${
            addonLabels.length ? addonLabels.join(', ') : 'None'
          } | Est. Budget: ${estimate.priceLabel} | Timeline: ${estimate.durationLabel}`;

    triggerBookingModal({
      topic: bookingTopicMap[selectedType.id],
      notes: notesText,
    });
  };

  return (
    <section
      id="calculator"
      className="scroll-mt-20 border-t border-[#6366F1]/15 bg-[#0B1020] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <div className="mb-3 inline-flex items-center gap-2 rounded-lg border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-3 py-1 text-xs font-semibold text-[#22D3EE]">
                <Calculator className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'تقدير فوري' : 'Instant Estimate'}</span>
              </div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {lang === 'ar' ? 'حساب تكلفة المشروع' : 'Project Cost Estimator'}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                {lang === 'ar'
                  ? 'اختر نوع موقعك والإضافات التي تحتاجها لتحصل فوراً على تقدير مبدئي للسعر ومدة التنفيذ.'
                  : 'Select your website type and optional add-ons to get an instant budget and timeline range.'}
              </p>
            </div>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-6 lg:grid-cols-12">
          {/* Controls */}
          <Reveal className="space-y-6 lg:col-span-8">
            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#E2E8F0]">
                {lang === 'ar' ? '1. اختر نوع المشروع' : '1. Choose Project Type'}
              </h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                {PROJECT_TYPES.map((type) => {
                  const Icon = type.icon;
                  const active = type.id === selectedTypeId;
                  return (
                    <button
                      key={type.id}
                      type="button"
                      onClick={() => setSelectedTypeId(type.id)}
                      className={`flex items-start gap-3.5 rounded-2xl border p-4 text-start transition-all cursor-pointer ${
                        active
                          ? 'border-[#22D3EE]/70 bg-gradient-to-br from-[#17234B] to-[#121A33] shadow-[0_12px_28px_-14px_rgba(34,211,238,0.45)]'
                          : 'border-[#6366F1]/20 bg-[#121A33]/75 hover:border-[#6366F1]/45'
                      }`}
                    >
                      <div
                        className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${
                          active
                            ? 'bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-[#0B1020]'
                            : 'bg-[#1B2547] text-[#818CF8]'
                        }`}
                      >
                        <Icon className="h-5 w-5" aria-hidden="true" />
                      </div>
                      <div className="min-w-0 flex-1">
                        <p className="text-sm font-bold text-[#F1F5F9]">{type.title[lang]}</p>
                        <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                          {type.desc[lang]}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <h3 className="mb-3 text-sm font-semibold text-[#E2E8F0]">
                {lang === 'ar' ? '2. أضف المزايا التي تحتاجها' : '2. Toggle Extra Features'}
              </h3>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2 md:grid-cols-3">
                {ADDONS.map((addon) => {
                  const Icon = addon.icon;
                  const active = selectedAddons.includes(addon.id);
                  const addonCost =
                    lang === 'ar'
                      ? `+${addon.egp.toLocaleString('en-US')} ج.م`
                      : `+$${addon.usd}`;
                  return (
                    <button
                      key={addon.id}
                      type="button"
                      onClick={() => toggleAddon(addon.id)}
                      className={`flex flex-col justify-between gap-2 rounded-xl border p-3.5 text-start transition-all cursor-pointer ${
                        active
                          ? 'border-[#6366F1]/75 bg-[#1B2547] text-[#F1F5F9]'
                          : 'border-[#6366F1]/20 bg-[#121A33]/65 text-[#CBD5E1] hover:border-[#6366F1]/45'
                      }`}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <Icon
                          className={`h-4 w-4 ${active ? 'text-[#22D3EE]' : 'text-[#818CF8]'}`}
                          aria-hidden="true"
                        />
                        <span
                          className={`flex h-5 w-5 items-center justify-center rounded-md border ${
                            active
                              ? 'border-[#22D3EE] bg-[#22D3EE] text-[#0B1020]'
                              : 'border-[#6366F1]/35'
                          }`}
                        >
                          {active && <Check className="h-3.5 w-3.5" aria-hidden="true" />}
                        </span>
                      </div>
                      <div>
                        <p className="text-xs font-semibold leading-snug">{addon.label[lang]}</p>
                        <p className="mt-1 text-[11px] font-medium tabular-nums text-[#22D3EE]">
                          {addonCost}
                        </p>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>
          </Reveal>

          {/* Summary Card */}
          <Reveal delay={0.08} className="lg:col-span-4">
            <div className="sticky top-24 flex h-full flex-col justify-between rounded-2xl border border-[#6366F1]/40 bg-gradient-to-b from-[#17224B] to-[#121A33] p-6 shadow-[0_24px_55px_-20px_rgba(99,102,241,0.45)]">
              <div className="space-y-5">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold uppercase tracking-wide text-[#22D3EE]">
                    {lang === 'ar' ? 'التقدير المبدئي' : 'Estimated Quote'}
                  </span>
                  <Sparkles className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
                </div>

                <div>
                  <p className="font-display text-3xl font-extrabold brand-gradient-text tabular-nums">
                    {estimate.priceLabel}
                  </p>
                  <p className="mt-2 inline-flex items-center gap-1.5 text-xs text-[#CBD5E1]">
                    <Clock className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                    <span>
                      {lang === 'ar'
                        ? `مدة التنفيذ المتوقعة: ${estimate.durationLabel}`
                        : `Expected timeline: ${estimate.durationLabel}`}
                    </span>
                  </p>
                </div>

                <div className="theme-divider" />

                <div className="space-y-2 text-xs">
                  <div className="flex items-center justify-between text-[#E2E8F0]">
                    <span className="text-[#94A3B8]">
                      {lang === 'ar' ? 'النوع:' : 'Type:'}
                    </span>
                    <span className="font-semibold">{selectedType.title[lang]}</span>
                  </div>
                  <div className="flex items-center justify-between text-[#E2E8F0]">
                    <span className="text-[#94A3B8]">
                      {lang === 'ar' ? 'الإضافات:' : 'Add-ons:'}
                    </span>
                    <span className="font-semibold tabular-nums">
                      {estimate.activeAddons.length}
                    </span>
                  </div>
                </div>
              </div>

              <div className="mt-7 space-y-2.5">
                <button
                  type="button"
                  onClick={handleBookWithEstimate}
                  className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-bold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/30 transition-opacity hover:opacity-95 cursor-pointer"
                >
                  <Calendar className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'ar' ? 'احجز مكالمة بالتقدير ده' : 'Book Call with Estimate'}
                  </span>
                </button>
                <a
                  href={buildDynamicWhatsAppUrl(whatsappMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 text-xs font-bold text-[#052E16] transition-colors hover:bg-[#1DA851] hover:text-white"
                >
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                  <span>
                    {lang === 'ar' ? 'أرسل التقدير عبر واتساب' : 'Send Estimate via WhatsApp'}
                  </span>
                </a>
                <button
                  type="button"
                  onClick={() => setModalOpen(true)}
                  className="inline-flex h-10 w-full items-center justify-center gap-2 rounded-xl border border-[#6366F1]/35 bg-[#1B2547]/65 px-4 text-xs font-semibold text-[#CBD5E1] transition-colors hover:border-[#22D3EE]/60 hover:text-[#22D3EE] cursor-pointer"
                >
                  <Sparkles className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'ar' ? 'أو أرسل طلب مشروع مفصّل' : 'Or send a custom project brief'}
                  </span>
                </button>
                <p className="pt-1 text-center text-[11px] text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'السعر النهائي يُحدد بعد مناقشة كافة التفاصيل.'
                    : 'Final quote is confirmed after reviewing your full scope.'}
                </p>
              </div>
            </div>
          </Reveal>
        </div>
      </div>

      {modalOpen && (
        <CustomProjectModal
          prefill={{
            projectType: selectedType.title[lang],
            budgetEstimate: estimate.priceLabel,
            addons: addonLabels,
            details:
              lang === 'ar'
                ? `أرغب في تنفيذ ${selectedType.title.ar}${
                    addonLabels.length ? ` مع الإضافات: ${addonLabels.join('، ')}` : ''
                  } (المدة المتوقعة: ${estimate.durationLabel}).`
                : `I would like to build a ${selectedType.title.en}${
                    addonLabels.length ? ` with add-ons: ${addonLabels.join(', ')}` : ''
                  } (expected timeline: ${estimate.durationLabel}).`,
          }}
          onClose={() => setModalOpen(false)}
        />
      )}
    </section>
  );
};
