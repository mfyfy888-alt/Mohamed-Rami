import React, {useCallback, useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  BellRing,
  ExternalLink,
  PackageCheck,
  X,
} from 'lucide-react';
import {useLocation, useNavigate} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {useSupportReplies} from '../context/SupportRepliesContext';
import {
  subscribeClientPaymentRequests,
  type PaymentRequestDoc,
} from '../lib/paymentService';
import {isAdminPathname} from '../lib/adminRoute';

const SEEN_DELIVERIES_KEY = 'mr_seen_deliveries_v1';

function readSeenDeliveries(): Record<string, string> {
  try {
    const raw = window.localStorage.getItem(SEEN_DELIVERIES_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw) as unknown;
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as Record<string, string>;
    }
    return {};
  } catch {
    return {};
  }
}

function writeSeenDelivery(orderId: string, version: string): Record<string, string> {
  const current = readSeenDeliveries();
  const next = {...current, [orderId]: version};
  try {
    window.localStorage.setItem(SEEN_DELIVERIES_KEY, JSON.stringify(next));
  } catch {
    // Ignore storage quota or restricted-mode errors
  }
  return next;
}

function getDeliveryVersion(order: PaymentRequestDoc): string {
  const updatedMs = order.updatedAt?.toMillis?.() ?? 0;
  return `${order.status}:${order.projectStage || ''}:${updatedMs}`;
}

function getSafeExternalUrl(url?: string): string {
  if (!url) return '';
  const trimmed = url.trim();
  if (trimmed.startsWith('https://') || trimmed.startsWith('http://')) {
    return trimmed;
  }
  return '';
}

function playSoftDeliveryChime(): void {
  try {
    const AudioCtx =
      window.AudioContext ||
      (window as unknown as {webkitAudioContext?: typeof AudioContext}).webkitAudioContext;
    if (!AudioCtx) return;
    const ctx = new AudioCtx();
    const now = ctx.currentTime;
    const notes = [
      {freq: 523.25, start: 0, dur: 0.16}, // C5
      {freq: 659.25, start: 0.1, dur: 0.18}, // E5
      {freq: 783.99, start: 0.21, dur: 0.3}, // G5
    ];
    notes.forEach(({freq, start, dur}) => {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.type = 'triangle';
      osc.frequency.setValueAtTime(freq, now + start);
      gain.gain.setValueAtTime(0.0001, now + start);
      gain.gain.exponentialRampToValueAtTime(0.24, now + start + 0.015);
      gain.gain.exponentialRampToValueAtTime(0.0001, now + start + dur);
      osc.connect(gain);
      gain.connect(ctx.destination);
      osc.start(now + start);
      osc.stop(now + start + dur + 0.03);
    });
    window.setTimeout(() => {
      void ctx.close().catch(() => {});
    }, 1000);
  } catch {
    // Ignore autoplay restrictions
  }
}

