import React, {useCallback, useEffect, useState} from 'react';
import {AlertCircle, Calendar, CheckCircle2, Loader2, RefreshCw, Trash2} from 'lucide-react';
import {collection, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {db} from '../../lib/firebase';
import {useLanguage} from '../../context/LanguageContext';
import {useSiteData} from '../../context/SiteDataContext';
import {
  BOOKING_STATUS_META,
  BOOKING_TOPIC_LABELS,
  deleteBookingAdmin,
  fetchBookingsAdmin,
  updateBookingStatusAdmin,
  type BookingDoc,
  type BookingStatus,
} from '../../lib/bookingsService';
import {
  fetchWhatsAppGatewayStatus,
  sendWhatsAppBackgroundMessage,
} from '../../lib/whatsappService';
import {WhatsAppIcon} from '../SocialIcons';
import {logTeamAction, type TeamActor} from '../../lib/teamService';

const STATUS_OPTIONS: BookingStatus[] = ['pending', 'confirmed', 'completed', 'cancelled'];

interface BookingsAdminTabProps {
  teamActor?: TeamActor | null;
}

export const BookingsAdminTab: React.FC<BookingsAdminTabProps> = ({teamActor}) => {
  const canDelete = true;
  const {lang} = useLanguage();
  const {buildDynamicWhatsAppUrl} = useSiteData();
  const [bookings, setBookings] = useState<BookingDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | BookingStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [waConnected, setWaConnected] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'info' | 'error'; text: string} | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchBookingsAdmin();
      setBookings(list);
    } catch {
      setBookings([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'bookings'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setBookings(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<BookingDoc, 'id'>),
          })),
        );
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    let active = true;
    fetchWhatsAppGatewayStatus()
      .then((gw) => {
        if (active) setWaConnected(gw.status === 'connected');
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, []);

  const buildBookingMessage = (b: BookingDoc, status: BookingStatus): string => {
    const topicLabel = BOOKING_TOPIC_LABELS[b.topic][lang];
    if (status === 'completed') {
      return lang === 'ar'
        ? `مرحباً ${b.name}، شكراً لتواصلك في مكالمة (${topicLabel}) يوم ${b.date}. تم تسجيل الموعد كمكتمل — جاهز دائماً لمتابعة تفاصيل مشروعك!`
        : `Hi ${b.name}, thanks for joining our call (${topicLabel}) on ${b.date}. The appointment is now marked completed — feel free to reach out anytime!`;
    }
    return lang === 'ar'
      ? `مرحباً ${b.name}، تم تأكيد موعد مكالمتك بخصوص (${topicLabel}) يوم ${b.date} الساعة ${b.timeSlot}. في انتظارك!`
      : `Hi ${b.name}, your call booking regarding (${topicLabel}) on ${b.date} at ${b.timeSlot} is confirmed. Looking forward to speaking with you!`;
  };

  const handleStatusChange = async (id: string, next: BookingStatus) => {
    const target = bookings.find((b) => b.id === id);
    setBusyId(id);
    setFeedback(null);
    try {
      await updateBookingStatusAdmin(id, next);
      setBookings((prev) => prev.map((b) => (b.id === id ? {...b, status: next} : b)));
      void logTeamAction(
        teamActor,
        `تحديث حجز مكالمة → ${BOOKING_STATUS_META[next].ar}`,
        target?.name || id,
      );

      if (target && (next === 'confirmed' || next === 'completed')) {
        if (waConnected) {
          const msg = buildBookingMessage(target, next);
          const res = await sendWhatsAppBackgroundMessage(target.phone, msg, {
            name: target.name,
            source: 'auto',
          });
          if (res.ok) {
            setFeedback({
              type: 'success',
              text:
                lang === 'ar'
                  ? `تم تحديث حالة الحجز إلى «${BOOKING_STATUS_META[next].ar}» وإرسال إشعار واتساب تلقائياً للعميل ✓`
                  : `Booking updated to "${BOOKING_STATUS_META[next].en}" and WhatsApp notice sent automatically.`,
            });
          } else {
            setWaConnected(false);
            setFeedback({
              type: 'info',
              text:
                lang === 'ar'
                  ? `تم تحديث حالة الحجز — تعذر الإرسال التلقائي، اضغط «تأكيد واتساب» لإبلاغ العميل يدوياً.`
                  : `Booking updated — auto-send failed. Click WhatsApp to notify the client manually.`,
            });
          }
        } else {
          setFeedback({
            type: 'info',
            text:
              lang === 'ar'
                ? `تم تحديث حالة الحجز إلى «${BOOKING_STATUS_META[next].ar}» — بوابة واتساب غير متصلة، اضغط «تأكيد واتساب» للإرسال اليدوي.`
                : `Booking updated — WhatsApp gateway is disconnected; click WhatsApp to send manually.`,
          });
        }
      } else {
        setFeedback({
          type: 'success',
          text:
            lang === 'ar'
              ? `تم تحديث حالة الحجز بنجاح.`
              : `Booking status updated.`,
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تحديث حالة الحجز.' : 'Could not update booking status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteBookingAdmin(id);
      setBookings((prev) => prev.filter((b) => b.id !== id));
      setConfirmDeleteId(null);
    } finally {
      setBusyId(null);
    }
  };

  const filtered =
    filter === 'all' ? bookings : bookings.filter((b) => b.status === filter);

  const buildReplyUrl = (b: BookingDoc) => {
    const cleanPhone = b.phone.replace(/[^\d]/g, '');
    const intl = cleanPhone.startsWith('01') ? `20${cleanPhone.slice(1)}` : cleanPhone;
    const msg = encodeURIComponent(
      `مرحباً ${b.name}، بخصوص حجز موعد الاستشارة (${BOOKING_TOPIC_LABELS[b.topic].ar}) يوم ${b.date} الساعة ${b.timeSlot}. الموعد مؤكد من جانبي، في انتظارك!`,
    );
    return intl.length >= 10
      ? `https://wa.me/${intl}?text=${msg}`
      : buildDynamicWhatsAppUrl(`بخصوص حجز موعد ${b.name}`);
  };

  return (
    <div className="space-y-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <Calendar className="h-5 w-5 text-[#22D3EE]" />
          <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
            {lang === 'ar'
              ? `حجوزات المواعيد والمكالمات (${bookings.length})`
              : `Consultation Bookings (${bookings.length})`}
          </h2>
        </div>
        <button
          type="button"
          onClick={() => void load()}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3 text-xs font-medium text-[#CBD5E1] hover:border-[#22D3EE] cursor-pointer"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs sm:text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-200'
              : feedback.type === 'info'
                ? 'border-[#22D3EE]/35 bg-[#22D3EE]/10 text-[#E0F2FE]'
                : 'border-red-500/40 bg-red-950/30 text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Filters */}
      <div className="flex flex-wrap gap-1.5 rounded-xl border border-[#6366F1]/18 bg-[#121A33] p-1 w-fit">
        {(['all', ...STATUS_OPTIONS] as const).map((st) => (
          <button
            key={st}
            type="button"
            onClick={() => setFilter(st)}
            className={`h-8 rounded-lg px-3 text-xs font-medium cursor-pointer ${
              filter === st
                ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            {st === 'all' ? (lang === 'ar' ? 'الكل' : 'All') : BOOKING_STATUS_META[st][lang]}
          </button>
        ))}
      </div>

      {loading ? (
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="theme-card rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
          {lang === 'ar' ? 'لا توجد حجوزات مطابقة حالياً.' : 'No bookings found.'}
        </div>
      ) : (
        <div className="space-y-3">
          {filtered.map((b) => {
            const meta = BOOKING_STATUS_META[b.status];
            return (
              <div
                key={b.id}
                className="theme-card flex flex-col gap-4 rounded-2xl p-5 sm:flex-row sm:items-center sm:justify-between"
              >
                <div className="space-y-1.5 min-w-0">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="text-base font-bold text-[#F1F5F9]">{b.name}</span>
                    <span className={`rounded-full border px-2.5 py-0.5 text-[11px] font-semibold ${meta.className}`}>
                      {meta[lang]}
                    </span>
                    <span className="rounded-md border border-[#6366F1]/25 bg-[#0B1020] px-2 py-0.5 text-[11px] text-[#22D3EE]" dir="ltr">
                      {b.date} · {b.timeSlot}
                    </span>
                  </div>
                  <p className="text-xs text-[#CBD5E1]">
                    {BOOKING_TOPIC_LABELS[b.topic][lang]} ·{' '}
                    <span dir="ltr" className="font-mono text-[#94A3B8]">{b.phone}</span>
                  </p>
                  {b.notes && <p className="text-xs text-[#94A3B8]">{b.notes}</p>}
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <select
                    value={b.status}
                    disabled={busyId === b.id}
                    onChange={(e) => void handleStatusChange(b.id, e.target.value as BookingStatus)}
                    className="h-9 rounded-lg border border-[#6366F1]/30 bg-[#0B1020] px-2.5 text-xs text-[#F1F5F9]"
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>
                        {BOOKING_STATUS_META[s][lang]}
                      </option>
                    ))}
                  </select>

                  <a
                    href={buildReplyUrl(b)}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex h-9 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white"
                  >
                    <WhatsAppIcon className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'تأكيد واتساب' : 'WhatsApp'}</span>
                  </a>

                  {canDelete && (confirmDeleteId === b.id ? (
                    <button
                      type="button"
                      onClick={() => void handleDelete(b.id)}
                      className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white cursor-pointer"
                    >
                      {lang === 'ar' ? 'تأكيد الحذف' : 'Confirm'}
                    </button>
                  ) : (
                    <button
                      type="button"
                      onClick={() => setConfirmDeleteId(b.id)}
                      aria-label={lang === 'ar' ? 'حذف الحجز' : 'Delete booking'}
                      className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/30 bg-[#0B1020] text-red-400 hover:bg-red-950/30 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  ))}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
