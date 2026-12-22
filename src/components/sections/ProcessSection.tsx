import React, {useEffect, useRef} from 'react';
import gsap from 'gsap';
import {ScrollTrigger} from 'gsap/ScrollTrigger';
import {useReducedMotion} from 'framer-motion';
import {PROCESS_STEPS, UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {Reveal} from '../Reveal';

gsap.registerPlugin(ScrollTrigger);

export const ProcessSection: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const prefersReducedMotion = useReducedMotion();
  const sectionRef = useRef<HTMLElement | null>(null);
  const progressBarRef = useRef<HTMLDivElement | null>(null);
  const mobileProgressBarRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    if (prefersReducedMotion || !sectionRef.current) return;

    const ctx = gsap.context(() => {
      if (progressBarRef.current) {
        gsap.fromTo(
          progressBarRef.current,
          {scaleX: 0},
          {
            scaleX: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 78%',
              end: 'bottom 58%',
              scrub: 0.4,
            },
          },
        );
      }

      if (mobileProgressBarRef.current) {
        gsap.fromTo(
          mobileProgressBarRef.current,
          {scaleY: 0},
          {
            scaleY: 1,
            ease: 'none',
            scrollTrigger: {
              trigger: sectionRef.current,
              start: 'top 80%',
              end: 'bottom 65%',
              scrub: 0.35,
            },
          },
        );
      }
    }, sectionRef);

    const refreshTimer = window.setTimeout(() => {
      ScrollTrigger.refresh();
    }, 400);

    return () => {
      window.clearTimeout(refreshTimer);
      ctx.revert();
    };
  }, [prefersReducedMotion]);

  return (
    <section
      ref={sectionRef}
      id="process"
      className="scroll-mt-20 border-t border-[#6366F1]/14 bg-[#121A33]/65 py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="max-w-2xl">
            <h2 className="font-display text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
              {UI_TEXT.process.sectionTitle[lang]}
            </h2>
            <p className="mt-3 text-base leading-relaxed text-[#94A3B8]">
              {UI_TEXT.process.sectionSubtitle[lang]}
            </p>
          </div>
        </Reveal>

        <div className="relative mt-12 sm:mt-14">
          {/* Desktop scroll-linked filling track (RTL-aware) */}
          <div
            aria-hidden="true"
            className="hidden md:block absolute top-[22px] inset-x-0 h-[2px] rounded-full bg-[#1B2547]"
          >
            <div
              ref={progressBarRef}
              className="h-full w-full rounded-full"
              style={{
                background: 'linear-gradient(90deg, #6366F1 0%, #818CF8 50%, #22D3EE 100%)',
                transformOrigin: isRTL ? 'right center' : 'left center',
                transform: prefersReducedMotion ? 'scaleX(1)' : 'scaleX(0)',
                willChange: 'transform',
              }}
            />
          </div>

          {/* Mobile scroll-linked vertical filling track */}
          <div
            aria-hidden="true"
            className="md:hidden absolute top-5 bottom-5 start-[21px] w-[2px] rounded-full bg-[#1B2547]"
          >
            <div
              ref={mobileProgressBarRef}
              className="h-full w-full rounded-full"
              style={{
                background: 'linear-gradient(180deg, #6366F1 0%, #818CF8 50%, #22D3EE 100%)',
                transformOrigin: 'top center',
                transform: prefersReducedMotion ? 'scaleY(1)' : 'scaleY(0)',
                willChange: 'transform',
              }}
            />
          </div>

          <div className="grid grid-cols-1 gap-8 md:grid-cols-5 md:gap-5">
            {PROCESS_STEPS.map((step, index) => (
              <Reveal key={step.number} delay={index * 0.06} className="relative flex flex-col">
                <div className="flex items-start gap-4 md:flex-col md:items-start md:gap-4">
                  <div className="relative z-10 flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#6366F1]/50 bg-[#0B1020] text-sm font-bold text-[#22D3EE] shadow-md shadow-[#6366F1]/20 tabular-nums">
                    {step.number}
                  </div>
                  <div className="flex-1 md:mt-1">
                    <h3 className="text-base font-semibold text-[#F1F5F9]">
                      {step.title[lang]}
                    </h3>
                    <p className="mt-1.5 text-sm leading-relaxed text-[#94A3B8] md:mt-2">
                      {step.description[lang]}
                    </p>
                  </div>
                </div>
              </Reveal>
            ))}
          </div>
        </div>
      </div>
    </section>
  );
};
