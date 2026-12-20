import React from 'react';
import {SITE_CONFIG, UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {SmartImage} from '../SmartImage';
import {Reveal} from '../Reveal';

export const AboutSection: React.FC = () => {
  const {lang} = useLanguage();

  return (
    <section id="about" className="scroll-mt-20 border-t border-[#6366F1]/12 bg-[#121A33] py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Profile photo placeholder */}
          <Reveal className="lg:col-span-5">
            <div className="flex h-full flex-col">
              <div
                tabIndex={0}
                className="group relative overflow-hidden rounded-2xl border border-[#6366F1]/25 bg-[#0D1025] p-2 aspect-square max-w-md mx-auto w-full lg:mx-0 transition-all duration-500 ease-out hover:-translate-y-1 hover:border-[#22D3EE]/70 hover:shadow-[0_18px_46px_-14px_rgba(99,102,241,0.5),0_0_26px_-8px_rgba(34,211,238,0.32)] focus-visible:-translate-y-1 focus-visible:border-[#22D3EE]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121A33] focus-visible:shadow-[0_18px_46px_-14px_rgba(99,102,241,0.5),0_0_26px_-8px_rgba(34,211,238,0.32)]"
              >
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_50%,rgba(34,211,238,0.14),rgba(99,102,241,0.08)_55%,transparent_80%)] opacity-0 transition-opacity duration-500 ease-out group-hover:opacity-100 group-focus-visible:opacity-100"
                />
                <SmartImage
                  src={SITE_CONFIG.assets.profilePhoto}
                  alt={SITE_CONFIG.name[lang]}
                  fallbackTitle={SITE_CONFIG.name[lang]}
                  wrapperClassName="relative z-10 h-full w-full rounded-xl bg-transparent"
                  className="h-full w-full object-contain transition-transform duration-500 ease-out group-hover:scale-105 group-focus-visible:scale-105"
                />
              </div>
              {SITE_CONFIG.assets.isProfilePhotoPlaceholder && (
                <p className="mt-3 text-xs text-[#94A3B8]">
                  {UI_TEXT.about.bioPlaceholderHint[lang]}
                </p>
              )}
            </div>
          </Reveal>

          {/* Bio */}
          <Reveal delay={0.08} className="flex flex-col justify-center lg:col-span-7">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
              {UI_TEXT.about.sectionTitle[lang]}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              {UI_TEXT.about.bio[lang]}
            </p>
          </Reveal>
        </div>
      </div>
    </section>
  );
};
