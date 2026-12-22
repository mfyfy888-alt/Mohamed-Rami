import React, {useEffect, useState} from 'react';
import {BadgeCheck, Globe2, Headphones, Layers3, Quote, Smartphone, Star} from 'lucide-react';
import {UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {fetchPublishedProjects} from '../../lib/portfolioService';
import {
  fetchPublishedTestimonials,
  type TestimonialDoc,
} from '../../lib/testimonialsService';
import {Reveal} from '../Reveal';
import {AnimatedCounter} from '../motion/AnimatedCounter';

export const StatsSection: React.FC = () => {
  const {lang} = useLanguage();
  const [projectCount, setProjectCount] = useState<number | null>(null);

  useEffect(() => {
    let active = true;
    fetchPublishedProjects()
      .then((list) => {
        if (active) setProjectCount(list.length);
      })
      .catch(() => {
        if (active) setProjectCount(null);
      });
    return () => {
      active = false;
    };
  }, []);

  const stats = [
    {
      icon: Layers3,
      value: projectCount !== null && projectCount > 0 ? `${projectCount}+` : '1+',
      label:
        lang === 'ar'
          ? 'مشاريع منشورة بالفعل'
          : 'Live Published Projects',
      accent: 'from-[#6366F1] to-[#22D3EE]',
    },
    {
      icon: Smartphone,
      value: '100%',
      label:
        lang === 'ar'
          ? 'متجاوب وسريع على كل الشاشات'
          : 'Responsive & Mobile-First',
      accent: 'from-[#22D3EE] to-[#6366F1]',
    },
    {
      icon: Globe2,
      value: 'AR / EN',
      label:
        lang === 'ar'
          ? 'مواقع ثنائية اللغة (عربي / إنجليزي)'
          : 'Bilingual RTL & LTR Ready',
      accent: 'from-[#818CF8] to-[#22D3EE]',
    },
    {
      icon: Headphones,
      value: '24/7',
      label:
        lang === 'ar'
          ? 'دعم فني وتواصل مباشر'
          : 'Direct Support & Follow-Up',
      accent: 'from-[#6366F1] to-[#818CF8]',
    },
  ];

  return (
    <section
      aria-label={UI_TEXT.stats.sectionTitle[lang]}
      className="relative border-y border-[#6366F1]/18 bg-gradient-to-b from-[#0E152B] via-[#121A33] to-[#0E152B] py-12 sm:py-14"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-4 sm:gap-6 lg:grid-cols-4">
          {stats.map((stat, idx) => {
            const Icon = stat.icon;
            const isNumericCounter = /^\d+\+?$/.test(stat.value) || stat.value.endsWith('%');
            return (
              <Reveal key={idx} delay={idx * 0.06}>
                <div className="group flex h-full flex-col items-center rounded-2xl border border-[#6366F1]/18 bg-[#0B1020]/65 px-4 py-6 text-center transition-colors hover:border-[#22D3EE]/40">
                  <div
                    className={`mb-3 flex h-10 w-10 items-center justify-center rounded-xl bg-gradient-to-br ${stat.accent} text-[#0B1020] shadow-md shadow-[#6366F1]/20 transition-transform duration-300 group-hover:scale-105`}
                  >
                    <Icon className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <p
                    dir="ltr"
                    className="font-display text-2xl font-bold brand-gradient-text tabular-nums sm:text-3xl"
                  >
                    {isNumericCounter ? (
                      <AnimatedCounter value={stat.value} />
                    ) : (
                      stat.value
                    )}
                  </p>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
                    {stat.label}
                  </p>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};

export const TestimonialsSection: React.FC = () => {
  const {lang} = useLanguage();
  const [items, setItems] = useState<TestimonialDoc[]>([]);
  const [loaded, setLoaded] = useState(false);

  useEffect(() => {
    let active = true;
    fetchPublishedTestimonials()
      .then((list) => {
        if (active) setItems(list);
      })
      .finally(() => {
        if (active) setLoaded(true);
      });
    return () => {
      active = false;
    };
  }, []);

  if (!loaded || items.length === 0) {
    return null;
  }

  return (
    <section
      id="testimonials"
      className="scroll-mt-20 border-t border-[#6366F1]/15 bg-[#0F162C] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {UI_TEXT.testimonials.sectionTitle[lang]}
              </h2>
              <p className="mt-2.5 max-w-2xl text-sm text-[#94A3B8] sm:text-base">
                {lang === 'ar'
                  ? 'انطباعات وتجارب عملائنا بعد إطلاق مشاريعهم على أرض الواقع.'
                  : 'Verified impressions from clients after launching their web projects.'}
              </p>
            </div>
            <div className="inline-flex items-center gap-1.5 self-start rounded-xl border border-amber-400/30 bg-amber-400/10 px-3 py-1.5 text-xs font-semibold text-amber-300 sm:self-auto">
              <Star className="h-3.5 w-3.5 fill-amber-400 text-amber-400" aria-hidden="true" />
              <span className="tabular-nums">
                {(
                  items.reduce((acc, item) => acc + item.rating, 0) / items.length
                ).toFixed(1)}
                {' / 5'}
              </span>
              <span className="text-[#CBD5E1]/70">
                ({items.length}{' '}
                {lang === 'ar' ? (items.length === 1 ? 'تقييم' : 'تقييمات') : items.length === 1 ? 'review' : 'reviews'})
              </span>
            </div>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {items.map((item, idx) => (
            <Reveal key={item.id} delay={idx * 0.06} className="flex">
              <blockquote className="theme-card relative flex h-full w-full flex-col justify-between overflow-hidden rounded-2xl p-6 transition-colors hover:border-[#22D3EE]/40 sm:p-7">
                <Quote
                  className="pointer-events-none absolute top-4 end-4 h-9 w-9 text-[#6366F1]/14"
                  aria-hidden="true"
                />
                <div>
                  <div
                    className="mb-4 flex items-center gap-1"
                    aria-label={`${item.rating} / 5`}
                  >
                    {[1, 2, 3, 4, 5].map((star) => (
                      <Star
                        key={star}
                        className={`h-4 w-4 ${
                          star <= item.rating
                            ? 'fill-amber-400 text-amber-400'
                            : 'text-[#334155]'
                        }`}
                        aria-hidden="true"
                      />
                    ))}
                  </div>
                  <p className="relative text-sm leading-relaxed text-[#E2E8F0] sm:text-[15px]">
                    “{item.quote}”
                  </p>
                </div>

                <footer className="mt-6 flex items-center justify-between gap-3 border-t border-[#6366F1]/15 pt-4">
                  <div className="flex min-w-0 items-center gap-3">
                    <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-xs font-extrabold text-[#0B1020] ring-2 ring-[#22D3EE]/25">
                      {item.clientName.trim().slice(0, 1).toUpperCase() || '؟'}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-[#F1F5F9]">
                        {item.clientName}
                      </p>
                      {item.business && (
                        <p className="truncate text-xs text-[#94A3B8]">{item.business}</p>
                      )}
                    </div>
                  </div>
                  <span
                    className="inline-flex shrink-0 items-center gap-1 text-[11px] font-medium text-emerald-400"
                    title={lang === 'ar' ? 'عميل موثّق' : 'Verified client'}
                  >
                    <BadgeCheck className="h-3.5 w-3.5" aria-hidden="true" />
                    <span className="hidden sm:inline">
                      {lang === 'ar' ? 'عميل موثّق' : 'Verified'}
                    </span>
                  </span>
                </footer>
              </blockquote>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};
