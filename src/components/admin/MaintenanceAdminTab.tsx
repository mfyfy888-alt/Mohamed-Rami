import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Loader2,
  RefreshCw,
  Trash2,
  Wrench,
} from 'lucide-react';
import {collection, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {db} from '../../lib/firebase';
import {useLanguage} from '../../context/LanguageContext';
import {
  MAINTENANCE_STATUS_META,
  MAINTENANCE_TYPE_META,
  deleteMaintenanceRequestAdmin,
  fetchMaintenanceRequestsAdmin,
  updateMaintenanceRequestAdmin,
  type MaintenanceRequestDoc,
  type MaintenanceStatus,
} from '../../lib/maintenanceService';
import {buildWhatsAppUrl} from '../../lib/whatsappService';
import {logTeamAction, type TeamActor} from '../../lib/teamService';
import {WhatsAppIcon} from '../SocialIcons';

const STATUS_LIST: MaintenanceStatus[] = [
  'new',
  'reviewing',
  'approved',
  'in_progress',
  'completed',
  'closed',
];

interface MaintenanceAdminTabProps {
  teamActor?: TeamActor | null;
}

export const MaintenanceAdminTab: React.FC<MaintenanceAdminTabProps> = ({teamActor}) => {
  const {lang} = useLanguage();
  const [items, setItems] = useState<MaintenanceRequestDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState<'all' | MaintenanceStatus>('all');
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [drafts, setDrafts] = useState<
    Record<string, {quotedAmount: string; adminNote: string}>
  >({});
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    setFeedback(null);
    try {
      const list = await fetchMaintenanceRequestsAdmin();
      setItems(list);
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تحميل طلبات الصيانة والتطوير.'
            : 'Could not load maintenance requests.',
      });
    } finally {
      setLoading(false);
    }
  }, [lang]);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'maintenanceRequests'), orderBy('createdAt', 'desc'), limit(150)),
      (snap) => {
        setItems(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<MaintenanceRequestDoc, 'id'>),
          })),
        );
        setLoading(false);
      },
      () => setLoading(false),
    );
    return unsub;
  }, []);

  const filtered = useMemo(
    () => (filter === 'all' ? items : items.filter((item) => item.status === filter)),
    [items, filter],
  );

  const handleUpdate = async (
    req: MaintenanceRequestDoc,
    status: MaintenanceStatus,
    extras?: {quotedAmount?: string; adminNote?: string},
  ) => {
    setBusyId(req.id);
    setFeedback(null);
    try {
      await updateMaintenanceRequestAdmin(req, status, extras);
      void logTeamAction(
        teamActor,
        `تحديث طلب صيانة → ${MAINTENANCE_STATUS_META[status]?.ar || status}`,
        req.title,
      );
      setFeedback({
        type: 'success',
        text:
          status === 'approved'
            ? lang === 'ar'
              ? 'تمت الموافقة وتفعيل الدفع وإرسال إشعار فوري للعميل!'
              : 'Approved — payment unlocked and client notified!'
            : lang === 'ar'
              ? 'تم تحديث الطلب وإرسال إشعار للعميل.'
              : 'Request updated and client notified.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تحديث الطلب.' : 'Failed to update request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    try {
      await deleteMaintenanceRequestAdmin(id);
      setConfirmDeleteId(null);
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم حذف الطلب.' : 'Request deleted.',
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

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap gap-1 rounded-lg border border-[#6366F1]/18 bg-[#121A33] p-1">
          <button
            type="button"
            onClick={() => setFilter('all')}
            className={`h-8 rounded-md px-3 text-xs font-medium cursor-pointer ${
              filter === 'all'
                ? 'brand-gradient-bg font-semibold text-[#F1F5F9]'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            {lang === 'ar' ? `الكل (${items.length})` : `All (${items.length})`}
          </button>
          {STATUS_LIST.map((st) => {
            const count = items.filter((i) => i.status === st).length;
            return (
              <button
                key={st}
                type="button"
                onClick={() => setFilter(st)}
                className={`h-8 rounded-md px-3 text-xs font-medium cursor-pointer ${
                  filter === st
                    ? 'brand-gradient-bg font-semibold text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {MAINTENANCE_STATUS_META[st][lang]} ({count})
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={() => void load()}
          disabled={loading}
          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3.5 text-xs font-medium text-[#818CF8] cursor-pointer disabled:opacity-60"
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
          <Wrench className="mx-auto h-8 w-8 text-[#22D3EE]/60" />
          <p className="text-base font-semibold text-[#F1F5F9]">
            {lang === 'ar'
              ? 'لا توجد طلبات صيانة أو تعديلات في هذا التصنيف'
              : 'No maintenance requests in this filter'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {filtered.map((req) => {
            const stMeta = MAINTENANCE_STATUS_META[req.status] || MAINTENANCE_STATUS_META.new;
            const typeMeta = MAINTENANCE_TYPE_META[req.requestType] || MAINTENANCE_TYPE_META.modification;
            const isBusy = busyId === req.id;
            const draft = drafts[req.id] ?? {
              quotedAmount: req.quotedAmount || '',
              adminNote: req.adminNote || '',
            };
            const waText =
              lang === 'ar'
                ? `أهلاً ${req.clientName}، بخصوص طلب الصيانة "${req.title}" لمشروع "${req.projectName}" (رقم ${req.id}).${
                    draft.quotedAmount ? ` التكلفة: ${draft.quotedAmount}.` : ''
                  }`
                : `Hi ${req.clientName}, regarding your maintenance request "${req.title}" for "${req.projectName}" (${req.id}).`;

            return (
              <article key={req.id} className="theme-card rounded-2xl p-5 space-y-3.5">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span className={`rounded-md border px-2 py-0.5 font-semibold ${stMeta.classes}`}>
                        {stMeta[lang]}
                      </span>
                      <span className="rounded-md border border-[#6366F1]/30 bg-[#1B2547] px-2 py-0.5 font-semibold text-[#CBD5E1]">
                        {typeMeta[lang]}
                      </span>
                      {req.urgency === 'urgent' && (
                        <span className="rounded-md border border-amber-500/45 bg-amber-500/15 px-2 py-0.5 font-bold text-amber-200">
                          {lang === 'ar' ? 'عاجل' : 'Urgent'}
                        </span>
                      )}
                      <span dir="ltr" className="font-mono text-[#22D3EE]">
                        {req.id}
                      </span>
                    </div>
                    <h4 className="text-base font-bold text-[#F1F5F9]">
                      {req.title}
                    </h4>
                    <p className="text-xs text-[#94A3B8]">
                      {req.clientName} · {req.projectName}
                      {req.clientEmail ? ` · ${req.clientEmail}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <select
                      disabled={isBusy}
                      value={req.status}
                      onChange={(e) =>
                        void handleUpdate(req, e.target.value as MaintenanceStatus, draft)
                      }
                      className="h-8 rounded-lg border border-[#6366F1]/35 bg-[#0B1020] px-2.5 text-xs font-medium text-[#E2E8F0] focus:border-[#22D3EE] focus:outline-none"
                    >
                      {STATUS_LIST.map((st) => (
                        <option key={st} value={st} className="bg-[#0B1020]">
                          {MAINTENANCE_STATUS_META[st][lang]}
                        </option>
                      ))}
                    </select>

                    {req.clientPhone && (
                      <a
                        href={buildWhatsAppUrl(req.clientPhone, waText)}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-[#25D366] px-3 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'واتساب' : 'WhatsApp'}</span>
                      </a>
                    )}

                    {confirmDeleteId === req.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(req.id)}
                          className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          {lang === 'ar' ? 'تأكيد' : 'Yes'}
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
                    )}
                  </div>
                </div>

                <p className="rounded-xl border border-[#6366F1]/14 bg-[#0B1020]/70 px-3.5 py-2.5 text-sm leading-relaxed text-[#CBD5E1] whitespace-pre-line">
                  {req.details}
                </p>

                <div className="grid grid-cols-1 gap-2.5 rounded-xl border border-emerald-500/25 bg-[#0B1020]/80 p-3 sm:grid-cols-[1fr_1.4fr_auto] sm:items-end">
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-[#94A3B8]">
                      {lang === 'ar' ? 'التكلفة (مثال: 1,200 ج.م)' : 'Quote (e.g. 1,200 EGP)'}
                    </label>
                    <input
                      type="text"
                      maxLength={80}
                      value={draft.quotedAmount}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [req.id]: {...draft, quotedAmount: e.target.value},
                        }))
                      }
                      className="h-9 w-full rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 text-xs text-[#F1F5F9] focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="mb-1 block text-[10px] font-semibold text-[#94A3B8]">
                      {lang === 'ar' ? 'رد وملاحظة تظهر للعميل' : 'Reply visible to client'}
                    </label>
                    <input
                      type="text"
                      maxLength={500}
                      value={draft.adminNote}
                      onChange={(e) =>
                        setDrafts((prev) => ({
                          ...prev,
                          [req.id]: {...draft, adminNote: e.target.value},
                        }))
                      }
                      placeholder={
                        lang === 'ar'
                          ? 'مثال: التنفيذ خلال 3 أيام ويمكنك استخدام كود مكافأتك'
                          : 'e.g. Delivery in 3 days — referral coupon accepted'
                      }
                      className="h-9 w-full rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 text-xs text-[#F1F5F9] focus:border-emerald-400 focus:outline-none"
                    />
                  </div>
                  <button
                    type="button"
                    disabled={isBusy}
                    onClick={() => void handleUpdate(req, 'approved', draft)}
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
                          : 'Update Quote'
                        : lang === 'ar'
                          ? 'موافقة وتفعيل الدفع'
                          : 'Approve & Unlock'}
                    </span>
                  </button>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </div>
  );
};
