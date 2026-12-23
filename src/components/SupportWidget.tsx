import React, {useEffect, useMemo, useRef, useState} from 'react';
import {AnimatePresence, motion} from 'framer-motion';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Headphones,
  Loader2,
  Lock,
  MessageSquareReply,
  Plus,
  Send,
  ShieldCheck,
  ThumbsDown,
  ThumbsUp,
  Trash2,
  X,
} from 'lucide-react';
import {useLocation} from 'react-router-dom';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {useClientAuth} from '../context/ClientAuthContext';
import {
  isSupportThreadResolved,
  useSupportReplies,
} from '../context/SupportRepliesContext';
import {isAdminPathname} from '../lib/adminRoute';
import {
  ISSUE_TYPE_LABELS,
  SUPPORT_STATUS_META,
  submitSupportResolutionFeedback,
  submitSupportTicket,
  type SupportIssueType,
} from '../lib/supportService';
import {
  subscribeClientPaymentRequests,
  type PaymentRequestDoc,
} from '../lib/paymentService';
import {getPackageSupportWindow} from '../lib/packageMeta';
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
  const {buildSupportWhatsAppUrl, supportPhoneDisplay} = useSiteData();
  const {user} = useClientAuth();
  const {pathname} = useLocation();
  const {
    threads,
    unreadCount,
    activeView,
    setActiveView,
    markAllRepliesSeen,
    removeThread,
    clearResolvedThreads,
  } = useSupportReplies();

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
  const [feedbackBusyId, setFeedbackBusyId] = useState<string | null>(null);
  const [feedbackError, setFeedbackError] = useState<Record<string, string>>({});
  const [justResolvedIds, setJustResolvedIds] = useState<string[]>([]);
  const [clearedNotice, setClearedNotice] = useState<string | null>(null);
  const [clientOrders, setClientOrders] = useState<PaymentRequestDoc[]>([]);
  const prevOpenRef = useRef(open);

  useEffect(() => {
    if (user?.displayName && !name) {
      setName(user.displayName);
    }
  }, [user?.displayName, name]);

  // Load the signed-in client's package orders only while the widget is open (quota-friendly)
  useEffect(() => {
    if (!open || !user) {
      setClientOrders([]);
      return;
    }
    const unsub = subscribeClientPaymentRequests(user.uid, (list) => {
      setClientOrders(list);
    });
    return () => unsub();
  }, [open, user]);

  const packageSupportSummary = useMemo(() => {
    const eligible = clientOrders.filter(
      (o) => o.status === 'verified' || o.status === 'completed',
    );
    if (eligible.length === 0) return null;

    let bestActive: {
      packageName: string;
      remainingDays: number;
      totalDays: number;
      isDelivered: boolean;
    } | null = null;
    let latestExpired: {
      packageName: string;
      totalDays: number;
      orderId: string;
    } | null = null;

    for (const ord of eligible) {
      const isDelivered = ord.projectStage === 'delivered' || ord.status === 'completed';
      const totalDays = getPackageSupportWindow(ord.packageId, Date.now()).totalDays;
      const pkgLabel = ord.packageName[lang];

      if (!isDelivered) {
        bestActive = {
          packageName: pkgLabel,
          remainingDays: totalDays,
          totalDays,
          isDelivered: false,
        };
        break;
      }

      const startMs =
        ord.updatedAt?.toMillis?.() ?? ord.createdAt?.toMillis?.() ?? Date.now();
      const win = getPackageSupportWindow(ord.packageId, startMs);
      if (!win.isExpired) {
        if (!bestActive || win.remainingDays > bestActive.remainingDays) {
          bestActive = {
            packageName: pkgLabel,
            remainingDays: win.remainingDays,
            totalDays: win.totalDays,
            isDelivered: true,
          };
        }
      } else if (!latestExpired) {
        latestExpired = {
          packageName: pkgLabel,
          totalDays: win.totalDays,
          orderId: ord.id,
        };
      }
    }

    if (bestActive) {
      return {status: 'active' as const, ...bestActive};
    }
    if (latestExpired) {
      return {status: 'expired' as const, ...latestExpired};
    }
    return null;
  }, [clientOrders, lang]);

  const isPackageSupportLocked =
    packageSupportSummary?.status === 'expired' &&
    (issueType === 'existing_project' || issueType === 'technical_issue');

  // Mark replies as read once the visitor opens the replies view
  useEffect(() => {
    if (open && activeView === 'replies' && unreadCount > 0) {
      markAllRepliesSeen();
    }
  }, [open, activeView, unreadCount, markAllRepliesSeen]);

  const resetForm = () => {
    setTicketId(null);
    setMessage('');
    setIssueType('booking_payment');
    setError(null);
  };

  // Whenever the widget closes (X, Close, Escape, backdrop, or hub toggle),
  // dismiss the "submitted successfully" screen so it never reappears,
  // remove only client-confirmed resolved tickets (never unresolved/pending ones),
  // and reset to a clean new request view for the next open.
  useEffect(() => {
    if (prevOpenRef.current && !open) {
      setTicketId(null);
      setMessage('');
      setIssueType('booking_payment');
      setError(null);
      setClearedNotice(null);
      setJustResolvedIds([]);
      clearResolvedThreads();
      setActiveView('new');
    }
    prevOpenRef.current = open;
  }, [open, clearResolvedThreads, setActiveView]);

  // Keep replies tab & resolved IDs synced automatically when tickets are deleted from the dashboard
  useEffect(() => {
    const existingIds = new Set(threads.map((t) => t.id));
    setJustResolvedIds((prev) => {
      const next = prev.filter((id) => existingIds.has(id));
      return next.length === prev.length ? prev : next;
    });
    if (threads.length === 0 && activeView === 'replies') {
      setActiveView('new');
    }
  }, [threads, activeView, setActiveView]);

  useEffect(() => {
    let timer: number | undefined;
    const onCleared = () => {
      if (!open) return;
      setClearedNotice(
        lang === 'ar'
          ? 'تم إغلاق التذكرة وتحديث الردود تلقائياً ✓'
          : 'Ticket closed and replies refreshed automatically ✓',
      );
      if (timer) window.clearTimeout(timer);
      timer = window.setTimeout(() => setClearedNotice(null), 4000);
    };
    window.addEventListener('mr:support-reply-cleared', onCleared);
    return () => {
      window.removeEventListener('mr:support-reply-cleared', onCleared);
      if (timer) window.clearTimeout(timer);
    };
  }, [open, lang]);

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

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (isPackageSupportLocked && packageSupportSummary?.status === 'expired') {
      setError(
        lang === 'ar'
          ? `انتهت مدة الدعم الفني المجاني لباقة "${packageSupportSummary.packageName}" (${packageSupportSummary.totalDays} يوماً). يرجى تجديد الدعم عبر واتساب.`
          : `Free technical support for "${packageSupportSummary.packageName}" (${packageSupportSummary.totalDays} days) has ended. Please renew via WhatsApp.`,
      );
      return;
    }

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

  const handleCopyTicket = async (idToCopy: string) => {
    try {
      await navigator.clipboard.writeText(idToCopy);
      setCopiedId(true);
      window.setTimeout(() => setCopiedId(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleResolutionFeedback = async (
    id: string,
    replyCount: number,
    feedback: 'resolved' | 'not_resolved',
  ) => {
    if (replyCount <= 0) return;
    setFeedbackBusyId(id);
    setFeedbackError((prev) => {
      if (!(id in prev)) return prev;
      const next = {...prev};
      delete next[id];
      return next;
    });
    try {
      if (feedback === 'resolved') {
        setJustResolvedIds((prev) => (prev.includes(id) ? prev : [...prev, id]));
      }
      await submitSupportResolutionFeedback(id, replyCount, feedback);
    } catch {
      if (feedback === 'resolved') {
        setJustResolvedIds((prev) => prev.filter((item) => item !== id));
      }
      setFeedbackError((prev) => ({
        ...prev,
        [id]:
          lang === 'ar'
            ? 'تعذر حفظ ردك الآن. حاول مرة أخرى.'
            : 'Could not save your feedback right now. Please try again.',
      }));
    } finally {
      setFeedbackBusyId(null);
    }
  };

  const waSupportUrl = buildSupportWhatsAppUrl(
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
      {/* Optional standalone floating trigger when not controlled by FloatingActionHub */}
      {!hideTrigger && (
        <motion.button
          type="button"
          onClick={() => {
            if (unreadCount > 0) setActiveView('replies');
            setOpen(true);
          }}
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
          {unreadCount > 0 && (
            <span className="absolute -top-1.5 -end-1.5 flex h-5 min-w-[20px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white ring-2 ring-[#0B1020] tabular-nums">
              {unreadCount}
            </span>
          )}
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
              <div className="border-b border-[#6366F1]/20 bg-gradient-to-r from-[#17214A] to-[#121A33] px-5 py-4 space-y-3">
                <div className="flex items-start justify-between gap-3">
                  <div className="flex items-center gap-3">
                    <div className="relative flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-gradient-to-br from-[#6366F1] to-[#22D3EE] text-[#0B1020]">
                      <Headphones className="h-5 w-5" aria-hidden="true" />
                      {unreadCount > 0 && (
                        <span className="absolute -top-1.5 -end-1.5 flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[9px] font-bold text-white tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </div>
                    <div>
                      <h2
                        id="support-dialog-title"
                        className="font-display text-lg font-bold text-[#F1F5F9]"
                      >
                        {lang === 'ar' ? 'الدعم الفني المباشر' : 'Live Technical Support'}
                      </h2>
                      <p className="text-xs text-[#94A3B8]">
                        {lang === 'ar'
                          ? 'تصل الرسالة للوحة التحكم ويصلك الرد هنا فوراً'
                          : 'Reaches our dashboard — replies appear live right here'}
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

                {/* Switch between New Request and Live Replies when visitor has tickets */}
                {threads.length > 0 && (
                  <div className="grid grid-cols-2 gap-1.5 rounded-xl border border-[#6366F1]/25 bg-[#0B1020]/70 p-1">
                    <button
                      type="button"
                      onClick={() => {
                        setActiveView('replies');
                        markAllRepliesSeen();
                      }}
                      className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        activeView === 'replies'
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#22D3EE] text-[#06121C]'
                          : 'text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      <MessageSquareReply className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>
                        {lang === 'ar'
                          ? `الردود (${threads.length})`
                          : `Replies (${threads.length})`}
                      </span>
                      {unreadCount > 0 && (
                        <span className="flex h-4 min-w-[16px] items-center justify-center rounded-full bg-red-500 px-1 text-[10px] font-bold text-white tabular-nums">
                          {unreadCount}
                        </span>
                      )}
                    </button>
                    <button
                      type="button"
                      onClick={() => {
                        resetForm();
                        setActiveView('new');
                      }}
                      className={`inline-flex h-8 items-center justify-center gap-1.5 rounded-lg text-xs font-semibold transition-colors cursor-pointer ${
                        activeView === 'new'
                          ? 'bg-gradient-to-r from-[#6366F1] to-[#22D3EE] text-[#06121C]'
                          : 'text-[#CBD5E1] hover:text-white'
                      }`}
                    >
                      <Plus className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>{lang === 'ar' ? 'طلب جديد' : 'New Request'}</span>
                    </button>
                  </div>
                )}
              </div>

              {/* Body */}
              <div className="flex-1 overflow-y-auto px-5 py-5 space-y-3.5">
                {clearedNotice && (
                  <div
                    role="status"
                    className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3.5 py-2.5 text-xs font-semibold text-emerald-200"
                  >
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>{clearedNotice}</span>
                  </div>
                )}
                {activeView === 'replies' && threads.length > 0 ? (
                  <div className="space-y-3.5">
                    {threads.map((thread) => {
                      const statusMeta = SUPPORT_STATUS_META[thread.status];
                      const issueLabel =
                        ISSUE_TYPE_LABELS[thread.issueType]?.[lang] || thread.issueType;
                      const hasReply = Boolean(thread.adminReply.trim());
                      const isResolved = isSupportThreadResolved(thread);
                      const updatedLabel = new Date(thread.updatedAtMs).toLocaleString(
                        lang === 'ar' ? 'ar-EG' : 'en-US',
                        {
                          month: 'short',
                          day: 'numeric',
                          hour: '2-digit',
                          minute: '2-digit',
                        },
                      );

                      return (
                        <div
                          key={thread.id}
                          className={`rounded-2xl border p-4 space-y-3 transition-colors ${
                            hasReply
                              ? 'border-emerald-400/40 bg-[#0D1A2B]'
                              : 'border-[#6366F1]/25 bg-[#0B1020]'
                          }`}
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                              <span
                                className={`rounded-md border px-2 py-0.5 font-semibold ${statusMeta.classes}`}
                              >
                                {statusMeta[lang]}
                              </span>
                              <span className="rounded-md border border-[#6366F1]/25 bg-[#121A33] px-2 py-0.5 text-[#A5B4FC]">
                                {issueLabel}
                              </span>
                            </div>
                            {isResolved && (
                              <button
                                type="button"
                                onClick={() => removeThread(thread.id)}
                                title={lang === 'ar' ? 'إزالة من القائمة' : 'Remove from list'}
                                aria-label={lang === 'ar' ? 'إزالة من القائمة' : 'Remove from list'}
                                className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-md text-[#64748B] hover:bg-red-950/30 hover:text-red-400 cursor-pointer"
                              >
                                <Trash2 className="h-3.5 w-3.5" />
                              </button>
                            )}
                          </div>

                          {/* Original user message */}
                          <div className="rounded-xl border border-[#6366F1]/18 bg-[#121A33]/75 px-3 py-2.5 text-xs">
                            <p className="mb-1 text-[10px] font-semibold text-[#94A3B8]">
                              {lang === 'ar' ? 'رسالتك:' : 'Your message:'}
                            </p>
                            <p className="whitespace-pre-line leading-relaxed text-[#E2E8F0]">
                              {thread.message}
                            </p>
                          </div>

                          {/* Admin live reply + resolution feedback */}
                          {hasReply ? (
                            <div className="space-y-2.5">
                              <div className="rounded-xl border border-emerald-400/45 bg-gradient-to-br from-emerald-500/15 via-[#0E2433] to-[#122040] px-3.5 py-3 text-xs space-y-1.5 shadow-[0_6px_22px_rgba(16,185,129,0.12)]">
                                <div className="flex items-center justify-between gap-2">
                                  <span className="inline-flex items-center gap-1.5 font-bold text-emerald-300">
                                    <MessageSquareReply className="h-3.5 w-3.5" />
                                    {lang === 'ar' ? 'رد الدعم الفني' : 'Support Reply'}
                                  </span>
                                  <span className="inline-flex items-center gap-1 text-[10px] text-emerald-100/70 tabular-nums">
                                    <Clock className="h-3 w-3" />
                                    {updatedLabel}
                                  </span>
                                </div>
                                <p className="whitespace-pre-line text-sm leading-relaxed text-[#F8FAFC]">
                                  {thread.adminReply}
                                </p>
                              </div>

                              {thread.replyCount > 0 && (() => {
                                const hasAnsweredCurrent =
                                  thread.resolutionReplyCount === thread.replyCount &&
                                  (thread.resolutionFeedback === 'resolved' ||
                                    thread.resolutionFeedback === 'not_resolved');
                                const isSubmittingFeedback = feedbackBusyId === thread.id;
                                const threadErr = feedbackError[thread.id];
                                const followUpWaUrl = buildSupportWhatsAppUrl(
                                  lang === 'ar'
                                    ? `السلام عليكم، بخصوص تذكرة الدعم رقم (${thread.id}) — المشكلة لسه محتاجة متابعة.`
                                    : `Hello, regarding support ticket (${thread.id}) — the issue still needs follow-up.`,
                                );

                                const isConfirmedResolved =
                                  justResolvedIds.includes(thread.id) ||
                                  (hasAnsweredCurrent && thread.resolutionFeedback === 'resolved');

                                if (isConfirmedResolved) {
                                  return (
                                    <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/10 px-3 py-2.5 text-xs text-emerald-200">
                                      <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                                      <span>
                                        {lang === 'ar'
                                          ? 'شكراً لك! تم تأكيد حل المشكلة.'
                                          : 'Thank you! Your issue is marked as resolved.'}
                                      </span>
                                    </div>
                                  );
                                }

                                if (
                                  hasAnsweredCurrent &&
                                  thread.resolutionFeedback === 'not_resolved'
                                ) {
                                  return (
                                    <div className="rounded-xl border border-amber-500/35 bg-amber-500/10 px-3 py-2.5 text-xs space-y-2">
                                      <div className="flex items-start gap-2 text-amber-200">
                                        <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" />
                                        <span className="leading-relaxed">
                                          {lang === 'ar'
                                            ? 'تم إبلاغ الدعم إن المشكلة لسه ماتحلتش — هيتابعوا معاك فوراً.'
                                            : 'Support has been notified that this still needs attention — we will follow up shortly.'}
                                        </span>
                                      </div>
                                      <a
                                        href={followUpWaUrl}
                                        target="_blank"
                                        rel="noopener noreferrer"
                                        className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-[11px] font-semibold text-[#052E16] transition-colors hover:bg-[#1DA851] hover:text-white"
                                      >
                                        <WhatsAppIcon className="h-3.5 w-3.5" />
                                        <span>
                                          {lang === 'ar'
                                            ? 'تواصل أسرع عبر واتساب'
                                            : 'Follow up faster on WhatsApp'}
                                        </span>
                                      </a>
                                    </div>
                                  );
                                }

                                return (
                                  <div className="rounded-xl border border-[#22D3EE]/30 bg-[#0B1020]/90 px-3.5 py-3 space-y-2.5">
                                    <p className="text-xs font-semibold text-[#F1F5F9]">
                                      {lang === 'ar'
                                        ? 'هل مشكلتك اتحلت؟'
                                        : 'Did this resolve your issue?'}
                                    </p>
                                    <div className="grid grid-cols-2 gap-2">
                                      <button
                                        type="button"
                                        disabled={isSubmittingFeedback}
                                        onClick={() =>
                                          void handleResolutionFeedback(
                                            thread.id,
                                            thread.replyCount,
                                            'resolved',
                                          )
                                        }
                                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-emerald-500/45 bg-emerald-500/15 px-3 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/25 disabled:opacity-60 cursor-pointer"
                                      >
                                        {isSubmittingFeedback ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <ThumbsUp className="h-3.5 w-3.5" />
                                        )}
                                        <span>{lang === 'ar' ? 'نعم، اتحلت' : 'Yes, resolved'}</span>
                                      </button>
                                      <button
                                        type="button"
                                        disabled={isSubmittingFeedback}
                                        onClick={() =>
                                          void handleResolutionFeedback(
                                            thread.id,
                                            thread.replyCount,
                                            'not_resolved',
                                          )
                                        }
                                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-amber-500/45 bg-amber-500/12 px-3 text-xs font-semibold text-amber-300 transition-colors hover:bg-amber-500/22 disabled:opacity-60 cursor-pointer"
                                      >
                                        {isSubmittingFeedback ? (
                                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                                        ) : (
                                          <ThumbsDown className="h-3.5 w-3.5" />
                                        )}
                                        <span>{lang === 'ar' ? 'لا، لسه' : 'No, still open'}</span>
                                      </button>
                                    </div>
                                    {threadErr && (
                                      <p role="alert" className="text-[11px] text-red-300">
                                        {threadErr}
                                      </p>
                                    )}
                                  </div>
                                );
                              })()}
                            </div>
                          ) : (
                            <div className="flex items-center gap-2 rounded-xl border border-dashed border-[#6366F1]/30 bg-[#0B1020]/60 px-3 py-2.5 text-xs text-[#94A3B8]">
                              <span className="h-2 w-2 shrink-0 rounded-full bg-amber-400 animate-pulse" />
                              <span>
                                {lang === 'ar'
                                  ? 'وصل استفسارك بنجاح — أول ما يترد عليك هيظهر هنا فوراً وبدون تحديث.'
                                  : 'Your ticket is received — the reply will appear here live.'}
                              </span>
                            </div>
                          )}

                          <div className="flex items-center justify-between text-[10px] text-[#64748B]">
                            <span dir="ltr" className="font-mono">
                              {thread.id}
                            </span>
                            <button
                              type="button"
                              onClick={() => void handleCopyTicket(thread.id)}
                              className="inline-flex items-center gap-1 text-[#94A3B8] hover:text-[#22D3EE] cursor-pointer"
                            >
                              {copiedId ? (
                                <Check className="h-3 w-3 text-emerald-400" />
                              ) : (
                                <Copy className="h-3 w-3" />
                              )}
                              <span>{lang === 'ar' ? 'نسخ الرقم' : 'Copy ID'}</span>
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>
                ) : ticketId ? (
                  <div className="space-y-4 py-2 text-center">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/12 text-emerald-400">
                      <CheckCircle2 className="h-7 w-7" />
                    </div>
                    <h3 className="font-display text-xl font-bold text-[#F1F5F9]">
                      {lang === 'ar' ? 'تم إرسال طلب الدعم بنجاح!' : 'Support Ticket Sent!'}
                    </h3>
                    <p className="text-sm leading-relaxed text-[#94A3B8]">
                      {lang === 'ar'
                        ? 'أول ما الدعم يرد عليك، هيوصلك الرد فوراً جوه زر الدعم الفني مع إشعار في أعلى الموقع من غير ما تعمل تحديث.'
                        : 'As soon as we reply, it will appear right inside the Support button with a top alert banner.'}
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
                        onClick={() => void handleCopyTicket(ticketId)}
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
                      <button
                        type="button"
                        onClick={() => {
                          resetForm();
                          setActiveView('replies');
                        }}
                        className="inline-flex h-11 items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-semibold text-white cursor-pointer"
                      >
                        <MessageSquareReply className="h-4 w-4" />
                        <span>
                          {lang === 'ar' ? 'متابعة الرد هنا' : 'Track Reply Here'}
                        </span>
                      </button>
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
                    {packageSupportSummary?.status === 'active' && (
                      <div className="flex items-center gap-2 rounded-xl border border-emerald-500/35 bg-emerald-500/12 px-3 py-2.5 text-xs text-emerald-200">
                        <ShieldCheck className="h-4 w-4 shrink-0 text-emerald-400" aria-hidden="true" />
                        <span>
                          {packageSupportSummary.isDelivered
                            ? lang === 'ar'
                              ? `دعم باقة "${packageSupportSummary.packageName}" متاح — متبقي ${packageSupportSummary.remainingDays} يوم (من أصل ${packageSupportSummary.totalDays})`
                              : `"${packageSupportSummary.packageName}" support active — ${packageSupportSummary.remainingDays}/${packageSupportSummary.totalDays} days left`
                            : lang === 'ar'
                              ? `دعم باقة "${packageSupportSummary.packageName}" مفعّل (${packageSupportSummary.totalDays} يوماً بعد التسليم)`
                              : `"${packageSupportSummary.packageName}" includes ${packageSupportSummary.totalDays} days post-launch support`}
                        </span>
                      </div>
                    )}

                    {packageSupportSummary?.status === 'expired' && (
                      <div className="space-y-2 rounded-xl border border-amber-500/40 bg-amber-500/12 px-3.5 py-3 text-xs text-amber-200">
                        <div className="flex items-start gap-2">
                          <Lock className="mt-0.5 h-4 w-4 shrink-0 text-amber-400" aria-hidden="true" />
                          <span className="leading-relaxed">
                            {lang === 'ar'
                              ? `انتهت مدة الدعم الفني المجاني لباقة "${packageSupportSummary.packageName}" (${packageSupportSummary.totalDays} يوماً). تم إغلاق دعم الباقة تلقائياً — يمكنك تجديد الدعم عبر واتساب.`
                              : `Free technical support for "${packageSupportSummary.packageName}" (${packageSupportSummary.totalDays} days) has ended and is now closed. Renew support via WhatsApp.`}
                          </span>
                        </div>
                        <a
                          href={buildSupportWhatsAppUrl(
                            lang === 'ar'
                              ? `مرحباً، انتهت مدة الدعم الفني لباقة "${packageSupportSummary.packageName}" (رقم الطلب: ${packageSupportSummary.orderId}) وأرغب في تجديد الدعم الفني.`
                              : `Hello, my support window for "${packageSupportSummary.packageName}" (#${packageSupportSummary.orderId}) has expired and I'd like to renew support.`,
                          )}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-8 w-full items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-[11px] font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span>
                            {lang === 'ar'
                              ? `تجديد الدعم عبر واتساب (${supportPhoneDisplay})`
                              : `Renew support on WhatsApp (${supportPhoneDisplay})`}
                          </span>
                        </a>
                      </div>
                    )}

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
                      disabled={submitting || isPackageSupportLocked}
                      className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-sm font-semibold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/25 disabled:opacity-50 disabled:cursor-not-allowed cursor-pointer"
                    >
                      {submitting ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : isPackageSupportLocked ? (
                        <Lock className="h-4 w-4" />
                      ) : (
                        <Send className="h-4 w-4" />
                      )}
                      <span>
                        {isPackageSupportLocked
                          ? lang === 'ar'
                            ? 'دعم الباقة مغلق (انتهت المدة)'
                            : 'Package Support Closed'
                          : lang === 'ar'
                            ? 'إرسال للدعم الفني'
                            : 'Send to Support'}
                      </span>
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
