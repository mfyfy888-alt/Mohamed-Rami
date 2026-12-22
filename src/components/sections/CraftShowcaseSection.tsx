import React, {useState} from 'react';
import {
  Check,
  ChevronsLeftRight,
  Clock,
  Globe2,
  MousePointerClick,
  Smartphone,
} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {Reveal} from '../Reveal';
import {WhatsAppIcon} from '../SocialIcons';

/**
 * Interactive drag-to-compare transformation showcase contrasting a plain,
 * disorganized storefront against a refined Midnight Indigo web experience.
 */
export const CraftShowcaseSection: React.FC = () => {
  const {lang} = useLanguage();
  const [position, setPosition] = useState(52);

  return (
    <section
      id="craft"
      className="scroll-mt-20 border-t border-[#6366F1]/14 bg-[#0B1020] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-3 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <p className="text-xs font-semibold tracking-wide text-[#22D3EE]">
                {lang === 'ar' ? 'تجربة تفاعلية' : 'Interactive Comparison'}
              </p>
              <h2 className="font-display mt-2 text-balance text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {lang === 'ar'
                  ? 'اسحب وشاهد فرق التصميم الاحترافي'
                  : 'Drag to See the Craft Difference'}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                {lang === 'ar'
                  ? 'قارن بين طريقة العرض التقليدية المشتتة وتجربة موقع مصمم بهوية واضحة وسرعة استجابة وتدفق طلب مباشر.'
                  : 'Compare a cluttered traditional presentation against a fast, branded web experience with clear calls to action.'}
              </p>
            </div>
            <p className="inline-flex items-center gap-1.5 text-xs font-medium text-[#CBD5E1]/80">
              <ChevronsLeftRight className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
              <span>
                {lang === 'ar' ? 'اسحب المؤشر يميناً ويساراً' : 'Slide left or right'}
              </span>
            </p>
          </div>
        </Reveal>

        <Reveal delay={0.08} className="mt-10">
          <div
            dir="ltr"
            className="relative mx-auto aspect-[16/10] w-full overflow-hidden rounded-2xl border border-[#6366F1]/30 bg-[#0E152B] shadow-[0_28px_70px_-24px_rgba(0,0,0,0.75)] select-none sm:aspect-[16/9]"
          >
            {/* AFTER Layer (Full width base — Polished Midnight Indigo Storefront) */}
            <div className="absolute inset-0 flex flex-col justify-between bg-gradient-to-br from-[#0B1020] via-[#121A33] to-[#101C3A] p-5 sm:p-9 lg:p-11">
              {/* Top chrome */}
              <div className="flex items-center justify-between gap-4 border-b border-[#6366F1]/20 pb-3.5">
                <span className="font-display text-sm font-bold brand-gradient-text sm:text-base">
                  {lang === 'ar' ? 'متجرك الاحترافي' : 'Your Brand Store'}
                </span>
                <div className="hidden items-center gap-5 text-xs text-[#CBD5E1]/85 sm:flex">
                  <span>{lang === 'ar' ? 'الأقسام' : 'Categories'}</span>
                  <span>{lang === 'ar' ? 'الأكثر طلباً' : 'Popular'}</span>
                  <span>{lang === 'ar' ? 'تواصل' : 'Contact'}</span>
                </div>
                <span className="inline-flex items-center gap-1.5 rounded-lg bg-[#25D366] px-3 py-1.5 text-[11px] font-bold text-[#052E16]">
                  <WhatsAppIcon className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'اطلب الآن' : 'Order'}</span>
                </span>
              </div>

              {/* Hero inner content */}
              <div className="grid flex-1 grid-cols-1 items-center gap-6 py-4 sm:grid-cols-12 sm:py-6">
                <div className="space-y-3 sm:col-span-7 sm:space-y-4">
                  <p className="text-[11px] font-medium text-[#22D3EE] sm:text-xs">
                    {lang === 'ar' ? 'بعد · هوية وتجربة متكاملة' : 'After · Refined Brand UX'}
                  </p>
                  <h3 className="font-display text-xl font-bold leading-snug text-[#F1F5F9] sm:text-3xl lg:text-4xl">
                    {lang === 'ar'
                      ? 'طلب أسرع بضغطة زر ومظهر يرفع ثقة عملائك'
                      : 'Effortless Ordering & Unmistakable Brand Trust'}
                  </h3>
                  <div className="flex flex-wrap items-center gap-x-4 gap-y-2 pt-1 text-[11px] text-[#E2E8F0] sm:text-xs">
                    <span className="inline-flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'سريع على الموبايل' : 'Mobile-first speed'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Globe2 className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'عربي / إنجليزي' : 'AR / EN Ready'}</span>
                    </span>
                    <span className="inline-flex items-center gap-1.5">
                      <Clock className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'إدارة فورية' : 'Instant updates'}</span>
                    </span>
                  </div>
                </div>

                {/* Stylized product preview cards */}
                <div className="hidden gap-3 sm:col-span-5 sm:grid sm:grid-cols-2">
                  {[
                    {
                      t: lang === 'ar' ? 'عرض اليوم' : 'Chef Special',
                      p: lang === 'ar' ? '240 ج.م' : '$12',
                    },
                    {
                      t: lang === 'ar' ? 'وجبة عائلية' : 'Family Box',
                      p: lang === 'ar' ? '590 ج.م' : '$28',
                    },
                    {
                      t: lang === 'ar' ? 'سريع التوصيل' : 'Express',
                      p: lang === 'ar' ? '30 دقيقة' : '30 min',
                    },
                    {
                      t: lang === 'ar' ? 'دفع سهل' : 'Easy Pay',
                      p: lang === 'ar' ? 'فودافون / إنستا' : 'Instant',
                    },
                  ].map((card, i) => (
                    <div
                      key={i}
                      className="rounded-xl border border-[#6366F1]/25 bg-[#1B2547]/75 p-3.5 backdrop-blur-sm"
                    >
                      <div className="mb-2.5 h-1.5 w-8 rounded-full bg-gradient-to-r from-[#6366F1] to-[#22D3EE]" />
                      <p className="text-xs font-bold text-[#F1F5F9]">{card.t}</p>
                      <p className="mt-1 text-[11px] font-medium text-[#22D3EE] tabular-nums">
                        {card.p}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              <div className="flex items-center justify-between border-t border-[#6366F1]/18 pt-3 text-[11px] text-[#94A3B8]">
                <span className="inline-flex items-center gap-1.5">
                  <Smartphone className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'متجاوب بالكامل' : 'Fully responsive'}</span>
                </span>
                <span className="inline-flex items-center gap-1.5 font-semibold text-[#22D3EE]">
                  <MousePointerClick className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'معدل تحويل أعلى' : 'Higher conversion'}</span>
                </span>
              </div>
            </div>

            {/* BEFORE Layer (Clipped by slider position — Plain Disorganized Page) */}
            <div
              className="absolute inset-0 flex flex-col justify-between bg-[#E5E7EB] p-5 text-[#1F2937] sm:p-9 lg:p-11"
              style={{
                clipPath: `inset(0 ${100 - position}% 0 0)`,
              }}
            >
              <div className="flex items-center justify-between border-b-2 border-[#9CA3AF] pb-3.5">
                <span className="font-mono text-xs font-bold text-[#374151] sm:text-sm">
                  {lang === 'ar' ? 'ملف PDF / صور عشوائية' : 'Static PDF / Random Photos'}
                </span>
                <span className="text-[11px] font-semibold text-[#6B7280]">
                  {lang === 'ar' ? 'قبل' : 'Before'}
                </span>
              </div>

              <div className="grid flex-1 grid-cols-1 items-center gap-5 py-4 sm:grid-cols-12 sm:py-6">
                <div className="space-y-3 sm:col-span-7">
                  <p className="text-[11px] font-bold text-[#6B7280] sm:text-xs">
                    {lang === 'ar' ? 'قبل · بدون موقع احترافي' : 'Before · No Structured Website'}
                  </p>
                  <h3 className="text-xl font-bold leading-snug text-[#111827] sm:text-3xl lg:text-4xl">
                    {lang === 'ar'
                      ? 'العميل بيتوه وسط الصور والرسائل والأسعار القديمة'
                      : 'Customers Get Lost in Screenshots & Outdated Prices'}
                  </h3>
                  <ul className="space-y-1.5 text-xs text-[#4B5563]">
                    <li>— {lang === 'ar' ? 'صعوبة التصفح على الموبايل' : 'Hard to read on mobile'}</li>
                    <li>— {lang === 'ar' ? 'مفيش سلة ولا طلب منظم' : 'No cart or structured order'}</li>
                    <li>— {lang === 'ar' ? 'تحديث الأسعار محتاج تصميم جديد كل مرة' : 'Manual redesigns for every update'}</li>
                  </ul>
                </div>
                <div className="hidden space-y-2.5 sm:col-span-5 sm:block">
                  <div className="h-12 rounded border border-dashed border-[#9CA3AF] bg-[#D1D5DB]/70" />
                  <div className="h-12 w-5/6 rounded border border-dashed border-[#9CA3AF] bg-[#D1D5DB]/70" />
                  <div className="h-12 w-4/6 rounded border border-dashed border-[#9CA3AF] bg-[#D1D5DB]/70" />
                </div>
              </div>

              <div className="flex items-center justify-between border-t-2 border-[#9CA3AF] pt-3 text-[11px] text-[#6B7280]">
                <span>{lang === 'ar' ? 'تصفح بطيء ومشتت' : 'Slow & confusing UX'}</span>
                <span>{lang === 'ar' ? 'خسارة عملاء محتملين' : 'Lost potential sales'}</span>
              </div>
            </div>

            {/* Draggable Glowing Divider Handle */}
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 z-20 w-[2px] bg-gradient-to-b from-[#6366F1] via-[#22D3EE] to-[#6366F1] shadow-[0_0_20px_rgba(34,211,238,0.85)]"
              style={{left: `${position}%`}}
            >
              <div className="absolute top-1/2 left-1/2 flex h-11 w-11 -translate-x-1/2 -translate-y-1/2 items-center justify-center rounded-full border-2 border-[#22D3EE] bg-[#0B1020] text-[#22D3EE] shadow-[0_0_28px_rgba(34,211,238,0.65)]">
                <ChevronsLeftRight className="h-5 w-5" />
              </div>
            </div>

            {/* Accessible full-area range input for mouse, touch & keyboard */}
            <input
              type="range"
              min={8}
              max={92}
              value={position}
              onChange={(e) => setPosition(Number(e.target.value))}
              aria-label={
                lang === 'ar'
                  ? 'مؤشر المقارنة بين قبل وبعد التصميم الاحترافي'
                  : 'Before and after web design comparison slider'
              }
              className="absolute inset-0 z-30 h-full w-full cursor-ew-resize opacity-0"
            />
          </div>
        </Reveal>
      </div>
    </section>
  );
};
