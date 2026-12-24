import React, {useEffect, useRef, useState} from 'react';
import {useNavigate} from 'react-router-dom';
import {AnimatePresence, motion} from 'framer-motion';
import {
  Bell,
  CheckCheck,
  CheckCircle2,
  Gift,
  PackageCheck,
  Trash2,
  Wrench,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {
  deleteClientNotification,
  markAllClientNotificationsRead,
  markClientNotificationRead,
  playGentleNotificationChime,
  subscribeClientNotifications,
  type ClientNotificationDoc,
  type ClientNotificationType,
} from '../lib/notificationsService';

function getNotificationIcon(type: ClientNotificationType) {
  switch (type) {
    case 'referral_reward':
      return <Gift className="h-4 w-4 text-amber-300" aria-hidden="true" />;
    case 'maintenance_updated':
      return <Wrench className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />;
    case 'project_delivered':
    case 'stage_changed':
      return <PackageCheck className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />;
    case 'request_approved':
    case 'payment_verified':
    default:
      return <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />;
  }
}

export const ClientNotificationsBell: React.FC = () => {
  const {lang} = useLanguage();
  const {user} = useClientAuth();
  const navigate = useNavigate();

  const [items, setItems] = useState<ClientNotificationDoc[]>([]);
  const [open, setOpen] = useState(false);
  const [liveToast, setLiveToast] = useState<ClientNotificationDoc | null>(null);
  const panelRef = useRef<HTMLDivElement | null>(null);
  const initializedRef = useRef(false);
  const seenIdsRef = useRef<Set<string>>(new Set());

  useEffect(() => {
    if (!user?.uid) {
      setItems([]);
      setLiveToast(null);
      initializedRef.current = false;
      seenIdsRef.current = new Set();
      return;
    }

    const unsub = subscribeClientNotifications(user.uid, (list) => {
      setItems(list);

      if (!initializedRef.current) {
        initializedRef.current = true;
        seenIdsRef.current = new Set(list.map((i) => i.id));
        return;
      }

      const freshUnread = list.find((i) => !i.read && !seenIdsRef.current.has(i.id));
      seenIdsRef.current = new Set(list.map((i) => i.id));
      if (freshUnread) {
        playGentleNotificationChime();
        setLiveToast(freshUnread);
      }
    });

    return () => unsub();
  }, [user?.uid]);

  useEffect(() => {
    if (!liveToast) return;
    const timer = window.setTimeout(() => setLiveToast(null), 6500);
    return () => window.clearTimeout(timer);
  }, [liveToast]);

  useEffect(() => {
    if (!open) return;
    const onPointerDown = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', onPointerDown);
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.removeEventListener('mousedown', onPointerDown);
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [open]);

  if (!user) return null;

  const unreadCount = items.filter((i) => !i.read).length;

  const handleOpenItem = async (item: ClientNotificationDoc) => {
    if (!item.read) {
      void markClientNotificationRead(item.id);
    }
    setOpen(false);
    setLiveToast(null);
    navigate(item.linkPath || '/portal');
  };

  return (
    <div ref={panelRef} className="relative shrink-0">
      <button
        type="button"
        onClick={() => setOpen((prev) => !prev)}
        aria-expanded={open}
        aria-label={
          lang === 'ar'
            ? `الإشعارات (${unreadCount})`
            : `Notifications (${unreadCount})`
        }
        className="relative inline-flex h-9 w-9 items-center justify-center rounded-full border border-[#6366F1]/30 bg-[#121A33] text-[#CBD5E1] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
      >
        <Bell className="h-4 w-4" aria-hidden="true" />
        {unreadCount > 0 && (
          <span className="absolute -top-1 -end-1 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-[#22D3EE] px-1 text-[10px] font-bold text-[#06121C] tabular-nums">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown notifications panel */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{opacity: 0, y: 6, scale: 0.98}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 4, scale: 0.98}}
            transition={{duration: 0.16}}
            className="fixed inset-x-3 top-18 z-50 max-h-[72svh] overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#121A33]/98 shadow-2xl shadow-black/55 backdrop-blur-xl sm:absolute sm:inset-x-auto sm:end-0 sm:top-full sm:mt-2.5 sm:w-88"
          >
            <div className="flex items-center justify-between gap-2 border-b border-[#6366F1]/20 px-4 py-3">
              <div className="flex items-center gap-2">
                <Bell className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
                <h3 className="text-sm font-bold text-[#F1F5F9]">
                  {lang === 'ar' ? 'الإشعارات' : 'Notifications'}
                </h3>
                {unreadCount > 0 && (
                  <span className="rounded-md bg-[#22D3EE]/15 px-1.5 py-0.5 text-[10px] font-bold text-[#22D3EE] tabular-nums">
                    {unreadCount}
                  </span>
                )}
              </div>
              {unreadCount > 0 && (
                <button
                  type="button"
                  onClick={() => void markAllClientNotificationsRead(items)}
                  className="inline-flex items-center gap-1 text-[11px] font-medium text-[#22D3EE] hover:underline cursor-pointer"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'قراءة الكل' : 'Mark all'}</span>
                </button>
              )}
            </div>

            <div className="max-h-[58svh] overflow-y-auto divide-y divide-[#6366F1]/14">
              {items.length === 0 ? (
                <div className="px-5 py-10 text-center text-xs text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'لا توجد إشعارات حالياً. أي موافقة أو تحديث لمشروعك هيظهر هنا فوراً.'
                    : 'No notifications yet. Approvals and project updates appear here live.'}
                </div>
              ) : (
                items.map((item) => {
                  const dateLabel = item.createdAt?.toDate
                    ? item.createdAt.toDate().toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
                        month: 'short',
                        day: 'numeric',
                        hour: '2-digit',
                        minute: '2-digit',
                      })
                    : '';
                  return (
                    <div
                      key={item.id}
                      className={`group flex items-start gap-2.5 px-4 py-3 transition-colors ${
                        item.read ? 'bg-transparent' : 'bg-[#6366F1]/10'
                      }`}
                    >
                      <span className="mt-0.5 flex h-8 w-8 shrink-0 items-center justify-center rounded-xl border border-[#6366F1]/25 bg-[#0B1020]">
                        {getNotificationIcon(item.type)}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleOpenItem(item)}
                        className="min-w-0 flex-1 text-start cursor-pointer"
                      >
                        <p className="text-xs font-bold leading-snug text-[#F1F5F9]">
                          {item.title[lang]}
                        </p>
                        <p className="mt-0.5 text-[11px] leading-relaxed text-[#94A3B8]">
                          {item.body[lang]}
                        </p>
                        {dateLabel && (
                          <p className="mt-1 text-[10px] text-[#64748B] tabular-nums">
                            {dateLabel}
                          </p>
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteClientNotification(item.id)}
                        aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                        className="rounded-md p-1 text-[#64748B] hover:text-red-400 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </motion.div>
        )}
      </AnimatePresence>

      {/* Calm live toast when a new update arrives while browsing */}
      <AnimatePresence>
        {liveToast && (
          <motion.div
            initial={{opacity: 0, y: -12}}
            animate={{opacity: 1, y: 0}}
            exit={{opacity: 0, y: -10}}
            transition={{duration: 0.22}}
            role="status"
            aria-live="polite"
            className="fixed inset-x-3 top-20 z-[60] mx-auto max-w-md rounded-2xl border border-[#22D3EE]/45 bg-[#121A33]/98 p-3.5 shadow-2xl shadow-black/50 backdrop-blur-xl sm:inset-x-auto sm:end-5 sm:top-20"
          >
            <div className="flex items-start gap-3">
              <span className="mt-0.5 flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border border-[#22D3EE]/35 bg-[#0B1020]">
                {getNotificationIcon(liveToast.type)}
              </span>
              <button
                type="button"
                onClick={() => void handleOpenItem(liveToast)}
                className="min-w-0 flex-1 text-start cursor-pointer"
              >
                <p className="text-xs font-bold text-[#F1F5F9]">
                  {liveToast.title[lang]}
                </p>
                <p className="mt-0.5 line-clamp-2 text-[11px] leading-relaxed text-[#CBD5E1]">
                  {liveToast.body[lang]}
                </p>
                <span className="mt-1 inline-block text-[11px] font-semibold text-[#22D3EE]">
                  {lang === 'ar' ? 'افتح بوابة العميل ←' : 'Open Client Portal →'}
                </span>
              </button>
              <button
                type="button"
                onClick={() => setLiveToast(null)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Dismiss'}
                className="rounded-lg p-1 text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};
