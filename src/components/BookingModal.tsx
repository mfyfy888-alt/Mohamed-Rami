import React, {useEffect, useMemo, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {AlertCircle, Calendar, CheckCircle2, Clock, Loader2, X} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {useSiteData} from '../context/SiteDataContext';
import {
  BOOKING_TIME_SLOTS,
  BOOKING_TOPIC_LABELS,
  submitBooking,
  type BookingTopic,
} from '../lib/bookingsService';
import {trackAnalyticsEvent} from '../lib/analyticsService';
import {OPEN_BOOKING_MODAL_EVENT, type BookingModalPrefill} from '../lib/bookingEvents';
import {WhatsAppIcon} from './SocialIcons';

function getUpcomingDates(daysCount = 14): Array<{iso: string; dayNameAr: string; dayNameEn: string; label: string}> {
  const out: Array<{iso: string; dayNameAr: string; dayNameEn: string; label: string}> = [];
  const start = new Date();
  for (let i = 0; i < daysCount; i += 1) {
    const d = new Date(start);
    d.setDate(start.getDate() + i);
    const iso = d.toISOString().slice(0, 10);
    const dayNameAr = d.toLocaleDateString('ar-EG', {weekday: 'short'});
    const dayNameEn = d.toLocaleDateString('en-US', {weekday: 'short'});
    const label = `${d.getDate()}/${d.getMonth() + 1}`;
    out.push({iso, dayNameAr, dayNameEn, label});
  }
  return out;
}

const TOPICS: BookingTopic[] = [
  'new_website',
  'restaurant_menu',
  'dashboard',
  'ecommerce',
  'redesign',
  'consultation',
];

export const BookingModal: React.FC = () => {
  const {lang} = useLanguage();
  const {user} = useClientAuth();
  const {buildDynamicWhatsAppUrl} = useSiteData();

  const [open, setOpen] = useState(false);
  const dates = useMemo(() => getUpcomingDates(14), []);

  const [selectedDate, setSelectedDate] = useState(dates[0]?.iso || '');
  const [selectedSlot, setSelectedSlot] = useState(BOOKING_TIME_SLOTS[2]);
  const [topic, setTopic] = useState<BookingTopic>('new_website');
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [notes, setNotes] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [submittedId, setSubmittedId] = useState<string | null>(null);

  useEffect(() => {
    const onOpen = (evt: Event) => {
      const detail = (evt as CustomEvent<BookingModalPrefill | undefined>).detail;
      setSubmittedId(null);
      setError(null);
      setName(user?.displayName || '');
      if (detail?.topic) {
        setTopic(detail.topic);
      }
      setNotes(detail?.notes ?? '');
      setOpen(true);
    };
    window.addEventListener(OPEN_BOOKING_MODAL_EVENT, onOpen);
    return () => window.removeEventListener(OPEN_BOOKING_MODAL_EVENT, onOpen);
  }, [user?.displayName]);

  const handleClose = () => {
    if (!busy) setOpen(false);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError(lang === 'ar' ? 'يرجى كتابة اسمك بشكل صحيح.' : 'Please enter your name.');
      return;
    }
    if (phone.trim().replace(/[^\d]/g, '').length < 7) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة رقم هاتف أو واتساب صحيح.'
          : 'Please enter a valid phone or WhatsApp number.',
      );
      return;
    }

    setBusy(true);
    try {
      const id = await submitBooking({
        name: name.trim(),
        phone: phone.trim(),
        date: selectedDate,
        timeSlot: selectedSlot,
        topic,
        notes: notes.trim(),
        clientUid: user?.uid,
        clientEmail: user?.email || undefined,
      });
      window.dispatchEvent(
        new CustomEvent('mr:booking-created', {
          detail: {
            id,
            name: name.trim(),
            phone: phone.trim(),
            date: selectedDate,
            timeSlot: selectedSlot,
            topic,
            notes: notes.trim(),
            clientUid: user?.uid,
            clientEmail: user?.email || undefined,
            status: 'pending',
            createdAt: null,
            updatedAt: null,
          },
        }),
      );
      trackAnalyticsEvent('booking_submit', topic, BOOKING_TOPIC_LABELS[topic].ar);
      setSubmittedId(id);
    } catch {
      setError(
        lang === 'ar'
          ? 'تعذر حجز الموعد الآن. حاول مرة أخرى أو تواصل عبر واتساب.'
          : 'Could not book the slot right now. Please try again or reach out on WhatsApp.',
      );
    } finally {
      setBusy(false);
    }
  };

  const waConfirmUrl = submittedId
    ? buildDynamicWhatsAppUrl(
        lang === 'ar'
          ? `مرحباً، حجزت موعد مكالمة/استشارة:\nرقم الحجز: ${submittedId}\nاليوم: ${selectedDate}\nالساعة: ${selectedSlot}\nالموضوع: ${BOOKING_TOPIC_LABELS[topic].ar}\nالاسم: ${name}\nالهاتف: ${phone}`
          : `Hello, I booked a consultation call:\nBooking ID: ${submittedId}\nDate: ${selectedDate}\nTime: ${selectedSlot}\nTopic: ${BOOKING_TOPIC_LABELS[topic].en}\nName: ${name}\nPhone: ${phone}`,
      )
    : '';

  return (
    <AnimatePresence>
      {open && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="booking-modal-title"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          onClick={handleClose}
          className="no-print fixed inset-0 z-[65] flex items-end justify-center bg-black/75 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{opacity: 0, y: 24, scale: 0.98}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 16, scale: 0.98}}
            transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[92dvh] w-full max-w-xl flex-col overflow-hidden rounded-t-3xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/60 sm:rounded-2xl"
          >
            {/* Header */}
            <div className="flex items-start justify-between gap-3 border-b border-[#6366F1]/18 px-5 py-4 sm:px-6">
              <div className="flex items-center gap-3">
                <span className="flex h-10 w-10 items-center justify-center rounded-xl border border-[#22D3EE]/35 bg-[#22D3EE]/10 text-[#22D3EE]">
                  <Calendar className="h-5 w-5" aria-hidden="true" />
                </span>
                <div>
                  <h2
                    id="booking-modal-title"
                    className="font-display text-lg font-bold text-[#F1F5F9] sm:text-xl"
                  >
                    {lang === 'ar'
                      ? 'احجز مكالمة أو استشارة مجانية'
                      : 'Book a Free Consultation Call'}
                  </h2>
                  <p className="text-xs text-[#94A3B8]">
                    {lang === 'ar'
                      ? '15 دقيقة لمناقشة فكرة مشروعك وتقدير السعر والمدة.'
                      : '15 minutes to discuss your project scope, price, and timeline.'}
                  </p>
                </div>
              </div>
              <button
                type="button"
                onClick={handleClose}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="flex-1 overflow-y-auto px-5 pb-[max(1.25rem,env(safe-area-inset-bottom))] pt-5 sm:px-6 sm:pb-5">
              {submittedId ? (
                <div className="space-y-4 py-6 text-center">
                  <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
                    <CheckCircle2 className="h-7 w-7" />
                  </div>
                  <h3 className="font-display text-xl font-bold text-[#F1F5F9]">
                    {lang === 'ar' ? 'تم استلام حجز موعدك بنجاح!' : 'Booking Request Received!'}
                  </h3>
                  <p className="mx-auto max-w-sm text-sm text-[#94A3B8]">
                    {lang === 'ar'
                      ? `الموعد المختار: ${selectedDate} الساعة ${selectedSlot}. سأؤكد معك الموعد عبر واتساب.`
                      : `Selected slot: ${selectedDate} at ${selectedSlot}. I will confirm on WhatsApp shortly.`}
                  </p>
                  <p dir="ltr" className="mx-auto inline-block rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 py-1 font-mono text-xs text-[#22D3EE]">
                    {submittedId}
                  </p>
                  <div className="flex flex-col justify-center gap-2.5 pt-2 sm:flex-row">
                    <a
                      href={waConfirmUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                    >
                      <WhatsAppIcon className="h-4 w-4" />
                      <span>{lang === 'ar' ? 'تأكيد عبر واتساب' : 'Confirm on WhatsApp'}</span>
                    </a>
                    <button
                      type="button"
                      onClick={handleClose}
                      className="inline-flex h-11 items-center justify-center rounded-xl border border-[#6366F1]/35 bg-[#1B2547] px-5 text-sm font-medium text-[#F1F5F9] cursor-pointer"
                    >
                      {lang === 'ar' ? 'إغلاق' : 'Close'}
                    </button>
                  </div>
                </div>
              ) : (
                <form onSubmit={handleSubmit} className="space-y-5">
                  {/* Date picker strip */}
                  <div>
                    <label className="mb-2 block text-xs font-semibold text-[#CBD5E1]">
                      {lang === 'ar' ? 'اختر اليوم:' : 'Select Date:'}
                    </label>
                    <div className="flex snap-x snap-mandatory gap-2 overflow-x-auto pb-2">
                      {dates.map((d) => {
                        const active = selectedDate === d.iso;
                        return (
                          <button
                            key={d.iso}
                            type="button"
                            onClick={() => setSelectedDate(d.iso)}
                            className={`flex min-w-[66px] shrink-0 snap-start flex-col items-center rounded-xl border px-3 py-2.5 text-center transition-all cursor-pointer ${
                              active
                                ? 'border-[#22D3EE] bg-[#1B2547] text-[#F1F5F9] shadow-md shadow-[#22D3EE]/15'
                                : 'border-[#6366F1]/20 bg-[#0B1020] text-[#94A3B8] hover:border-[#6366F1]/45'
                            }`}
                          >
                            <span className="text-[11px] font-medium">
                              {lang === 'ar' ? d.dayNameAr : d.dayNameEn}
                            </span>
                            <span className="mt-0.5 text-sm font-bold tabular-nums">{d.label}</span>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Time slots grid */}
                  <div>
                    <label className="mb-2 flex items-center gap-1.5 text-xs font-semibold text-[#CBD5E1]">
                      <Clock className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'اختر الوقت (بتوقيت مصر):' : 'Select Time (Cairo):'}</span>
                    </label>
                    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
                      {BOOKING_TIME_SLOTS.map((slot) => {
                        const active = selectedSlot === slot;
                        return (
                          <button
                            key={slot}
                            type="button"
                            dir="ltr"
                            onClick={() => setSelectedSlot(slot)}
                            className={`h-9 rounded-lg border text-xs font-semibold tabular-nums transition-all cursor-pointer ${
                              active
                                ? 'border-[#22D3EE] brand-gradient-bg text-[#F1F5F9]'
                                : 'border-[#6366F1]/20 bg-[#0B1020] text-[#CBD5E1] hover:border-[#6366F1]/50'
                            }`}
                          >
                            {slot}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Topic selector */}
                  <div>
                    <label className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                      {lang === 'ar' ? 'موضوع المكالمة:' : 'Call Topic:'}
                    </label>
                    <select
                      value={topic}
                      onChange={(e) => setTopic(e.target.value as BookingTopic)}
                      className="h-11 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                    >
                      {TOPICS.map((t) => (
                        <option key={t} value={t}>
                          {BOOKING_TOPIC_LABELS[t][lang]}
                        </option>
                      ))}
                    </select>
                  </div>

                  {/* Contact Info */}
                  <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        className="h-11 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar' ? 'رقم الهاتف / واتساب *' : 'Phone / WhatsApp *'}
                      </label>
                      <input
                        type="tel"
                        dir="ltr"
                        required
                        maxLength={30}
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className="h-11 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                      />
                    </div>
                  </div>

                  <div>
                    <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                      {lang === 'ar' ? 'تفاصيل مختصرة عن المشروع (اختياري)' : 'Brief Notes (optional)'}
                    </label>
                    <textarea
                      rows={2}
                      maxLength={800}
                      value={notes}
                      onChange={(e) => setNotes(e.target.value)}
                      className="w-full resize-none rounded-lg border border-[#6366F1]/25 bg-[#0B1020] p-3 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                    />
                  </div>

                  {error && (
                    <div
                      role="alert"
                      className="flex items-start gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-300"
                    >
                      <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                      <span>{error}</span>
                    </div>
                  )}

                  <button
                    type="submit"
                    disabled={busy}
                    className="inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-bold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
                  >
                    {busy && <Loader2 className="h-4 w-4 animate-spin" />}
                    <span>{lang === 'ar' ? 'تأكيد حجز الموعد' : 'Confirm Booking'}</span>
                  </button>
                </form>
              )}
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
