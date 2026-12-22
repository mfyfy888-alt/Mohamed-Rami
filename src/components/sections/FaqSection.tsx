import React, {useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {ChevronDown} from 'lucide-react';
import {UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {useSiteData} from '../../context/SiteDataContext';
import {Reveal} from '../Reveal';

export const FaqSection: React.FC = () => {
  const {lang} = useLanguage();
  const {settings} = useSiteData();
  const [openId, setOpenId] = useState<string | null>(settings.faq[0]?.id ?? null);

  return (
    <section id="faq" className="scroll-mt-20 border-t border-[#6366F1]/12 bg-[#121A33] py-14 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-4xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="text-center">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
              {UI_TEXT.faq.sectionTitle[lang]}
            </h2>
            <p className="mx-auto mt-3 max-w-xl text-base text-[#94A3B8]">
              {UI_TEXT.faq.sectionSubtitle[lang]}
            </p>
          </div>
        </Reveal>

        <div className="mt-12 space-y-3">
          {settings.faq.map((item, index) => {
            const isOpen = openId === item.id;
            return (
              <Reveal key={item.id} delay={index * 0.04}>
                <div className="rounded-xl border border-[#6366F1]/18 bg-[#0E1529] transition-colors hover:border-[#6366F1]/40">
                  <button
                    type="button"
                    aria-expanded={isOpen}
                    onClick={() => setOpenId(isOpen ? null : item.id)}
                    className="flex w-full items-center justify-between gap-4 px-6 py-5 text-start cursor-pointer"
                  >
                    <span className="text-base font-semibold text-[#F1F5F9]">
                      {item.question[lang]}
                    </span>
                    <ChevronDown
                      className={`h-5 w-5 shrink-0 text-[#6366F1] transition-transform duration-200 ${
                        isOpen ? 'rotate-180' : ''
                      }`}
                      aria-hidden="true"
                    />
                  </button>

                  <AnimatePresence initial={false}>
                    {isOpen && (
                      <motion.div
                        initial={{opacity: 0, y: -4}}
                        animate={{opacity: 1, y: 0}}
                        exit={{opacity: 0, y: -4}}
                        transition={{duration: 0.2, ease: [0.16, 1, 0.3, 1]}}
                        className="px-6 pb-5"
                      >
                        <p className="border-t border-[#6366F1]/12 pt-4 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                          {item.answer[lang]}
                        </p>
                      </motion.div>
                    )}
                  </AnimatePresence>
                </div>
              </Reveal>
            );
          })}
        </div>
      </div>
    </section>
  );
};
