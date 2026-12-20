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
              <div className="overflow-hidden rounded-2xl border border-[#6366F1]/25 bg-[#0B1020] aspect-square lg:h-full lg:aspect-auto">
                <SmartImage
                  src={SITE_CONFIG.assets.profilePhoto}
                  alt={SITE_CONFIG.name[lang]}
                  fallbackTitle={SITE_CONFIG.name[lang]}
                  wrapperClassName="h-full w-full"
                  className="h-full w-full object-cover"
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
