import React from 'react';
import {SHOW_STATS, STATS, TESTIMONIALS, UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {Reveal} from '../Reveal';
import {AnimatedCounter} from '../motion/AnimatedCounter';

/**
 * Both Stats and Testimonials stay completely hidden until real values
 * are added in src/data/portfolioData.ts (SHOW_STATS = true / non-empty TESTIMONIALS).
 */
export const StatsSection: React.FC = () => {
  const {lang} = useLanguage();
  const validStats = STATS.filter((s) => s.value.trim().length > 0);

  if (!SHOW_STATS || validStats.length === 0) {
    return null;
  }

  return (
    <section
      aria-label={UI_TEXT.stats.sectionTitle[lang]}
      className="border-t border-[#6366F1]/18 bg-[#121A33] py-14"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-2 gap-8 md:grid-cols-4">
          {validStats.map((stat, idx) => (
            <Reveal key={idx} delay={idx * 0.05} className="text-center">
              <p className="font-display text-3xl font-bold brand-gradient-text tabular-nums sm:text-4xl">
                <AnimatedCounter value={stat.value} />
              </p>
              <p className="mt-2 text-sm text-[#94A3B8]">{stat.label[lang]}</p>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};

export const TestimonialsSection: React.FC = () => {
  const {lang} = useLanguage();

  if (TESTIMONIALS.length === 0) {
    return null;
  }

  return (
    <section
      id="testimonials"
      className="scroll-mt-20 border-t border-[#6366F1]/12 bg-[#121A33] py-20 lg:py-28"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
            {UI_TEXT.testimonials.sectionTitle[lang]}
          </h2>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-6 md:grid-cols-2 lg:grid-cols-3">
          {TESTIMONIALS.map((item, idx) => (
            <Reveal key={item.id} delay={idx * 0.06}>
              <blockquote className="theme-card flex h-full flex-col justify-between rounded-2xl p-7">
                <p className="text-sm leading-relaxed text-[#E2E8F0] sm:text-base">
                  “{item.quote[lang]}”
                </p>
                <footer className="mt-6 border-t border-[#6366F1]/15 pt-4">
                  <p className="text-sm font-semibold text-[#818CF8]">
                    {item.clientName[lang]}
                  </p>
                  <p className="mt-0.5 text-xs text-[#94A3B8]">{item.business[lang]}</p>
                </footer>
              </blockquote>
            </Reveal>
          ))}
        </div>
      </div>
    </section>
  );
};
