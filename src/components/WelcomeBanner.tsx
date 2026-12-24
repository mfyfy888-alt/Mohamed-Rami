import React, {useCallback, useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {ArrowLeft, ArrowRight, ChevronLeft, ChevronRight, Sparkles, X} from 'lucide-react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';
import {isAdminPathname} from '../lib/adminRoute';

interface WelcomeSlide {
  badge: {ar: string; en: string};
  text: {ar: string; en: string};
  cta?: {ar: string; en: string; target: string};
}

const WELCOME_SLIDES: WelcomeSlide[] = [
  {
    badge: {ar: 'أهلاً بك', en: 'Welcome'},
    text: {
      ar: 'محمد رامي — تصميم مواقع إلكترونية وأنظمة إدارة متكاملة (عيادات، طلاب، مطاعم، شركات)',
      en: 'Mohamed Rami — modern websites & custom management systems for every business',
    },
    cta: {ar: 'اطلب مشروعك', en: 'Order Now', target: 'custom-project'},
  },
  {
    badge: {ar: 'أنظمة مخصصة', en: 'Custom Systems'},
    text: {
      ar: 'سيستم عيادة دكتور، إدارة طلاب ومدارس، منيو ومطعم، أو مخازن ومبيعات حسب طلبك',
      en: 'Clinic systems, student platforms, restaurant POS menus & company dashboards',
    },
    cta: {ar: 'شاهد الأعمال', en: 'View Work', target: 'projects'},
  },
  {
    badge: {ar: 'دفع مرن', en: 'Flexible Pay'},
    text: {
      ar: 'اطلب مشروعك المخصص وتوجه مباشرة للدفع (فودافون كاش · اتصالات كاش · إنستاباي)',
      en: 'Submit your request and pay directly via Vodafone Cash, Etisalat Cash or InstaPay',
    },
    cta: {ar: 'ابدأ الآن', en: 'Get Started', target: 'custom-project'},
  },
];

const ROTATE_MS = 4600;

export const WelcomeBanner: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const location = useLocation();
  const navigate = useNavigate();

  const [index, setIndex] = useState(0);
  const [paused, setPaused] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  const nextSlide = useCallback(() => {
    setIndex((prev) => (prev + 1) % WELCOME_SLIDES.length);
  }, []);

  useEffect(() => {
    if (paused || dismissed) return;
    const id = window.setInterval(nextSlide, ROTATE_MS);
    return () => window.clearInterval(id);
  }, [paused, dismissed, nextSlide]);

  if (dismissed || isAdminPathname(location.pathname)) {
    return null;
  }

  const slide = WELCOME_SLIDES[index];
  const ActionArrow = isRTL ? ArrowLeft : ArrowRight;
  const NextChevron = isRTL ? ChevronLeft : ChevronRight;

  const handleNavigate = (target: string) => {
    const scrollTo = () => {
      const el = document.getElementById(target);
      if (!el) return;
      const headerHeight = document.querySelector('header')?.getBoundingClientRect().height || 64;
      const y = el.getBoundingClientRect().top + window.scrollY - headerHeight - 8;
      window.scrollTo({top: Math.max(0, y), behavior: 'smooth'});
    };
    if (location.pathname !== '/') {
      navigate('/');
      window.setTimeout(scrollTo, 340);
    } else {
      scrollTo();
    }
  };

  return (
    <div
      onMouseEnter={() => setPaused(true)}
      onMouseLeave={() => setPaused(false)}
      className="relative z-40 overflow-hidden border-b border-[#6366F1]/25 bg-gradient-to-r from-[#0F1733] via-[#17214A] to-[#0D1A35]"
      role="region"
      aria-label={lang === 'ar' ? 'رسالة ترحيبية' : 'Welcome message'}
    >
      {/* Sweeping aurora shimmer layer */}
      <motion.div
        aria-hidden="true"
        animate={{x: ['-100%', '140%']}}
        transition={{duration: 7.5, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut'}}
        className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-[#22D3EE]/12 to-transparent skew-x-[-20deg]"
      />

      {/* Animated gradient bottom hairline */}
      <motion.div
        aria-hidden="true"
        animate={{backgroundPosition: ['0% 50%', '200% 50%']}}
        transition={{duration: 6, repeat: Infinity, ease: 'linear'}}
        style={{backgroundSize: '200% 100%'}}
        className="pointer-events-none absolute inset-x-0 bottom-0 h-[1.5px] bg-gradient-to-r from-[#6366F1] via-[#22D3EE] to-[#6366F1]"
      />

      <div className="relative mx-auto flex min-h-[42px] max-w-6xl items-center justify-between gap-2 px-3 py-1.5 sm:px-6 lg:px-8">
        {/* Interactive kinetic headline */}
        <div className="flex min-w-0 flex-1 items-center gap-2.5 overflow-hidden">
          <motion.span
            animate={{rotate: [0, 14, -8, 0], scale: [1, 1.12, 1]}}
            transition={{duration: 3.2, repeat: Infinity, repeatDelay: 2.2}}
            className="hidden h-6 w-6 shrink-0 items-center justify-center rounded-lg bg-[#6366F1]/20 ring-1 ring-[#22D3EE]/35 text-[#22D3EE] sm:inline-flex"
          >
            <Sparkles className="h-3.5 w-3.5" aria-hidden="true" />
          </motion.span>

          <div className="relative min-w-0 flex-1 overflow-hidden">
            <AnimatePresence mode="wait">
              <motion.div
                key={`${lang}-${index}`}
                initial={{opacity: 0, y: 12, filter: 'blur(4px)'}}
                animate={{opacity: 1, y: 0, filter: 'blur(0px)'}}
                exit={{opacity: 0, y: -12, filter: 'blur(4px)'}}
                transition={{duration: 0.42, ease: [0.16, 1, 0.3, 1]}}
                className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-xs sm:text-[13px]"
              >
                <span className="font-bold tracking-wide text-[#22D3EE] whitespace-nowrap">
                  {slide.badge[lang]}
                </span>
                <span aria-hidden="true" className="hidden text-[#6366F1]/60 sm:inline">
                  •
                </span>
                <span className="truncate font-medium text-[#E2E8F0]">
                  {slide.text[lang]}
                </span>
                {slide.cta && (
                  <button
                    type="button"
                    onClick={() => handleNavigate(slide.cta!.target)}
                    className="inline-flex shrink-0 items-center gap-1 font-semibold text-[#A5B4FC] underline decoration-[#22D3EE]/50 underline-offset-4 transition-colors hover:text-[#22D3EE] cursor-pointer"
                  >
                    <span>{slide.cta[lang]}</span>
                    <ActionArrow className="h-3 w-3" aria-hidden="true" />
                  </button>
                )}
              </motion.div>
            </AnimatePresence>
          </div>
        </div>

        {/* Interactive controls */}
        <div className="flex shrink-0 items-center gap-1.5">
          <div className="hidden items-center gap-1 sm:flex" role="tablist">
            {WELCOME_SLIDES.map((_, i) => (
              <button
                key={i}
                type="button"
                role="tab"
                aria-selected={i === index}
                aria-label={lang === 'ar' ? `الرسالة ${i + 1}` : `Message ${i + 1}`}
                onClick={() => setIndex(i)}
                className={`h-1.5 rounded-full transition-all duration-300 cursor-pointer ${
                  i === index
                    ? 'w-5 bg-gradient-to-r from-[#6366F1] to-[#22D3EE]'
                    : 'w-1.5 bg-[#94A3B8]/40 hover:bg-[#94A3B8]/80'
                }`}
              />
            ))}
          </div>

          <button
            type="button"
            onClick={nextSlide}
            aria-label={lang === 'ar' ? 'الرسالة التالية' : 'Next message'}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#94A3B8] transition-colors hover:bg-[#6366F1]/20 hover:text-[#22D3EE] cursor-pointer"
          >
            <NextChevron className="h-3.5 w-3.5" aria-hidden="true" />
          </button>

          <button
            type="button"
            onClick={() => setDismissed(true)}
            aria-label={lang === 'ar' ? 'إغلاق الشريط الترحيبي' : 'Dismiss welcome bar'}
            className="inline-flex h-6 w-6 items-center justify-center rounded-md text-[#94A3B8] transition-colors hover:bg-white/10 hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="h-3.5 w-3.5" aria-hidden="true" />
          </button>
        </div>
      </div>
    </div>
  );
};
