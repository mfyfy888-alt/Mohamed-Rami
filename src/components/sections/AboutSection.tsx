import React from 'react';
import {SITE_CONFIG, UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {SmartImage} from '../SmartImage';
import {Reveal} from '../Reveal';

const PRINCIPLES = [
  {
    num: '01',
    title: {ar: 'أداء وسرعة حقيقية', en: 'Engineered for Speed'},
    desc: {
      ar: 'صفحات خفيفة تفتح فوراً على الموبايل والكمبيوتر بدون بطء أو ثقل.',
      en: 'Lean, responsive pages built to load fast on mobile and desktop.',
    },
  },
  {
    num: '02',
    title: {ar: 'تصميم يليق بهويتك', en: 'Tailored Visual Identity'},
    desc: {
      ar: 'واجهة منظمة ومريحة للعين تحوّل الزائر إلى عميل متفاعل بسهولة.',
      en: 'Clean layouts crafted to build trust and guide visitors to act.',
    },
  },
  {
    num: '03',
    title: {ar: 'كود نظيف وقابل للتوسع', en: 'Clean, Scalable Code'},
    desc: {
      ar: 'بنية منظمة تدعم الإضافات المستقبلية ولوحات التحكم بدون إعادة بناء.',
      en: 'Maintainable architecture ready for new features and dashboards.',
    },
  },
];

export const AboutSection: React.FC = () => {
  const {lang} = useLanguage();

  return (
    <section
      id="about"
      className="scroll-mt-20 border-t border-[#6366F1]/14 bg-[#121A33] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 items-stretch gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Profile showcase frame with subtle orbital accent */}
          <Reveal className="lg:col-span-5">
            <div className="relative flex h-full flex-col justify-center">
              <div
                aria-hidden="true"
                className="orbital-ring pointer-events-none absolute -inset-3 mx-auto hidden max-w-[29rem] rounded-[2rem] border border-dashed border-[#22D3EE]/18 lg:block"
              />
              <div
                tabIndex={0}
                className="group relative mx-auto aspect-square w-full max-w-md overflow-hidden rounded-2xl border border-[#6366F1]/25 bg-[#0D1025] p-2 transition-all duration-500 ease-out hover:-translate-y-1 hover:border-[#22D3EE]/70 hover:shadow-[0_18px_46px_-14px_rgba(99,102,241,0.5),0_0_26px_-8px_rgba(34,211,238,0.32)] focus-visible:-translate-y-1 focus-visible:border-[#22D3EE]/75 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#22D3EE]/75 focus-visible:ring-offset-2 focus-visible:ring-offset-[#121A33] lg:mx-0"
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

          {/* Bio + Editorial Craft Principles */}
          <Reveal delay={0.08} className="flex flex-col justify-center lg:col-span-7">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
              {UI_TEXT.about.sectionTitle[lang]}
            </h2>
            <p className="mt-5 text-base leading-relaxed text-[#94A3B8] sm:text-lg">
              {UI_TEXT.about.bio[lang]}
            </p>

            <div className="mt-9 grid grid-cols-1 gap-6 border-t border-[#6366F1]/20 pt-8 sm:grid-cols-3">
              {PRINCIPLES.map((item) => (
                <div key={item.num} className="space-y-2">
                  <p className="font-mono text-xs font-semibold tabular-nums text-[#22D3EE]">
                    {item.num}.
                  </p>
                  <h3 className="text-sm font-bold text-[#F1F5F9]">
                    {item.title[lang]}
                  </h3>
                  <p className="text-xs leading-relaxed text-[#94A3B8]">
                    {item.desc[lang]}
                  </p>
                </div>
              ))}
            </div>
          </Reveal>
        </div>
      </div>
    </section>
  );
};
