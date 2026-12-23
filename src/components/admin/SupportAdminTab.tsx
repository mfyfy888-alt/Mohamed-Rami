import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Clock,
  Headphones,
  Loader2,
  MessageSquareReply,
  RefreshCw,
  Send,
  Trash2,
} from 'lucide-react';
import {collection, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {db} from '../../lib/firebase';
import {useLanguage} from '../../context/LanguageContext';
import {
  ISSUE_TYPE_LABELS,
  SUPPORT_STATUS_META,
  deleteSupportTicketAdmin,
  fetchSupportTicketsAdmin,
  replyToSupportTicketAdmin,
  updateSupportTicketStatusAdmin,
  type SupportTicketDoc,
  type SupportTicketStatus,
} from '../../lib/supportService';
import {buildWhatsAppUrl} from '../../lib/whatsappService';
import {logTeamAction, type TeamActor} from '../../lib/teamService';
import {WhatsAppIcon} from '../SocialIcons';

interface SupportAdminTabProps {
  teamActor?: TeamActor | null;
}

export const SupportAdminTab: React.FC<SupportAdminTabProps> = ({teamActor}) => {
  const {lang} = useLanguage();
  const [tickets, setTickets] = useState<SupportTicketDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | SupportTicketStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [replyDrafts, setReplyDrafts] = useState<Record<string, string>>({});
  const [replyStatusDrafts, setReplyStatusDrafts] = useState<Record<string, SupportTicketStatus>>({});
  const [openReplyId, setOpenReplyId] = useState<string | null>(null);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const loadTickets = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const list = await fetchSupportTicketsAdmin();
      setTickets(list);
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تحميل تذاكر الدعم الفني من قاعدة البيانات.'
            : 'Could not load support tickets from Firestore.',
      });
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'supportTickets'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setTickets(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<SupportTicketDoc, 'id'>),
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
    const onAutoDeleted = (evt: Event) => {
      const deletedId = (evt as CustomEvent<string>).detail;
      if (!deletedId) return;
      setTickets((prev) => prev.filter((t) => t.id !== deletedId));
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم حل المشكلة! أكد العميل الحل وتم حذف التذكرة تلقائياً.'
            : 'Issue resolved! Client confirmed and ticket was auto-deleted.',
      });
    };
    window.addEventListener('mr:support-ticket-auto-deleted', onAutoDeleted);
    return () => window.removeEventListener('mr:support-ticket-auto-deleted', onAutoDeleted);
  }, [lang]);

  const counts = useMemo(
    () => ({
      all: tickets.length,
      new: tickets.filter((t) => t.status === 'new').length,
      in_progress: tickets.filter((t) => t.status === 'in_progress').length,
      resolved: tickets.filter((t) => t.status === 'resolved').length,
    }),
    [tickets],
  );

  const filtered = useMemo(
    () => (filter === 'all' ? tickets : tickets.filter((t) => t.status === filter)),
    [tickets, filter],
  );

  const handleStatusChange = async (ticket: SupportTicketDoc, status: SupportTicketStatus) => {
    setBusyId(ticket.id);
    setFeedback(null);
    try {
      await updateSupportTicketStatusAdmin(ticket.id, status);
      setTickets((prev) => prev.map((t) => (t.id === ticket.id ? {...t, status} : t)));
      void logTeamAction(teamActor, `تغيير حالة تذكرة دعم → ${SUPPORT_STATUS_META[status]?.ar || status}`, ticket.name);
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم تحديث حالة التذكرة.' : 'Ticket status updated.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تحديث الحالة.' : 'Failed to update status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleSendReply = async (ticket: SupportTicketDoc) => {
    const text = (replyDrafts[ticket.id] ?? '').trim();
    if (text.length < 2) {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'اكتب الرد أولاً قبل الإرسال.'
            : 'Please write a reply before sending.',
      });
      return;
    }

    const nextStatus =
      replyStatusDrafts[ticket.id] ||
      (ticket.status === 'new' ? 'in_progress' : ticket.status);

    setBusyId(ticket.id);
    setFeedback(null);
    try {
      const updated = await replyToSupportTicketAdmin(ticket, text, nextStatus);
      setTickets((prev) =>
        prev.map((t) =>
          t.id === ticket.id
            ? {
                ...t,
                adminReply: updated.adminReply,
                replyCount: updated.replyCount,
                status: updated.status,
                resolutionFeedback: updated.resolutionFeedback,
                resolutionReplyCount: updated.resolutionReplyCount,
              }
            : t,
        ),
      );
      setReplyDrafts((prev) => ({...prev, [ticket.id]: ''}));
      setOpenReplyId(null);
      void logTeamAction(teamActor, 'رد على تذكرة دعم فني', ticket.name);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم إرسال الرد ووصل فوراً إلى زر الدعم الفني عند العميل مع إشعار علوي.'
            : 'Reply sent live to the client’s Support button with a top alert banner.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر إرسال الرد حالياً. حاول مرة أخرى.'
            : 'Could not send reply right now. Please try again.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await deleteSupportTicketAdmin(id);
      setTickets((prev) => prev.filter((t) => t.id !== id));
      setConfirmDeleteId(null);
      void logTeamAction(teamActor, 'حذف تذكرة دعم فني', id);
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم حذف تذكرة الدعم.' : 'Support ticket deleted.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حذف التذكرة.' : 'Failed to delete ticket.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const buildReplyUrl = (ticket: SupportTicketDoc) => {
    const issue = ISSUE_TYPE_LABELS[ticket.issueType]?.[lang] || ticket.issueType;
    const text =
      lang === 'ar'
        ? `أهلاً ${ticket.name}، بخصوص طلب الدعم الفني رقم (${ticket.id}) — "${issue}". يسعدني مساعدتك الآن!`
        : `Hi ${ticket.name}, regarding your support ticket (${ticket.id}) — "${issue}". How can I assist you?`;
    return buildWhatsAppUrl(ticket.phone, text);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1 rounded-lg border border-[#6366F1]/18 bg-[#121A33] p-1">
          {(
            [
              {key: 'all', ar: `الكل (${counts.all})`, en: `All (${counts.all})`},
              {key: 'new', ar: `جديد (${counts.new})`, en: `New (${counts.new})`},
              {
                key: 'in_progress',
                ar: `قيد المتابعة (${counts.in_progress})`,
                en: `In Progress (${counts.in_progress})`,
              },
              {
                key: 'resolved',
                ar: `تم الحل (${counts.resolved})`,
                en: `Resolved (${counts.resolved})`,
              },
            ] as Array<{key: 'all' | SupportTicketStatus; ar: string; en: string}>
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`h-9 rounded-md px-3.5 text-xs font-medium transition-colors cursor-pointer ${
                filter === item.key
                  ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#818CF8]'
              }`}
            >
              {item[lang]}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadTickets()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3.5 text-xs font-medium text-[#818CF8] hover:border-[#6366F1] cursor-pointer disabled:opacity-60"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-[#E2E8F0]'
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

      {loading ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="theme-card rounded-2xl p-10 text-center space-y-2">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl border border-[#6366F1]/25 bg-[#6366F1]/10 text-[#22D3EE]">
            <Headphones className="h-6 w-6" />
          </div>
          <p className="text-base font-semibold text-[#F1F5F9]">
            {lang === 'ar' ? 'لا توجد رسائل دعم فني في هذا التصنيف' : 'No support tickets here yet'}
          </p>
          <p className="text-sm text-[#94A3B8]">
            {lang === 'ar'
              ? 'أي استفسار أو مشكلة يرسلها الزائر من زر «الدعم الفني» الجانبي ستظهر هنا مباشرة.'
              : 'Tickets submitted from the side Support button will appear here immediately.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((ticket) => {
            const statusMeta = SUPPORT_STATUS_META[ticket.status];
            const issueLabel = ISSUE_TYPE_LABELS[ticket.issueType]?.[lang] || ticket.issueType;
            const isBusy = busyId === ticket.id;
            const isReplyOpen = openReplyId === ticket.id;
            const createdDate = ticket.createdAt?.toDate
              ? ticket.createdAt.toDate().toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')
              : '';
            const waUrl = buildReplyUrl(ticket);
            const selectedStatus =
              replyStatusDrafts[ticket.id] ||
              (ticket.status === 'new' ? 'in_progress' : ticket.status);

            return (
              <div key={ticket.id} className="theme-card rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-semibold ${statusMeta.classes}`}
                      >
                        {statusMeta[lang]}
                      </span>
                      <span className="rounded-md border border-[#6366F1]/25 bg-[#0B1020] px-2 py-0.5 font-medium text-[#A5B4FC]">
                        {issueLabel}
                      </span>
                      <span dir="ltr" className="font-mono text-[11px] text-[#64748B]">
                        {ticket.id}
                      </span>
                      {createdDate && (
                        <span className="inline-flex items-center gap-1 text-[#64748B] tabular-nums">
                          <Clock className="h-3 w-3" />
                          {createdDate}
                        </span>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-[#F1F5F9]">{ticket.name}</h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        if (isReplyOpen) {
                          setOpenReplyId(null);
                        } else {
                          setOpenReplyId(ticket.id);
                          setReplyDrafts((prev) => ({
                            ...prev,
                            [ticket.id]: prev[ticket.id] ?? '',
                          }));
                        }
                      }}
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/12 px-3 text-xs font-semibold text-[#22D3EE] transition-colors hover:bg-[#22D3EE]/20 cursor-pointer"
                    >
                      <MessageSquareReply className="h-3.5 w-3.5" />
                      <span>
                        {ticket.adminReply
                          ? lang === 'ar'
                            ? 'إرسال رد جديد'
                            : 'Send New Reply'
                          : lang === 'ar'
                            ? 'رد داخل الموقع'
                            : 'Reply In-Site'}
                      </span>
                    </button>

                    {waUrl && (
                      <a
                        href={waUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'رد واتساب' : 'WhatsApp'}</span>
                      </a>
                    )}

                    <select
                      aria-label={lang === 'ar' ? 'تغيير حالة التذكرة' : 'Change ticket status'}
                      disabled={isBusy}
                      value={ticket.status}
                      onChange={(e) =>
                        void handleStatusChange(ticket, e.target.value as SupportTicketStatus)
                      }
                      className="h-8 rounded-lg border border-[#6366F1]/30 bg-[#0B1020] px-2.5 text-xs text-[#E2E8F0] focus:border-[#22D3EE] focus:outline-none disabled:opacity-50 cursor-pointer"
                    >
                      <option value="new">{lang === 'ar' ? 'جديد' : 'New'}</option>
                      <option value="in_progress">
                        {lang === 'ar' ? 'قيد المتابعة' : 'In Progress'}
                      </option>
                      <option value="resolved">{lang === 'ar' ? 'تم الحل' : 'Resolved'}</option>
                    </select>

                    {confirmDeleteId === ticket.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(ticket.id)}
                          className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          {lang === 'ar' ? 'تأكيد' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 rounded-lg border border-[#6366F1]/25 px-2 text-xs text-[#94A3B8] cursor-pointer"
                        >
                          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(ticket.id)}
                        aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 text-red-400 hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    )}
                  </div>
                </div>

                {/* Client message */}
                <div className="rounded-xl border border-[#6366F1]/15 bg-[#0B1020] p-3.5 space-y-2 text-xs">
                  <div className="flex items-center gap-2">
                    <span className="text-[#94A3B8]">
                      {lang === 'ar' ? 'رقم الهاتف:' : 'Phone:'}
                    </span>
                    <a
                      href={`tel:${ticket.phone}`}
                      dir="ltr"
                      className="font-mono font-semibold text-[#22D3EE] hover:underline"
                    >
                      {ticket.phone}
                    </a>
                  </div>
                  <p className="whitespace-pre-line leading-relaxed text-[#E2E8F0]">
                    {ticket.message}
                  </p>
                </div>

                {/* Existing sent reply preview */}
                {ticket.adminReply && (
                  <div className="rounded-xl border border-emerald-500/30 bg-emerald-500/8 p-3.5 space-y-2 text-xs">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="inline-flex items-center gap-1.5 font-semibold text-emerald-300">
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        {lang === 'ar'
                          ? `آخر رد أُرسل للعميل داخل الموقع`
                          : 'Latest in-site reply sent'}
                      </span>
                      {typeof ticket.replyCount === 'number' && ticket.replyCount > 0 && (
                        <span className="text-[11px] text-emerald-200/75 tabular-nums">
                          {lang === 'ar' ? `عدد الردود: ${ticket.replyCount}` : `Replies: ${ticket.replyCount}`}
                        </span>
                      )}
                    </div>
                    <p className="whitespace-pre-line leading-relaxed text-[#E2E8F0]">
                      {ticket.adminReply}
                    </p>
                    {typeof ticket.replyCount === 'number' && ticket.replyCount > 0 && (() => {
                      const hasCurrentAnswer =
                        ticket.resolutionReplyCount === ticket.replyCount &&
                        (ticket.resolutionFeedback === 'resolved' ||
                          ticket.resolutionFeedback === 'not_resolved');

                      if (hasCurrentAnswer && ticket.resolutionFeedback === 'resolved') {
                        return (
                          <div className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-400/40 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-200">
                            <CheckCircle2 className="h-3.5 w-3.5 text-emerald-400" />
                            <span>
                              {lang === 'ar'
                                ? 'تأكيد العميل: تم حل المشكلة'
                                : 'Client confirmed: Issue resolved'}
                            </span>
                          </div>
                        );
                      }

                      if (hasCurrentAnswer && ticket.resolutionFeedback === 'not_resolved') {
                        return (
                          <div className="flex flex-wrap items-center gap-2 rounded-lg border border-amber-400/45 bg-amber-500/15 px-2.5 py-1.5 text-[11px] font-semibold text-amber-200">
                            <AlertCircle className="h-3.5 w-3.5 shrink-0 text-amber-400" />
                            <span>
                              {lang === 'ar'
                                ? 'العميل أبلغ: المشكلة لسه ماتحلتش — يفضل إرسال رد جديد'
                                : 'Client reported: Not resolved yet — follow up with a new reply'}
                            </span>
                          </div>
                        );
                      }

                      return (
                        <div className="inline-flex items-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#0B1020]/70 px-2.5 py-1 text-[11px] text-[#94A3B8]">
                          <Clock className="h-3.5 w-3.5 text-[#818CF8]" />
                          <span>
                            {lang === 'ar'
                              ? 'في انتظار رد العميل: هل اتحلت المشكلة؟'
                              : 'Awaiting client response: Resolved?'}
                          </span>
                        </div>
                      );
                    })()}
                  </div>
                )}

                {/* Inline Live Reply Composer */}
                {isReplyOpen && (
                  <div className="rounded-xl border border-[#22D3EE]/35 bg-[#0E152B] p-4 space-y-3">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-semibold text-[#22D3EE]">
                        {lang === 'ar'
                          ? 'رد مباشر — يظهر فوراً في زر الدعم الفني + إشعار أعلى الموقع للعميل'
                          : 'Live reply — appears instantly inside client’s Support button + top alert banner'}
                      </span>
                    </div>
                    <textarea
                      rows={3}
                      maxLength={1500}
                      value={replyDrafts[ticket.id] ?? ''}
                      onChange={(e) =>
                        setReplyDrafts((prev) => ({...prev, [ticket.id]: e.target.value}))
                      }
                      placeholder={
                        lang === 'ar'
                          ? 'اكتب ردك للعميل هنا...'
                          : 'Write your reply to the client...'
                      }
                      className="w-full rounded-xl border border-[#6366F1]/30 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                    />
                    <div className="flex flex-wrap items-center justify-between gap-2.5">
                      <select
                        aria-label={lang === 'ar' ? 'حالة التذكرة بعد الرد' : 'Status after reply'}
                        value={selectedStatus}
                        onChange={(e) =>
                          setReplyStatusDrafts((prev) => ({
                            ...prev,
                            [ticket.id]: e.target.value as SupportTicketStatus,
                          }))
                        }
                        className="h-9 rounded-lg border border-[#6366F1]/30 bg-[#0B1020] px-3 text-xs text-[#E2E8F0] focus:border-[#22D3EE] focus:outline-none cursor-pointer"
                      >
                        <option value="in_progress">
                          {lang === 'ar' ? 'تحديث الحالة: قيد المتابعة' : 'Set: In Progress'}
                        </option>
                        <option value="resolved">
                          {lang === 'ar' ? 'تحديث الحالة: تم الحل' : 'Set: Resolved'}
                        </option>
                        <option value="new">
                          {lang === 'ar' ? 'إبقاء الحالة: جديد' : 'Keep: New'}
                        </option>
                      </select>
                      <div className="flex items-center gap-2">
                        <button
                          type="button"
                          onClick={() => setOpenReplyId(null)}
                          className="h-9 rounded-lg border border-[#6366F1]/25 px-3 text-xs text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                        >
                          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleSendReply(ticket)}
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg brand-gradient-bg px-4 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Send className="h-3.5 w-3.5" />
                          )}
                          <span>{lang === 'ar' ? 'إرسال الرد للعميل' : 'Send Live Reply'}</span>
                        </button>
                      </div>
                    </div>
                  </div>
                )}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
