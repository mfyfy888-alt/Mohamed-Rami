import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  Lock,
  RefreshCw,
  Sparkles,
  Trash2,
} from 'lucide-react';
import {collection, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {db} from '../../lib/firebase';
import {useLanguage} from '../../context/LanguageContext';
import {
  CUSTOM_REQUEST_STATUS_META,
  deleteCustomRequestAdmin,
  fetchCustomRequestsAdmin,
  updateCustomRequestStatusAdmin,
  type CustomRequestDoc,
  type CustomRequestStatus,
} from '../../lib/customRequestsService';
import {buildWhatsAppUrl} from '../../lib/whatsappService';
import {WhatsAppIcon} from '../SocialIcons';
import {logTeamAction, type TeamActor} from '../../lib/teamService';
import {isUnder4kBudget} from '../../lib/budgetConfig';
import {sendClientNotification} from '../../lib/notificationsService';

const STATUS_LIST: CustomRequestStatus[] = ['new', 'contacted', 'approved', 'in_progress', 'closed'];

interface CustomRequestsAdminTabProps {
  teamActor?: TeamActor | null;
}

export const CustomRequestsAdminTab: React.FC<CustomRequestsAdminTabProps> = ({teamActor}) => {
  const canDelete = true;
  const {lang} = useLanguage();
  const [requests, setRequests] = useState<CustomRequestDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | CustomRequestStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [quoteDrafts, setQuoteDrafts] = useState<
    Record<string, {approvedAmount: string; adminNote: string}>
  >({});
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const loadRequests = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const list = await fetchCustomRequestsAdmin();
      setRequests(list);
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تحميل طلبات المشاريع المخصصة من Firestore.'
            : 'Could not load custom project requests from Firestore.',
      });
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'customRequests'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setRequests(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<CustomRequestDoc, 'id'>),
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

  const counts = useMemo(
    () => ({
      all: requests.length,
      new: requests.filter((r) => r.status === 'new').length,
      contacted: requests.filter((r) => r.status === 'contacted').length,
      approved: requests.filter((r) => r.status === 'approved').length,
      in_progress: requests.filter((r) => r.status === 'in_progress').length,
      closed: requests.filter((r) => r.status === 'closed').length,
    }),
    [requests],
  );

  const filtered = useMemo(
    () => (filter === 'all' ? requests : requests.filter((r) => r.status === filter)),
    [requests, filter],
  );

  const handleStatusChange = async (
    req: CustomRequestDoc,
    status: CustomRequestStatus,
    extras?: {approvedAmount?: string; adminNote?: string},
  ) => {
    setBusyId(req.id);
    setFeedback(null);
    try {
      await updateCustomRequestStatusAdmin(req.id, status, extras);
      setRequests((prev) =>
        prev.map((r) =>
          r.id === req.id
            ? {
                ...r,
                status,
                ...(extras?.approvedAmount !== undefined
                  ? {approvedAmount: extras.approvedAmount}
                  : {}),
                ...(extras?.adminNote !== undefined ? {adminNote: extras.adminNote} : {}),
              }
            : r,
        ),
      );
      void logTeamAction(
        teamActor,
        `تحديث طلب مخصص → ${CUSTOM_REQUEST_STATUS_META[status]?.ar || status}`,
        req.name,
      );
      if (req.clientUid) {
        const quoted = (extras?.approvedAmount ?? req.approvedAmount ?? '').trim();
        const note = (extras?.adminNote ?? req.adminNote ?? '').trim();
        void sendClientNotification({
          clientUid: req.clientUid,
          type: status === 'approved' ? 'request_approved' : 'request_updated',
          title:
            status === 'approved'
              ? {
                  ar: `تمت الموافقة على طلبك: ${req.projectType.slice(0, 60)}`,
                  en: `Request Approved: ${req.projectType.slice(0, 60)}`,
                }
              : {
                  ar: `تحديث طلبك: ${CUSTOM_REQUEST_STATUS_META[status]?.ar || status}`,
                  en: `Request Update: ${CUSTOM_REQUEST_STATUS_META[status]?.en || status}`,
                },
          body:
            status === 'approved'
              ? {
                  ar: `تم اعتماد طلبك${quoted ? ` بمبلغ ${quoted}` : ''}. ادخل بوابة العميل الآن واضغط «التوجه للدفع الآن».`,
                  en: `Your request is approved${quoted ? ` at ${quoted}` : ''}. Open your portal to proceed to payment.`,
                }
              : {
                  ar: note || `تغيّرت حالة طلبك "${req.projectType}" إلى «${CUSTOM_REQUEST_STATUS_META[status]?.ar || status}».`,
                  en: note || `Your request "${req.projectType}" is now "${CUSTOM_REQUEST_STATUS_META[status]?.en || status}".`,
                },
          linkPath: '/portal',
          refId: req.id,
        });
      }
      setFeedback({
        type: 'success',
        text:
          status === 'approved'
            ? lang === 'ar'
              ? 'تمت الموافقة على الطلب وتفعيل زر الدفع للعميل تلقائياً!'
              : 'Request approved — Proceed to Payment is now unlocked for the client!'
            : lang === 'ar'
              ? 'تم تحديث حالة الطلب.'
              : 'Request status updated.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تحديث حالة الطلب.' : 'Failed to update status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await deleteCustomRequestAdmin(id);
      setRequests((prev) => prev.filter((r) => r.id !== id));
      setConfirmDeleteId(null);
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم حذف الطلب بنجاح.' : 'Request deleted.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حذف الطلب.' : 'Failed to delete request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const buildReplyUrl = (req: CustomRequestDoc) => {
    const fixedScope = isUnder4kBudget(req.budgetEstimate, req.addons);
    const isApproved = req.status === 'approved';
    const text =
      lang === 'ar'
        ? isApproved
          ? `أهلاً ${req.name}، تمت الموافقة على طلبك "${req.projectType}" (رقم ${req.id})${
              req.approvedAmount ? ` بمبلغ ${req.approvedAmount}` : ''
            }! تقدر دلوقتي تدخل على حسابك في الموقع (/portal) وتضغط «التوجه للدفع الآن» لبدء التنفيذ.`
          : `أهلاً ${req.name}، بخصوص طلبك لمشروع "${req.projectType}" (رقم ${req.id}).${
              fixedScope
                ? ' وبما إن الميزانية أقل من 4,000 ج، فالمشروع هيتنفّذ ضمن النطاق المخصص الثابت (MVP مركز قابل للتطوير لاحقاً).'
                : ''
            } راجعت التفاصيل ويسعدني مناقشة العرض النهائي والمدة معك!`
        : isApproved
          ? `Hi ${req.name}, your custom request "${req.projectType}" (${req.id}) has been approved${
              req.approvedAmount ? ` at ${req.approvedAmount}` : ''
            }! You can now visit your Client Portal (/portal) and click "Proceed to Payment" to get started.`
          : `Hi ${req.name}, regarding your custom project request for "${req.projectType}" (${req.id}).${
              fixedScope
                ? ' Since the budget is under 4,000 EGP, this will follow our fixed MVP scope (expandable in future phases).'
                : ''
            } I reviewed the details and would love to discuss the quote and timeline!`;
    return buildWhatsAppUrl(req.phone, text);
  };

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-[#6366F1]/18 bg-[#121A33] p-1">
          {(
            [
              {key: 'all', label: lang === 'ar' ? `الكل (${counts.all})` : `All (${counts.all})`},
              {
                key: 'new',
                label: `${CUSTOM_REQUEST_STATUS_META.new[lang]} (${counts.new})`,
              },
              {
                key: 'contacted',
                label: `${CUSTOM_REQUEST_STATUS_META.contacted[lang]} (${counts.contacted})`,
              },
              {
                key: 'approved',
                label: `${CUSTOM_REQUEST_STATUS_META.approved[lang]} (${counts.approved})`,
              },
              {
                key: 'in_progress',
                label: `${CUSTOM_REQUEST_STATUS_META.in_progress[lang]} (${counts.in_progress})`,
              },
              {
                key: 'closed',
                label: `${CUSTOM_REQUEST_STATUS_META.closed[lang]} (${counts.closed})`,
              },
            ] as Array<{key: 'all' | CustomRequestStatus; label: string}>
          ).map((item) => (
            <button
              key={item.key}
              type="button"
              onClick={() => setFilter(item.key)}
              className={`h-8 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                filter === item.key
                  ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#F1F5F9]'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>

        <button
          type="button"
          onClick={() => void loadRequests()}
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
        <div className="flex justify-center py-16">
          <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
        </div>
      ) : filtered.length === 0 ? (
        <div className="theme-card rounded-2xl p-10 text-center space-y-2">
          <Sparkles className="mx-auto h-8 w-8 text-[#22D3EE]/60" />
          <p className="text-base font-semibold text-[#F1F5F9]">
            {lang === 'ar'
              ? 'لا توجد طلبات مشاريع مخصصة في هذا التصنيف'
              : 'No custom project requests in this filter'}
          </p>
          <p className="text-sm text-[#94A3B8]">
            {lang === 'ar'
              ? 'ستظهر هنا كل الطلبات القادمة من حساب تكلفة المشروع أو نموذج المشروع المخصص.'
              : 'Requests submitted from the Cost Calculator or Custom Project modal will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const meta = CUSTOM_REQUEST_STATUS_META[req.status] || CUSTOM_REQUEST_STATUS_META.new;
            const isBusy = busyId === req.id;
            const isFixedUnder4k = isUnder4kBudget(req.budgetEstimate, req.addons);
            const createdDate = req.createdAt?.toDate
              ? req.createdAt.toDate().toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')
              : '';

            return (
              <div
                key={req.id}
                className={`theme-card rounded-2xl p-5 space-y-3.5 ${
                  isFixedUnder4k ? 'ring-1 ring-amber-500/40' : ''
                }`}
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-md border px-2 py-0.5 font-semibold ${meta.classes}`}>
                        {meta[lang]}
                      </span>
                      {isFixedUnder4k && (
                        <span className="inline-flex items-center gap-1 rounded-md border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-200">
                          <Lock className="h-3 w-3 shrink-0" />
                          <span>
                            {lang === 'ar'
                              ? 'نطاق مخصص ثابت (< 4,000 ج)'
                              : 'Fixed Scope (< 4,000 EGP)'}
                          </span>
                        </span>
                      )}
                      <span dir="ltr" className="font-mono text-[#22D3EE]">
                        {req.id}
                      </span>
                      {createdDate && (
                        <span className="text-[#64748B] tabular-nums">{createdDate}</span>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-[#F1F5F9]">
                      {req.name} — {req.projectType}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      disabled={isBusy}
                      value={req.status}
                      onChange={(e) =>
                        void handleStatusChange(req, e.target.value as CustomRequestStatus)
                      }
                      className="h-8 rounded-lg border border-[#6366F1]/35 bg-[#0B1020] px-2.5 text-xs font-medium text-[#E2E8F0] focus:border-[#22D3EE] focus:outline-none disabled:opacity-50"
                    >
                      {STATUS_LIST.map((st) => (
                        <option key={st} value={st} className="bg-[#0B1020]">
                          {CUSTOM_REQUEST_STATUS_META[st][lang]}
                        </option>
                      ))}
                    </select>

                    <a
                      href={buildReplyUrl(req)}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'رد واتساب' : 'Reply'}</span>
                    </a>

                    {canDelete && (confirmDeleteId === req.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(req.id)}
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
                        onClick={() => setConfirmDeleteId(req.id)}
                        aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 text-red-400 hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#6366F1]/15 bg-[#0B1020] p-3 text-xs sm:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[#94A3B8]">{lang === 'ar' ? 'الهاتف:' : 'Phone:'}</span>
                    <a
                      href={`tel:${req.phone}`}
                      dir="ltr"
                      className="font-semibold text-[#F1F5F9] hover:text-[#22D3EE]"
                    >
                      {req.phone}
                    </a>
                  </div>
                  {req.budgetEstimate && (
                    <div className="flex items-center gap-2">
                      <span className="text-[#94A3B8]">
                        {lang === 'ar' ? 'التقدير المبدئي:' : 'Budget:'}
                      </span>
                      <span className="font-semibold text-[#22D3EE] tabular-nums">
                        {req.budgetEstimate}
                      </span>
                    </div>
                  )}
                </div>

                {req.addons.length > 0 && (
                  <div className="flex flex-wrap gap-1.5">
                    {req.addons.map((addon, idx) => (
                      <span
                        key={`${req.id}-a-${idx}`}
                        className="rounded-md border border-[#6366F1]/30 bg-[#1B2547] px-2.5 py-0.5 text-[11px] text-[#E2E8F0]"
                      >
                        {addon}
                      </span>
                    ))}
                  </div>
                )}

                <p className="rounded-xl border border-[#6366F1]/12 bg-[#0B1020]/70 px-3.5 py-2.5 text-sm leading-relaxed text-[#CBD5E1] whitespace-pre-line">
                  {req.details}
                </p>

                {/* Approval & Unlock Payment Bar */}
                {(() => {
                  const draft = quoteDrafts[req.id] ?? {
                    approvedAmount: req.approvedAmount || '',
                    adminNote: req.adminNote || '',
                  };
                  return (
                    <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-emerald-500/25 bg-[#0B1020]/80 p-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold text-[#94A3B8]">
                          {lang === 'ar' ? 'السعر المعتمد (اختياري)' : 'Approved Quote (optional)'}
                        </label>
                        <input
                          type="text"
                          maxLength={80}
                          value={draft.approvedAmount}
                          onChange={(e) =>
                            setQuoteDrafts((prev) => ({
                              ...prev,
                              [req.id]: {...draft, approvedAmount: e.target.value},
                            }))
                          }
                          placeholder={lang === 'ar' ? 'مثال: 6,000 ج.م' : 'e.g. 6,000 EGP'}
                          className="h-9 w-full rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-emerald-400 focus:outline-none"
                        />
                      </div>
                      <div>
                        <label className="mb-1 block text-[10px] font-semibold text-[#94A3B8]">
                          {lang === 'ar'
                            ? 'ملاحظة تظهر للعميل في حسابه (اختياري)'
                            : 'Note visible to client (optional)'}
                        </label>
                        <input
                          type="text"
                          maxLength={500}
                          value={draft.adminNote}
                          onChange={(e) =>
                            setQuoteDrafts((prev) => ({
                              ...prev,
                              [req.id]: {...draft, adminNote: e.target.value},
                            }))
                          }
                          placeholder={
                            lang === 'ar'
                              ? 'مثال: تمت الموافقة والتسليم خلال 10 أيام...'
                              : 'e.g. Approved — delivery in 10 days...'
                          }
                          className="h-9 w-full rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-emerald-400 focus:outline-none"
                        />
                      </div>
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() =>
                          void handleStatusChange(req, 'approved', {
                            approvedAmount: draft.approvedAmount,
                            adminNote: draft.adminNote,
                          })
                        }
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg bg-emerald-600 px-3.5 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                      >
                        {isBusy ? (
                          <Loader2 className="h-3.5 w-3.5 animate-spin" />
                        ) : (
                          <CheckCircle2 className="h-3.5 w-3.5" />
                        )}
                        <span>
                          {req.status === 'approved'
                            ? lang === 'ar'
                              ? 'تحديث الموافقة'
                              : 'Update Approval'
                            : lang === 'ar'
                              ? 'موافقة وتفعيل الدفع'
                              : 'Approve & Unlock Payment'}
                        </span>
                      </button>
                    </div>
                  );
                })()}
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