export const DeliveryNotificationBanner: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const {user} = useClientAuth();
  const {pathname} = useLocation();
  const navigate = useNavigate();
  const {
    latestUnreadThread,
    unreadCount,
    bannerDismissed: supportBannerDismissed,
    supportOpen,
  } = useSupportReplies();

  const isAdmin = isAdminPathname(pathname);
  const [orders, setOrders] = useState<PaymentRequestDoc[]>([]);
  const [seenMap, setSeenMap] = useState<Record<string, string>>(() => readSeenDeliveries());

  const initializedRef = useRef(false);
  const prevVersionsRef = useRef<Record<string, string>>({});

  useEffect(() => {
    if (isAdmin || !user?.uid) {
      setOrders([]);
      initializedRef.current = false;
      prevVersionsRef.current = {};
      return;
    }

    const unsub = subscribeClientPaymentRequests(user.uid, (list) => {
      const deliveredNow = list.filter(
        (ord) => ord.status === 'completed' || ord.projectStage === 'delivered',
      );
      const nextVersions: Record<string, string> = {};
      let hasNewLiveDelivery = false;

      for (const ord of deliveredNow) {
        const ver = getDeliveryVersion(ord);
        nextVersions[ord.id] = ver;
        if (initializedRef.current && prevVersionsRef.current[ord.id] !== ver) {
          hasNewLiveDelivery = true;
        }
      }

      prevVersionsRef.current = nextVersions;
      initializedRef.current = true;
      setOrders(list);

      if (hasNewLiveDelivery) {
        playSoftDeliveryChime();
      }
    });

    return () => {
      unsub();
    };
  }, [isAdmin, user?.uid]);

  const latestUnreadDelivery = useMemo<PaymentRequestDoc | null>(() => {
    const unread = orders.filter((ord) => {
      const isDelivered = ord.status === 'completed' || ord.projectStage === 'delivered';
      if (!isDelivered) return false;
      return seenMap[ord.id] !== getDeliveryVersion(ord);
    });
    if (unread.length === 0) return null;
    return unread.sort(
      (a, b) => (b.updatedAt?.toMillis?.() ?? 0) - (a.updatedAt?.toMillis?.() ?? 0),
    )[0];
  }, [orders, seenMap]);

  const dismissCurrent = useCallback(() => {
    if (!latestUnreadDelivery) return;
    const version = getDeliveryVersion(latestUnreadDelivery);
    setSeenMap(writeSeenDelivery(latestUnreadDelivery.id, version));
  }, [latestUnreadDelivery]);

  const handleOpenPortal = useCallback(() => {
    if (!latestUnreadDelivery) return;
    const version = getDeliveryVersion(latestUnreadDelivery);
    setSeenMap(writeSeenDelivery(latestUnreadDelivery.id, version));
    if (pathname !== '/portal') {
      navigate('/portal');
    } else {
      window.scrollTo({top: 0, behavior: 'smooth'});
    }
  }, [latestUnreadDelivery, navigate, pathname]);

  const supportBannerVisible =
    !isAdmin &&
    Boolean(latestUnreadThread) &&
    unreadCount > 0 &&
    !supportBannerDismissed &&
    !supportOpen;

  const visible = !isAdmin && Boolean(user) && Boolean(latestUnreadDelivery);
  const safeDeliveryUrl = getSafeExternalUrl(latestUnreadDelivery?.deliveryUrl);
  const notesPreview =
    latestUnreadDelivery?.deliveryNotes?.trim().replace(/\s+/g, ' ') ?? '';
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  return (
    <AnimatePresence>
      {visible && latestUnreadDelivery && (
        <motion.div
          key={`${latestUnreadDelivery.id}-${getDeliveryVersion(latestUnreadDelivery)}`}
          initial={{opacity: 0, y: -38}}
          animate={{opacity: 1, y: 0}}
          exit={{opacity: 0, y: -28}}
          transition={{type: 'spring', stiffness: 360, damping: 28}}
          role="status"
          aria-live="polite"
          className={`fixed inset-x-0 z-[56] overflow-hidden border-b border-[#22D3EE]/50 bg-gradient-to-r from-[#071928]/98 via-[#0B2340]/98 to-[#131C46]/98 text-white shadow-[0_14px_40px_rgba(0,0,0,0.52),0_4px_26px_rgba(34,211,238,0.28)] backdrop-blur-xl ${
            supportBannerVisible ? 'top-[76px] sm:top-[80px]' : 'top-0'
          }`}
        >
          {/* Ambient sweeping sheen */}
          <motion.div
            aria-hidden="true"
            animate={{x: ['-120%', '180%']}}
            transition={{duration: 4.6, repeat: Infinity, repeatDelay: 1.5, ease: 'easeInOut'}}
            className="pointer-events-none absolute inset-y-0 w-1/3 skew-x-[-20deg] bg-gradient-to-r from-transparent via-[#22D3EE]/20 to-transparent"
          />

          {/* Glowing animated bottom accent line */}
          <motion.div
            aria-hidden="true"
            animate={{backgroundPosition: ['0% 50%', '200% 50%']}}
            transition={{duration: 3.8, repeat: Infinity, ease: 'linear'}}
            style={{backgroundSize: '200% 100%'}}
            className="pointer-events-none absolute inset-x-0 bottom-0 h-[2px] bg-gradient-to-r from-[#22D3EE] via-emerald-400 to-[#22D3EE]"
          />

          <div className="relative mx-auto flex max-w-6xl flex-col gap-2.5 px-3.5 py-2.5 sm:flex-row sm:items-center sm:justify-between sm:gap-4 sm:px-6 lg:px-8">
            <div className="flex min-w-0 flex-1 items-start gap-3 sm:items-center">
              <span className="relative mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#22D3EE] to-emerald-400 text-[#052026] shadow-[0_0_20px_rgba(34,211,238,0.45)] sm:mt-0 sm:h-10 sm:w-10">
                <span
                  aria-hidden="true"
                  className="absolute inset-0 rounded-xl border border-[#22D3EE]/70 animate-ping opacity-40"
                />
                <PackageCheck className="relative h-4.5 w-4.5 sm:h-5 sm:w-5" aria-hidden="true" />
              </span>

              <div className="min-w-0 flex-1">
                <div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
                  <span className="inline-flex items-center gap-1 text-xs font-extrabold tracking-wide text-[#22D3EE] sm:text-[13px]">
                    <BellRing className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    {lang === 'ar'
                      ? 'تم تسليم باقتك بنجاح!'
                      : 'Your package has been delivered!'}
                  </span>
                  <span className="hidden h-1 w-1 rounded-full bg-emerald-400/70 sm:inline-block" />
                  <span className="truncate text-xs font-semibold text-white/95 sm:text-[13px]">
                    {latestUnreadDelivery.packageName[lang]}
                  </span>
                </div>
                <p className="mt-0.5 truncate text-[11px] text-cyan-100/85 sm:text-xs">
                  {notesPreview ||
                    (lang === 'ar'
                      ? 'افتح بوابتك الآن لمعاينة رابط الموقع النهائي ومشاركة تقييمك.'
                      : 'Open your client portal to view your final site link and leave a review.')}
                </p>
              </div>

              <button
                type="button"
                onClick={dismissCurrent}
                aria-label={lang === 'ar' ? 'إغلاق الإشعار' : 'Dismiss notification'}
                className="inline-flex h-7 w-7 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white cursor-pointer sm:hidden"
              >
                <X className="h-3.5 w-3.5" aria-hidden="true" />
              </button>
            </div>

            <div className="flex shrink-0 items-center gap-2 sm:gap-2">
              {safeDeliveryUrl && (
                <a
                  href={safeDeliveryUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-8 flex-1 items-center justify-center gap-1.5 rounded-full border border-[#22D3EE]/50 bg-[#22D3EE]/15 px-3 text-[11px] font-bold text-[#E0F2FE] transition-colors hover:bg-[#22D3EE]/25 whitespace-nowrap sm:h-9 sm:flex-none sm:px-3.5 sm:text-xs"
                >
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>{lang === 'ar' ? 'زيارة الموقع' : 'Open Site'}</span>
                </a>
              )}

              <button
                type="button"
                onClick={handleOpenPortal}
                className="inline-flex h-8 flex-1 items-center justify-center gap-1 rounded-full bg-gradient-to-r from-[#22D3EE] to-emerald-400 px-3.5 text-[11px] font-extrabold text-[#041A21] shadow-[0_6px_18px_rgba(34,211,238,0.3)] transition-transform hover:scale-[1.03] active:scale-[0.98] whitespace-nowrap cursor-pointer sm:h-9 sm:flex-none sm:gap-1.5 sm:px-4 sm:text-xs"
              >
                <span>
                  {pathname === '/portal'
                    ? lang === 'ar'
                      ? 'حسناً — عرض الطلب'
                      : 'Got it'
                    : lang === 'ar'
                      ? 'عرض في بوابتي'
                      : 'Open Portal'}
                </span>
                <ArrowIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </button>

              <button
                type="button"
                onClick={dismissCurrent}
                aria-label={lang === 'ar' ? 'إغلاق الإشعار' : 'Dismiss notification'}
                className="hidden h-8 w-8 shrink-0 items-center justify-center rounded-full border border-white/15 bg-white/5 text-white/80 transition-colors hover:bg-white/15 hover:text-white cursor-pointer sm:inline-flex"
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
