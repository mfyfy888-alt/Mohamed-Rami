import React, {useEffect} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {CheckCircle2, LogOut} from 'lucide-react';
import {useClientAuth} from '../context/ClientAuthContext';
import {useLanguage} from '../context/LanguageContext';

const TOAST_DURATION_MS = 1350;

export const SignOutToast: React.FC = () => {
  const {signOutNoticeId, clearSignOutNotice} = useClientAuth();
  const {lang} = useLanguage();

  useEffect(() => {
    if (!signOutNoticeId) return;
    const timer = window.setTimeout(() => {
      clearSignOutNotice();
    }, TOAST_DURATION_MS);
    return () => window.clearTimeout(timer);
  }, [signOutNoticeId, clearSignOutNotice]);

  return (
    <div
      aria-live="polite"
      aria-atomic="true"
      className="pointer-events-none fixed inset-x-0 bottom-6 z-[60] flex justify-center px-4"
    >
      <AnimatePresence>
        {signOutNoticeId && (
          <motion.button
            key={signOutNoticeId}
            type="button"
            onClick={clearSignOutNotice}
            initial={{opacity: 0, y: 28, scale: 0.92, filter: 'blur(6px)'}}
            animate={{opacity: 1, y: 0, scale: 1, filter: 'blur(0px)'}}
            exit={{opacity: 0, y: 18, scale: 0.94, filter: 'blur(4px)'}}
            transition={{type: 'spring', stiffness: 420, damping: 28, mass: 0.85}}
            className="pointer-events-auto relative flex items-center gap-3 overflow-hidden rounded-2xl border border-[#22D3EE]/40 bg-[#121A33]/95 px-5 py-3 text-start shadow-[0_12px_40px_rgba(0,0,0,0.55),0_0_24px_rgba(99,102,241,0.28)] backdrop-blur-xl cursor-pointer"
          >
            <motion.span
              initial={{rotate: -25, scale: 0.6}}
              animate={{rotate: 0, scale: 1}}
              transition={{type: 'spring', stiffness: 500, damping: 18}}
              className="flex h-8 w-8 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1]/25 to-[#22D3EE]/25 ring-1 ring-[#22D3EE]/40 text-[#22D3EE]"
            >
              <CheckCircle2 className="h-4.5 w-4.5" aria-hidden="true" />
            </motion.span>
            <div className="min-w-0">
              <p className="text-sm font-bold text-[#F1F5F9] whitespace-nowrap">
                {lang === 'ar' ? 'تم تسجيل الخروج بنجاح' : 'Signed out successfully'}
              </p>
              <p className="flex items-center gap-1 text-[11px] text-[#94A3B8] whitespace-nowrap">
                <LogOut className="h-3 w-3 text-[#818CF8]" aria-hidden="true" />
                <span>
                  {lang === 'ar'
                    ? 'يمكنك تسجيل الدخول مجدداً في أي وقت'
                    : 'You can sign back in anytime'}
                </span>
              </p>
            </div>

            {/* Shrinking timeline progress bar */}
            <motion.span
              initial={{scaleX: 1}}
              animate={{scaleX: 0}}
              transition={{duration: TOAST_DURATION_MS / 1000, ease: 'linear'}}
              style={{transformOrigin: lang === 'ar' ? 'right' : 'left'}}
              className="absolute inset-x-0 bottom-0 h-[3px] bg-gradient-to-r from-[#6366F1] via-[#818CF8] to-[#22D3EE]"
            />
          </motion.button>
        )}
      </AnimatePresence>
    </div>
  );
};
