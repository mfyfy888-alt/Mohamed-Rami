import React from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {ArrowLeft, ArrowRight, BellRing, Headphones, X} from 'lucide-react';
import {useLocation} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';
import {useSupportReplies} from '../context/SupportRepliesContext';
import {isAdminPathname} from '../lib/adminRoute';

export const SupportReplyBanner: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const {pathname} = useLocation();
  const {
    latestUnreadThread,
    unreadCount,
    bannerDismissed,
    dismissBanner,
    openSupportToReplies,
    supportOpen,
  } = useSupportReplies();

  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
  const visible =
    !isAdminPathname(pathname) &&
    Boolean(latestUnreadThread) &&
    unreadCount > 0 &&
    !bannerDismissed &&
    !supportOpen;

  const previewText = latestUnreadThread?.adminReply.trim().replace(/\s+/g, ' ') ?? '';

  return (
    <AnimatePresence>
      {visible && latestUnreadThread && (
        <motion.div
          key={`${latestUnreadThread.id}-${latestUnreadThread.replyCount}`}
          initial={{opacity: 0, y: -36}}
          animate={{opacity: 1, y: 0}}
          exit={{opacity: 0, y: -28}}
          transition={{type: 'spring', stiffness: 360, damping: 28}}
          role="status"
          aria-live="polite"
          className="fixed inset-x-0 top-0 z-[55] overflow-hidden border-b border-emerald-400/45 bg-gradient-to-r from-[#071A26]/98 via-[#0B2239]/98 to-[#111C42]/98 text-white shadow-[0_14px_40px_rgba(0,0,0,0.5),0_4px_24px_rgba(16,185,129,0.28)] backdrop-blur-xl"
        >
          {/* Ambient sweeping sheen */}
          <motion.div
            aria-hidden="true"
            animate={{x: ['-120%', '180%']}}
            transition={{duration: 4.8, repeat: Infinity, repeatDelay: 1.4, ease: 'easeInOut'}}
            className="pointer-events-none absolute inset-y-0 w-1/3 bg-gradient-to-r from-transparent via-emerald-300/18 to-transparent skew-x-[-20deg]"
          />

          {/* Glowing animated bottom accent line */}
          <motion.div
            aria-hidden="true"
            animate={{backgroundPosition: ['0% 50%', '200% 50%']}}
            transition={{duration: 4, repeat: Infinity, ease: 'linear'}}
            style={{backgroundSize: '200% 100%'}}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-emerald-400 via-[#22D3EE] to-emerald-400"
          />

          <div className="relative mx-auto flex max-w-6xl items-center justify-between gap-2.5 px-3 py-2.5 sm:gap-4 sm:px-6 lg:px-8">
            <button
              type="button"
              onClick={openSupportToReplies}
              className="group flex min-w-0 flex-1 items-center gap-3 text-start cursor-pointer"
            >
              {/* Pulsing icon cluster */}
              <span className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-emerald-400 to-[#22D3EE] text-[#052026] shadow-[0_0_20px_rgba(52,211,153,0.45)] sm:h-10 sm:w-10">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-xl border border-emerald-300/70 animate-ping opacity-45"
                />
                <Headphones className="relative h-4 w-4 sm:h-5 sm:w-5" aria-hidden="true" />
                <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-extrabold text-white ring-2 ring-[#071A26] tabular-nums">
                  {unreadCount}
                </span>
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold tracking-wide text-emerald-300 sm:text-[13px]">
                    <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {lang === 'ar'
                      ? 'تم الرد على استفسارك!'
                      : 'Support replied to your inquiry!'}
                  </span>
                  <span className="hidden h-1 w-1 rounded-full bg-emerald-400/70 sm:inline-block" />
                  <span className="text-xs font-semibold text-white/95 sm:text-[13px]">
                    {lang === 'ar'
                      ? 'خش شوف الدعم الفني — وصلك رد جديد الآن'
                      : 'Open Technical Support to read the new reply'}
                  </span>
                </div>
                {previewText && (
                  <p className="mt-0.5 truncate text-[11px] text-cyan-100/80 sm:text-xs">
                    {previewText}
                  </p>
                )}
              </div>
            </button>

            <div className="flex shrink-0 items-center gap-1.5 sm:gap-2">
              <button
                type="button"
                onClick={openSupportToReplies}
                className="inline-flex h-8 shrink-0 items-center gap-1 rounded-full bg-gradient-to-r from-emerald-400 to-[#22D3EE] px-3 text-[11px] font-extrabold text-[#041A21] shadow-[0_6px_18px_rgba(34,211,238,0.3)] transition-transform hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap cursor-pointer sm:h-9 sm:gap-1.5 sm:px-4 sm:text-xs"
              >
                <span>{lang === 'ar' ? 'شوف الرد' : 'View Reply'}</span>
                <ArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={dismissBanner}
                aria-label={lang === 'ar' ? 'إخفاء التنبيه' : 'Dismiss alert'}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white cursor-pointer sm:h-8 sm:w-8"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>
          </div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
