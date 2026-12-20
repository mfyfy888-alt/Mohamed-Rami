import React from 'react';
import {Check} from 'lucide-react';
import {UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {useSiteData} from '../../context/SiteDataContext';
import {WhatsAppIcon} from '../SocialIcons';
import {Reveal} from '../Reveal';

export const PackagesSection: React.FC = () => {
  const {lang} = useLanguage();
  const {settings, buildDynamicWhatsAppUrl} = useSiteData();

  return (
    <section id="packages" className="scroll-mt-20 border-t border-[#6366F1]/12 bg-[#0B1020] py-20 lg:py-28">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
              {UI_TEXT.packages.sectionTitle[lang]}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
              {UI_TEXT.packages.sectionSubtitle[lang]}
            </p>
          </div>
        </Reveal>

        <div className="mt-12 grid grid-cols-1 items-stretch gap-6 lg:grid-cols-3">
          {settings.packages.map((pkg, index) => {
            const msg = UI_TEXT.packages.quoteWhatsappMsg[lang].replace(
              '{pkg}',
              pkg.name[lang],
            );
            const whatsappUrl = buildDynamicWhatsAppUrl(msg);
            const hasVisiblePrice = pkg.showPrice && pkg.price?.[lang]?.trim();

            return (
              <Reveal key={pkg.id} delay={index * 0.07} className="flex">
                <div
                  className={`flex w-full flex-col justify-between rounded-2xl p-7 transition-colors ${
                    pkg.recommended
                      ? 'border border-[#6366F1]/60 bg-[#151E3B] shadow-[0_18px_50px_-24px_rgba(99,102,241,0.32)]'
                      : 'theme-card'
                  }`}
                >
                  <div>
                    <div className="flex items-baseline justify-between gap-3">
                      <h3 className="font-display text-2xl font-bold text-[#F1F5F9]">
                        {pkg.name[lang]}
                      </h3>
                      {pkg.recommended && (
                        <span className="text-xs font-semibold text-[#818CF8] whitespace-nowrap">
                          {UI_TEXT.packages.recommendedLabel[lang]}
                        </span>
                      )}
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
                            className="mt-0.5 h-4 w-4 shrink-0 text-[#6366F1]"
                            aria-hidden="true"
                          />
                          <span>{feature}</span>
                        </li>
                      ))}
                    </ul>
                  </div>

                  <a
                    href={whatsappUrl}
                    target="_blank"
                    rel="noopener noreferrer"
                    className={`mt-8 inline-flex h-11 w-full items-center justify-center gap-2 rounded-lg px-4 text-sm font-semibold transition-all whitespace-nowrap ${
                      pkg.recommended
                        ? 'brand-gradient-bg text-[#F1F5F9] hover:opacity-90'
                        : 'border border-[#6366F1]/40 bg-[#16203D] text-[#F1F5F9] hover:border-[#6366F1] hover:text-[#818CF8]'
                    }`}
                  >
                    <WhatsAppIcon className="h-4 w-4 shrink-0" />
                    <span>{UI_TEXT.packages.requestQuote[lang]}</span>
                  </a>
                </div>
              </Reveal>
            );
          })}
        </div>

        <p className="mt-6 text-center text-xs text-[#94A3B8]">
          {UI_TEXT.packages.priceNote[lang]}
        </p>
      </div>
    </section>
  );
};
