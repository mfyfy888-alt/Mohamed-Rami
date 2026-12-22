import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {ArrowLeft, ArrowRight, Headphones, MessageSquareText, Plus, X} from 'lucide-react';
import {useLocation} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {WhatsAppIcon} from './SocialIcons';
import {SupportWidget} from './SupportWidget';
import {WorkAIChatWidget} from './WorkAIChatWidget';
import {isAdminPathname} from '../lib/adminRoute';
import {useSupportReplies} from '../context/SupportRepliesContext';

export const FloatingActionHub: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const {settings, buildDynamicWhatsAppUrl} = useSiteData();
  const {pathname} = useLocation();
  const {
    unreadCount,
    threads,
    supportOpen,
    setSupportOpen,
    openSupportToReplies,
    setActiveView,
  } = useSupportReplies();
  const PointerArrow = isRTL ? ArrowLeft : ArrowRight;

  const [menuOpen, setMenuOpen] = useState(false);
  const [chatOpen, setChatOpen] = useState(false);

  useEffect(() => {
    if (!menuOpen) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMenuOpen(false);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [menuOpen]);

  if (isAdminPathname(pathname)) {
    return null;
  }

  const whatsappUrl = buildDynamicWhatsAppUrl(
    settings.contact.defaultWhatsappMessage[lang],
  );

  return (
    <>
      {/* Subtle scrim when speed-dial menu is expanded */}
      <AnimatePresence>
        {menuOpen && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            onClick={() => setMenuOpen(false)}
            className="fixed inset-0 z-30 bg-[#050814]/45 backdrop-blur-[2px]"
            aria-hidden="true"
          />
        )}
      </AnimatePresence>

      {/* Unified Floating Action Hub */}
      <div
        style={{bottom: 'max(1.25rem, env(safe-area-inset-bottom))'}}
        className="hub-float-attn fixed end-4 z-40 flex flex-col items-end gap-3 sm:end-5"
      >
        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{opacity: 0, y: 12}}
              animate={{opacity: 1, y: 0}}
              exit={{opacity: 0, y: 10}}
              transition={{duration: 0.18}}
              className="flex flex-col items-end gap-2.5"
            >
              {/* 1. Technical Support */}
              <motion.button
                type="button"
                initial={{opacity: 0, x: 12, scale: 0.9}}
                animate={{opacity: 1, x: 0, scale: 1}}
                exit={{opacity: 0, x: 8, scale: 0.92}}
                transition={{delay: 0.08}}
                onClick={() => {
                  setMenuOpen(false);
                  setChatOpen(false);
                  if (unreadCount > 0 || threads.some((t) => t.adminReply.trim())) {
                    openSupportToReplies();
                  } else {
                    setActiveView('new');
                    setSupportOpen(true);
                  }
                }}
                className={`group relative inline-flex h-11 items-center gap-2.5 rounded-full border bg-[#121A33]/95 ps-4 pe-1.5 text-xs font-semibold text-[#F1F5F9] shadow-lg shadow-black/50 backdrop-blur-md transition-colors cursor-pointer ${
                  unreadCount > 0
                    ? 'border-emerald-400/70 shadow-emerald-950/60 hover:border-emerald-300'
                    : 'border-[#6366F1]/40 hover:border-[#22D3EE]'
                }`}
              >
                <span className="whitespace-nowrap">
                  {lang === 'ar' ? 'الدعم الفني' : 'Technical Support'}
                </span>
                {unreadCount > 0 && (
                  <span className="flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[10px] font-bold text-white tabular-nums">
                    {unreadCount}
                  </span>
                )}
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#4F46E5] text-white">
                  <Headphones className="h-4 w-4" aria-hidden="true" />
                </span>
              </motion.button>

              {/* 2. Smart AI Assistant */}
              <motion.button
                type="button"
                initial={{opacity: 0, x: 12, scale: 0.9}}
                animate={{opacity: 1, x: 0, scale: 1}}
                exit={{opacity: 0, x: 8, scale: 0.92}}
                transition={{delay: 0.04}}
                onClick={() => {
                  setMenuOpen(false);
                  setSupportOpen(false);
                  setChatOpen(true);
                }}
                className="group inline-flex h-11 items-center gap-2.5 rounded-full border border-[#22D3EE]/45 bg-[#121A33]/95 ps-4 pe-1.5 text-xs font-semibold text-[#F1F5F9] shadow-lg shadow-black/50 backdrop-blur-md transition-colors hover:border-[#22D3EE] cursor-pointer"
              >
                <span className="whitespace-nowrap">
                  {lang === 'ar' ? 'المساعد الذكي' : 'Smart Assistant'}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-gradient-to-br from-[#22D3EE] to-[#6366F1] text-[#0B1020]">
                  <MessageSquareText className="h-4 w-4" aria-hidden="true" />
                </span>
              </motion.button>

              {/* 3. Direct WhatsApp */}
              <motion.a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                initial={{opacity: 0, x: 12, scale: 0.9}}
                animate={{opacity: 1, x: 0, scale: 1}}
                exit={{opacity: 0, x: 8, scale: 0.92}}
                onClick={() => setMenuOpen(false)}
                className="inline-flex h-11 items-center gap-2.5 rounded-full bg-[#25D366] ps-4 pe-1.5 text-xs font-bold text-[#052E16] shadow-lg shadow-emerald-950/60 transition-colors hover:bg-[#1DA851] hover:text-white"
              >
                <span className="whitespace-nowrap">
                  {lang === 'ar' ? 'واتساب مباشر' : 'WhatsApp Direct'}
                </span>
                <span className="flex h-8 w-8 items-center justify-center rounded-full bg-[#052E16]/15">
                  <WhatsAppIcon className="h-4 w-4" />
                </span>
              </motion.a>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main Hub Toggle Row with Interactive Pointer / Live Reply Hint */}
        <div className="flex flex-col-reverse items-end gap-2 sm:flex-row sm:items-center sm:gap-2.5">
          <AnimatePresence>
            {!menuOpen && !chatOpen && !supportOpen && (
              <motion.button
                type="button"
                initial={{opacity: 0, y: 6, scale: 0.9}}
                animate={{opacity: 1, y: 0, scale: 1}}
                exit={{opacity: 0, y: 4, scale: 0.9}}
                transition={{duration: 0.25}}
                whileHover={{scale: 1.05}}
                whileTap={{scale: 0.96}}
                onClick={() => {
                  if (unreadCount > 0) {
                    openSupportToReplies();
                  } else {
                    setMenuOpen(true);
                  }
                }}
                className={`group inline-flex h-8 items-center gap-1 rounded-full border px-2.5 text-[11px] font-bold shadow-lg backdrop-blur-md transition-colors whitespace-nowrap cursor-pointer sm:h-9 sm:gap-1.5 sm:px-3.5 sm:text-xs ${
                  unreadCount > 0
                    ? 'border-emerald-400/75 bg-gradient-to-r from-[#07262A] to-[#112A48] text-emerald-200 shadow-emerald-950/60 hover:border-emerald-300'
                    : 'border-[#22D3EE]/50 bg-[#121A33]/95 text-[#F1F5F9] shadow-black/40 hover:border-[#22D3EE]'
                }`}
              >
                {unreadCount > 0 ? (
                  <>
                    <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
                    <span>
                      {lang === 'ar'
                        ? `رد جديد من الدعم (${unreadCount})`
                        : `New support reply (${unreadCount})`}
                    </span>
                  </>
                ) : (
                  <>
                    <span>{lang === 'ar' ? 'اضغط هنا' : 'Click here'}</span>
                    <motion.span
                      aria-hidden="true"
                      animate={{x: isRTL ? [0, -3, 0] : [0, 3, 0]}}
                      transition={{duration: 1.15, repeat: Infinity, ease: 'easeInOut'}}
                      className="hidden items-center text-[#22D3EE] sm:flex"
                    >
                      <PointerArrow className="h-3.5 w-3.5" />
                    </motion.span>
                    <motion.span
                      aria-hidden="true"
                      animate={{y: [0, 3, 0]}}
                      transition={{duration: 1.15, repeat: Infinity, ease: 'easeInOut'}}
                      className="flex items-center text-[#22D3EE] sm:hidden"
                    >
                      ↓
                    </motion.span>
                  </>
                )}
              </motion.button>
            )}
          </AnimatePresence>

          {/* Main Hub Toggle Button */}
          <motion.button
            type="button"
            whileHover={{scale: 1.06}}
            whileTap={{scale: 0.94}}
            onClick={() => {
              if (chatOpen) {
                setChatOpen(false);
                return;
              }
              if (supportOpen) {
                setSupportOpen(false);
                return;
              }
              setMenuOpen((prev) => !prev);
            }}
            aria-expanded={menuOpen}
            aria-label={
              menuOpen
                ? lang === 'ar'
                  ? 'إغلاق قائمة التواصل'
                  : 'Close quick actions'
                : unreadCount > 0
                  ? lang === 'ar'
                    ? `لديك ${unreadCount} رد جديد من الدعم الفني`
                    : `${unreadCount} new support replies`
                  : lang === 'ar'
                    ? 'فتح قائمة التواصل والمساعدة'
                    : 'Open quick contact & help'
            }
            className={`relative inline-flex h-14 w-14 shrink-0 items-center justify-center rounded-full border text-white transition-shadow cursor-pointer ${
              unreadCount > 0 && !menuOpen && !chatOpen && !supportOpen
                ? 'border-emerald-300/80 bg-gradient-to-br from-emerald-500 via-[#0891B2] to-[#4F46E5] shadow-[0_12px_34px_rgba(16,185,129,0.55)] hub-glow-pulse'
                : `border-[#22D3EE]/55 bg-gradient-to-br from-[#4F46E5] via-[#6366F1] to-[#0891B2] shadow-[0_12px_32px_rgba(99,102,241,0.5)] hover:shadow-[0_14px_38px_rgba(34,211,238,0.5)] ${
                    !menuOpen && !chatOpen && !supportOpen ? 'hub-glow-pulse' : ''
                  }`
            }`}
          >
            {!menuOpen && !chatOpen && !supportOpen && (
              <span
                aria-hidden="true"
                className={`pointer-events-none absolute inset-0 rounded-full border animate-ping opacity-25 ${
                  unreadCount > 0 ? 'border-emerald-300/80' : 'border-[#22D3EE]/60'
                }`}
              />
            )}
            {unreadCount > 0 && !supportOpen && (
              <span
                aria-hidden="true"
                className="absolute -top-1 -end-1 z-10 flex h-6 min-w-[24px] items-center justify-center rounded-full bg-red-500 px-1.5 text-[11px] font-extrabold text-white ring-2 ring-[#0B1020] shadow-md tabular-nums"
              >
                {unreadCount}
              </span>
            )}
            <motion.span
              animate={{rotate: menuOpen || chatOpen || supportOpen ? 180 : 0}}
              transition={{duration: 0.22}}
              className="flex items-center justify-center"
            >
              {menuOpen || chatOpen || supportOpen ? (
                <X className="h-6 w-6" aria-hidden="true" />
              ) : unreadCount > 0 ? (
                <Headphones className="h-6 w-6" aria-hidden="true" />
              ) : (
                <Plus className="h-6 w-6" aria-hidden="true" />
              )}
            </motion.span>
          </motion.button>
        </div>
      </div>

      {/* Controlled Support & AI Chat Modals */}
      <SupportWidget
        open={supportOpen}
        onOpenChange={setSupportOpen}
        hideTrigger
      />
      <WorkAIChatWidget
        open={chatOpen}
        onOpenChange={setChatOpen}
        hideTrigger
      />
    </>
  );
};
