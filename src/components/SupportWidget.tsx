import React, {useEffect, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Headphones,
  Loader2,
  Send,
  X,
} from 'lucide-react';
import {useLocation} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {isAdminPathname} from '../lib/adminRoute';
import {
  ISSUE_TYPE_LABELS,
  submitSupportTicket,
  type SupportIssueType,
} from '../lib/supportService';
import {WhatsAppIcon} from './SocialIcons';

const ISSUE_KEYS: SupportIssueType[] = [
  'booking_payment',
  'pricing_services',
  'existing_project',
  'technical_issue',
  'other',
];

interface SupportWidgetProps {
  open?: boolean;
  onOpenChange?: (open: boolean) => void;
  hideTrigger?: boolean;
}

export const SupportWidget: React.FC<SupportWidgetProps> = ({
  open: controlledOpen,
  onOpenChange,
  hideTrigger = false,
}) => {
  const {lang} = useLanguage();
  const {buildDynamicWhatsAppUrl} = useSiteData();
  const {user} = useClientAuth();
  const {pathname} = useLocation();

  const [internalOpen, setInternalOpen] = useState(false);
  const open = controlledOpen !== undefined ? controlledOpen : internalOpen;
  const setOpen = (next: boolean) => {
    if (onOpenChange) onOpenChange(next);
    else setInternalOpen(next);
  };
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [issueType, setIssueType] = useState<SupportIssueType>('booking_payment');
  const [message, setMessage] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [ticketId, setTicketId] = useState<string | null>(null);
  const [copiedId, setCopiedId] = useState(false);

  useEffect(() => {
    if (user?.displayName && !name) {
      setName(user.displayName);
    }
  }, [user?.displayName, name]);

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (onOpenChange) onOpenChange(false);
        else setInternalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onOpenChange]);

  if (isAdminPathname(pathname)) {
    return null;
  }

  const resetForm = () => {
    setTicketId(null);
    setMessage('');
    setIssueType('booking_payment');
    setError(null);
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (name.trim().length < 2) {
      setError(lang === 'ar' ? 'يرجى كتابة الاسم بشكل صحيح.' : 'Please enter your name.');
      return;
    }
    if (phone.trim().length < 6) {
      setError(
        lang === 'ar'
          ? 'يرجى كتابة رقم هاتف أو واتساب صحيح.'
          : 'Please enter a valid phone or WhatsApp number.',
      );
      return;
    }
    if (message.trim().length < 5) {
      setError(
        lang === 'ar'
          ? 'يرجى وصف المشكلة أو الاستفسار بإيجاز (5 أحرف على الأقل).'
          : 'Please describe your issue briefly (at least 5 characters).',
      );
      return;
    }

    setSubmitting(true);
    try {
      const id = await submitSupportTicket({
        name,
        phone,
        issueType,
        message,
      });
      setTicketId(id);
    } catch {
      setError(
        lang === 'ar'
          ? 'تعذر إرسال الطلب حالياً. حاول مرة أخرى أو تواصل عبر واتساب.'
          : 'Could not submit your ticket right now. Please try again or reach us on WhatsApp.',
      );
    } finally {
      setSubmitting(false);
    }
  };

  const handleCopyTicket = async () => {
    if (!ticketId) return;
    try {
      await navigator.clipboard.writeText(ticketId);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const waSupportUrl = buildDynamicWhatsAppUrl(
    ticketId
      ? lang === 'ar'
        ? `السلام عليكم، فتحت طلب دعم فني رقم (${ticketId})\nالاسم: ${name}\nالنوع: ${ISSUE_TYPE_LABELS[issueType].ar}\nالتفاصيل: ${message}`
        : `Hello, I opened a support ticket (${ticketId})\nName: ${name}\nTopic: ${ISSUE_TYPE_LABELS[issueType].en}\nDetails: ${message}`
      : lang === 'ar'
        ? 'السلام عليكم، أحتاج مساعدة من الدعم الفني.'
        : 'Hello, I need technical support.',
  );

  const fieldClass =
    'w-full rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] transition-colors focus:border-[#22D3EE] focus:outline-none';

  return (
    <>
      {/* Floating Support Button directly above WhatsApp */}
      {!hideTrigger && (
        <motion.button
          type="button"
          onClick={() => setOpen(true)}
          whileHover={{scale: 1.05}}
          whileTap={{scale: 0.95}}
          aria-label={lang === 'ar' ? 'تواصل مع الدعم الفني' : 'Contact Support'}
          title={lang === 'ar' ? 'تواصل مع الدعم الفني' : 'Contact Support'}
          className="fixed bottom-20 end-5 z-40 inline-flex h-12 w-12 items-center justify-center rounded-full border border-[#22D3EE]/40 bg-gradient-to-r from-[#17224B] via-[#121A33] to-[#1B2547] text-[#F1F5F9] shadow-lg shadow-black/50 backdrop-blur-md transition-colors hover:border-[#22D3EE]/80 focus-visible:outline-[#818CF8] cursor-pointer sm:bottom-21 sm:h-13 sm:w-auto sm:gap-2 sm:px-5"
        >
          <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-[#0B1020]">
            <Headphones className="h-4 w-4" aria-hidden="true" />
          </span>
          <span className="hidden text-sm font-semibold whitespace-nowrap sm:inline">
            {lang === 'ar' ? 'الدعم الفني' : 'Support'}
          </span>
        </motion.button>
      )}

      {/* Support Drawer / Modal */}
      <AnimatePresence>
        {open && (
          <motion.div
            initial={{opacity: 0}}
            animate={{opacity: 1}}
            exit={{opacity: 0}}
            transition={{duration: 0.2}}
            onClick={(e) => {
              if (e.target === e.currentTarget) setOpen(false);
            }}
            className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/80 p-3 sm:p-6 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="support-dialog-title"
          >
            <motion.div
              initial={{opacity: 0, scale: 0.94, y: 20}}
              animate={{opacity: 1, scale: 1, y: 0}}
              exit={{opacity: 0, scale: 0.94, y: 16}}
              transition={{type: 'spring', stiffness: 360, damping: 28}}
              className="flex max-h-[90svh] w-full max-w-md flex-col overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/70"
            >
              {/* Header */}
              <div className="flex items-start justify-between gap-3 border-b border-[#6366F1]/20 bg-gradient-to-r from-[#17214A] to-[#121A33] px-5 py-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-[#0B1020]">
                    <Headphones className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div>
                    <h2
                      id="support-dialog-title"
                      className="font-display text-lg font-bold text-[#F1F5F9]"
                    >
                      {lang === 'ar' ? 'تواصل مع الدعم الفني' : 'Technical Support'}
                    </h2>
                    <p className="text-xs text-[#94A3B8]">
                      {lang === 'ar'
                        ? 'يصل طلبك فوراً إلى لوحة التحكم للرد عليك'
                        : 'Sent directly to our dashboard for a quick reply'}
                    </p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setOpen(false)}
                  aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                  className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
                >
                  <X className="h-4.5 w-4.5" />
                </button>
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-5 py-5">
                {ticketId ? (
                  <div className="space-y-4 py-2 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
                      <CheckCircle2 className="h-7 w-7" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#F1F5F9]">
                      {lang === 'ar' ? 'تم إرسال طلب الدعم بنجاح!' : 'Support Ticket Sent!'}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#94A3B8]">
                      {lang === 'ar'
                        ? 'وصلت رسالتك إلى لوحة التحكم بنجاح، وسيتم التواصل معك على رقمك في أقرب وقت.'
                        : 'Your request is saved in our dashboard. We will contact you shortly on your phone number.'}
                    </p>

                    <div className="mx-auto inline-flex items-center gap-2 rounded-xl border border-[#22D3EE]/30 bg-[#0B1020] px-3.5 py-2">
                      <span className="text-xs text-[#94A3B8]">
                        {lang === 'ar' ? 'رقم التذكرة:' : 'Ticket ID:'}
                      </span>
                      <span dir="ltr" className="font-mono text-xs font-semibold text-[#22D3EE]">
                        {ticketId}
                      </span>
                      <button
                        type="button"
                        onClick={() => void handleCopyTicket()}
                        aria-label={lang === 'ar' ? 'نسخ رقم التذكرة' : 'Copy ticket ID'}
                        className="rounded-md p-1 text-[#94A3B8] hover:text-[#22D3EE] cursor-pointer"
                      >
                        {copiedId ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                      </button>
                    </div>

                    <div className="flex flex-col gap-2.5 pt-2">
                      <a
                        href={waSupportUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-[#052E16] transition-colors hover:bg-[#1DA851] hover:text-white"
                      >
                        <WhatsAppIcon className="h-4.5 w-4.5" />
                        <span>
                          {lang === 'ar'
                            ? 'متابعة أسرع عبر واتساب'
                            : 'Follow up faster on WhatsApp'}
                        </span>
                      </a>
                      <div className="flex gap-2">
                        <button
                          type="button"
                          onClick={resetForm}
                          className="h-10 flex-1 rounded-xl border border-[#6366F1]/30 bg-[#1B2547] text-xs font-semibold text-[#E2E8F0] hover:border-[#22D3EE] cursor-pointer"
                        >
                          {lang === 'ar' ? 'إرسال طلب جديد' : 'New Request'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setOpen(false)}
                          className="h-10 flex-1 rounded-xl border border-[#6366F1]/20 text-xs text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                        >
                          {lang === 'ar' ? 'إغلاق' : 'Close'}
                        </button>
                      </div>
                    </div>
                  </div>
                ) : (
                  <form onSubmit={handleSubmit} className="space-y-4">
                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar' ? 'الاسم بالكامل *' : 'Full Name *'}
                      </label>
                      <input
                        type="text"
                        required
                        maxLength={120}
                        value={name}
                        onChange={(e) => setName(e.target.value)}
                        placeholder={lang === 'ar' ? 'مثال: أحمد علي' : 'Your full name'}
                        className={fieldClass}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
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
                        className={fieldClass}
                      />
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar' ? 'حدد المشكلة أو الاستفسار *' : 'Issue Type *'}
                      </label>
                      <select
                        value={issueType}
                        onChange={(e) => setIssueType(e.target.value as SupportIssueType)}
                        className={fieldClass}
                      >
                        {ISSUE_KEYS.map((key) => (
                          <option key={key} value={key} className="bg-[#0B1020] text-[#F1F5F9]">
                            {ISSUE_TYPE_LABELS[key][lang]}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar' ? 'تفاصيل المشكلة *' : 'Message Details *'}
                      </label>
                      <textarea
                        rows={3}
                        required
                        maxLength={1200}
                        value={message}
                        onChange={(e) => setMessage(e.target.value)}
                        placeholder={
                          lang === 'ar'
                            ? 'اكتب تفاصيل المشكلة أو الاستفسار وسنرد عليك سريعاً...'
                            : 'Briefly explain how we can help...'
                        }
                        className={fieldClass}
                      />
                    </div>

                    {error && (
                      <div
                        role="alert"
                        className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-950/30 px-3.5 py-2.5 text-xs text-red-300"
                      >
                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                        <span>{error}</span>
                      </div>
                    )}

                    <button
                      type="submit"
                      disabled={submitting}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-semibold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/25 disabled:opacity-60 cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span>{lang === 'ar' ? 'إرسال للدعم الفني' : 'Send to Support'}</span>
                    </button>
                  </form>
                )}
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
};
