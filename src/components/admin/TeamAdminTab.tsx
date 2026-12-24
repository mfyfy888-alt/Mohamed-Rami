import React, {useCallback, useEffect, useState} from 'react';
import {
  Activity,
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  Loader2,
  PauseCircle,
  PlayCircle,
  RefreshCw,
  ShieldCheck,
  Trash2,
  UserPlus,
  Users,
} from 'lucide-react';
import {collection, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {db} from '../../lib/firebase';
import {useLanguage} from '../../context/LanguageContext';
import {
  ASSIGNABLE_ROLES,
  ROLE_META,
  addTeamMemberAdmin,
  clearTeamLogsAdmin,
  deleteTeamMemberAdmin,
  fetchTeamLogsAdmin,
  fetchTeamMembersAdmin,
  toggleTeamMemberActiveAdmin,
  updateTeamMemberRoleAdmin,
  type AssignableRole,
  type TeamLogDoc,
  type TeamMemberDoc,
} from '../../lib/teamService';
import {buildWhatsAppUrl} from '../../lib/whatsappService';
import {ADMIN_PATH} from '../../lib/adminRoute';
import {WhatsAppIcon} from '../SocialIcons';

const TAB_LABEL: Record<string, {ar: string; en: string}> = {
  projects: {ar: 'المشاريع', en: 'Projects'},
  payments: {ar: 'بوابات الدفع والطلبات', en: 'Payments & Orders'},
  whatsapp: {ar: 'واتساب', en: 'WhatsApp'},
  support: {ar: 'الدعم الفني', en: 'Support'},
  customRequests: {ar: 'طلبات مخصصة', en: 'Custom Requests'},
  bookings: {ar: 'حجوزات المواعيد', en: 'Bookings'},
  promoCodes: {ar: 'أكواد الخصم', en: 'Promo Codes'},
  analytics: {ar: 'التحليلات', en: 'Analytics'},
  testimonials: {ar: 'آراء العملاء', en: 'Testimonials'},
  users: {ar: 'العملاء المسجلون', en: 'Clients'},
  settings: {ar: 'إعدادات الموقع', en: 'Site Settings'},
  team: {ar: 'الفريق والصلاحيات', en: 'Team & Roles'},
};

function formatDateTime(ts: TeamLogDoc['createdAt'], lang: 'ar' | 'en'): string {
  if (!ts) return '—';
  const d = typeof ts.toDate === 'function' ? ts.toDate() : null;
  if (!d) return '—';
  return d.toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US', {
    dateStyle: 'short',
    timeStyle: 'short',
  });
}

export const TeamAdminTab: React.FC = () => {
  const {lang} = useLanguage();
  const [subTab, setSubTab] = useState<'members' | 'logs' | 'guide'>('members');

  const [members, setMembers] = useState<TeamMemberDoc[]>([]);
  const [loadingMembers, setLoadingMembers] = useState(true);
  const [logs, setLogs] = useState<TeamLogDoc[]>([]);
  const [loadingLogs, setLoadingLogs] = useState(false);

  // Add form state
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [phone, setPhone] = useState('');
  const [role, setRole] = useState<AssignableRole>('support');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const [busyEmail, setBusyEmail] = useState<string | null>(null);
  const [confirmDeleteEmail, setConfirmDeleteEmail] = useState<string | null>(null);
  const [copiedEmail, setCopiedEmail] = useState<string | null>(null);
  const [clearingLogs, setClearingLogs] = useState(false);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const loadMembers = useCallback(async () => {
    setLoadingMembers(true);
    try {
      const list = await fetchTeamMembersAdmin();
      setMembers(list);
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تحميل أعضاء الفريق من قاعدة البيانات.'
            : 'Could not load team members.',
      });
    } finally {
      setLoadingMembers(false);
    }
  }, [lang]);

  const loadLogs = useCallback(async () => {
    setLoadingLogs(true);
    try {
      const list = await fetchTeamLogsAdmin(50);
      setLogs(list);
    } catch {
      setLogs([]);
    } finally {
      setLoadingLogs(false);
    }
  }, []);

  useEffect(() => {
    setLoadingMembers(true);
    const unsub = onSnapshot(
      query(collection(db, 'teamMembers'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setMembers(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TeamMemberDoc, 'id'>),
          })),
        );
        setLoadingMembers(false);
      },
      () => {
        setLoadingMembers(false);
      },
    );
    return unsub;
  }, []);

  useEffect(() => {
    if (subTab !== 'logs') return;
    setLoadingLogs(true);
    const unsub = onSnapshot(
      query(collection(db, 'teamLogs'), orderBy('createdAt', 'desc'), limit(50)),
      (snap) => {
        setLogs(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<TeamLogDoc, 'id'>),
          })),
        );
        setLoadingLogs(false);
      },
      () => {
        setLoadingLogs(false);
      },
    );
    return unsub;
  }, [subTab]);

  const adminLoginUrl =
    typeof window !== 'undefined' ? `${window.location.origin}${ADMIN_PATH}` : ADMIN_PATH;

  const buildInviteMessage = (m: Pick<TeamMemberDoc, 'name' | 'email' | 'role'>): string => {
    const roleLabel = ROLE_META[m.role][lang];
    return lang === 'ar'
      ? `أهلاً يا ${m.name} 👋\nتمت إضافتك في لوحة الإدارة بدور: (${roleLabel}).\n\nادخل من هنا بحساب Google المسجّل (${m.email}):\n${adminLoginUrl}\n\nملحوظة: لازم تسجل دخول بنفس الإيميل ده وتكون عامل له تأكيد.`
      : `Hi ${m.name} 👋\nYou've been added to the Admin Dashboard with role: (${roleLabel}).\n\nSign in here using Google (${m.email}):\n${adminLoginUrl}`;
  };

  const handleCopyInvite = async (m: TeamMemberDoc) => {
    try {
      await navigator.clipboard.writeText(buildInviteMessage(m));
      setCopiedEmail(m.email);
      window.setTimeout(() => setCopiedEmail(null), 2000);
    } catch {
      // Ignore clipboard error
    }
  };

  const handleAddMember = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setFeedback(null);
    try {
      await addTeamMemberAdmin({name, email, phone, role, notes});
      setName('');
      setEmail('');
      setPhone('');
      setNotes('');
      await loadMembers();
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? `تمت إضافة العضو بنجاح! يقدر يدخل دلوقتي من الرابط السري للوحة الإدارة (${ADMIN_PATH}) بنفس الإيميل فوراً.`
            : `Member added! They can now sign in at (${ADMIN_PATH}) with that verified Google email.`,
      });
    } catch (err) {
      const msg = err instanceof Error ? err.message : '';
      setFeedback({
        type: 'error',
        text:
          msg === 'INVALID_EMAIL'
            ? lang === 'ar'
              ? 'اكتب بريد إلكتروني صحيح (مثلاً: ahmed@gmail.com).'
              : 'Please enter a valid email address.'
            : msg === 'INVALID_NAME'
              ? lang === 'ar'
                ? 'اكتب اسم العضو (حرفين على الأقل).'
                : 'Please enter a name (at least 2 characters).'
              : lang === 'ar'
                ? 'تعذر حفظ العضو. تأكد من صلاحية حساب المالك.'
                : 'Could not save member. Verify owner permissions.',
      });
    } finally {
      setSaving(false);
    }
  };

  const handleRoleChange = async (member: TeamMemberDoc, nextRole: AssignableRole) => {
    setBusyEmail(member.email);
    setFeedback(null);
    try {
      await updateTeamMemberRoleAdmin(member.email, nextRole);
      setMembers((prev) =>
        prev.map((m) => (m.email === member.email ? {...m, role: nextRole} : m)),
      );
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? `تم تحديث صلاحية ${member.name} إلى «${ROLE_META[nextRole].shortAr}».`
            : `Updated ${member.name}'s role to "${ROLE_META[nextRole].shortEn}".`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تحديث الصلاحية.' : 'Failed to update role.',
      });
    } finally {
      setBusyEmail(null);
    }
  };

  const handleToggleActive = async (member: TeamMemberDoc) => {
    const nextActive = !member.active;
    setBusyEmail(member.email);
    setFeedback(null);
    try {
      await toggleTeamMemberActiveAdmin(member.email, nextActive);
      setMembers((prev) =>
        prev.map((m) => (m.email === member.email ? {...m, active: nextActive} : m)),
      );
      setFeedback({
        type: 'success',
        text: nextActive
          ? lang === 'ar'
            ? `تم تفعيل حساب ${member.name} ويمكنه الدخول الآن.`
            : `${member.name}'s access has been reactivated.`
          : lang === 'ar'
            ? `تم إيقاف دخول ${member.name} فوراً من قاعدة البيانات.`
            : `${member.name}'s access has been paused immediately.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تغيير حالة العضو.' : 'Failed to update member status.',
      });
    } finally {
      setBusyEmail(null);
    }
  };

  const handleDelete = async (emailKey: string) => {
    setBusyEmail(emailKey);
    setFeedback(null);
    try {
      await deleteTeamMemberAdmin(emailKey);
      setMembers((prev) => prev.filter((m) => m.email !== emailKey));
      setConfirmDeleteEmail(null);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم حذف العضو وسحب صلاحياته بالكامل.'
            : 'Member removed and access revoked.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حذف العضو.' : 'Failed to remove member.',
      });
    } finally {
      setBusyEmail(null);
    }
  };

  const handleClearLogs = async () => {
    setClearingLogs(true);
    try {
      await clearTeamLogsAdmin();
      setLogs([]);
      setConfirmClearLogs(false);
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم مسح سجل النشاط.' : 'Activity logs cleared.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر مسح السجل.' : 'Failed to clear logs.',
      });
    } finally {
      setClearingLogs(false);
    }
  };

  return (
    <div className="space-y-6">
      {/* Header + Sub-tabs */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="flex items-center gap-2 font-display text-xl font-bold text-[#F1F5F9]">
            <Users className="h-5 w-5 text-[#22D3EE]" aria-hidden="true" />
            <span>{lang === 'ar' ? 'إدارة الفريق والصلاحيات' : 'Team & Permissions'}</span>
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {lang === 'ar'
              ? 'أضف فريقك بالإيميل فقط — الصلاحيات محمية على مستوى قاعدة البيانات نفسها، وتقدر توقف أو تحذف أي عضو لحظياً.'
              : 'Invite teammates by verified email. Permissions are enforced directly in Firestore rules.'}
          </p>
        </div>

        <div className="flex flex-wrap gap-1 rounded-lg border border-[#6366F1]/20 bg-[#121A33] p-1">
          <button
            type="button"
            onClick={() => setSubTab('members')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium cursor-pointer ${
              subTab === 'members'
                ? 'brand-gradient-bg font-semibold text-white'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? `الأعضاء (${members.length})` : `Members (${members.length})`}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('logs')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium cursor-pointer ${
              subTab === 'logs'
                ? 'brand-gradient-bg font-semibold text-white'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <Activity className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'سجل النشاط' : 'Activity Log'}</span>
          </button>
          <button
            type="button"
            onClick={() => setSubTab('guide')}
            className={`inline-flex h-8 items-center gap-1.5 rounded-md px-3 text-xs font-medium cursor-pointer ${
              subTab === 'guide'
                ? 'brand-gradient-bg font-semibold text-white'
                : 'text-[#94A3B8] hover:text-[#F1F5F9]'
            }`}
          >
            <ShieldCheck className="h-3.5 w-3.5" aria-hidden="true" />
            <span>{lang === 'ar' ? 'دليل الأدوار' : 'Roles Guide'}</span>
          </button>
        </div>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-xs ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-950/25 text-emerald-200'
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

      {/* Sub-tab: Members */}
      {subTab === 'members' && (
        <div className="space-y-6">
          {/* Invite Member Form */}
          <form
            onSubmit={handleAddMember}
            className="theme-card space-y-4 rounded-2xl p-5 sm:p-6"
          >
            <div className="flex items-center gap-2 text-sm font-bold text-[#F1F5F9]">
              <UserPlus className="h-4 w-4 text-[#22D3EE]" aria-hidden="true" />
              <span>{lang === 'ar' ? 'إضافة عضو جديد للفريق' : 'Add Team Member'}</span>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'الاسم *' : 'Name *'}
                </label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={lang === 'ar' ? 'مثلاً: أحمد علي' : 'e.g. Ahmed Ali'}
                  className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'بريد Google (Gmail) *' : 'Google Email *'}
                </label>
                <input
                  type="email"
                  dir="ltr"
                  required
                  value={email}
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="friend@gmail.com"
                  className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'الدور والصلاحية *' : 'Role *'}
                </label>
                <select
                  value={role}
                  onChange={(e) => setRole(e.target.value as AssignableRole)}
                  className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                >
                  {ASSIGNABLE_ROLES.map((r) => (
                    <option key={r} value={r}>
                      {ROLE_META[r][lang]}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="mb-1 block text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'رقم واتساب (اختياري)' : 'WhatsApp (optional)'}
                </label>
                <input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="01xxxxxxxxx"
                  className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>
            </div>

            <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
              <div className="flex-1">
                <label className="mb-1 block text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'ملاحظة داخلية (اختياري)' : 'Internal Note (optional)'}
                </label>
                <input
                  type="text"
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder={
                    lang === 'ar'
                      ? 'مثلاً: مسؤول عن الرد على العملاء من 2 ظهراً لـ 10 مساءً'
                      : 'e.g. Handles client support 2pm–10pm'
                  }
                  className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-sm text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
                />
              </div>

              <button
                type="submit"
                disabled={saving}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-white disabled:opacity-60 cursor-pointer"
              >
                {saving ? (
                  <Loader2 className="h-4 w-4 animate-spin" />
                ) : (
                  <UserPlus className="h-4 w-4" />
                )}
                <span>{lang === 'ar' ? 'إضافة للفريق' : 'Add to Team'}</span>
              </button>
            </div>

            <p className="text-[11px] leading-relaxed text-[#94A3B8]">
              {ROLE_META[role][lang === 'ar' ? 'descriptionAr' : 'descriptionEn']}
            </p>
          </form>

          {/* Members List */}
          <div className="space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-[#F1F5F9]">
                {lang === 'ar' ? 'أعضاء الفريق الحاليون' : 'Current Team Members'}
              </h3>
              <button
                type="button"
                onClick={() => void loadMembers()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 text-xs text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingMembers ? 'animate-spin' : ''}`} />
                <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
              </button>
            </div>

            {loadingMembers ? (
              <div className="flex justify-center py-12">
                <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
              </div>
            ) : members.length === 0 ? (
              <div className="theme-card rounded-2xl p-8 text-center space-y-2">
                <Users className="mx-auto h-8 w-8 text-[#6366F1]/70" aria-hidden="true" />
                <p className="text-sm font-semibold text-[#F1F5F9]">
                  {lang === 'ar' ? 'لسه مفيش أعضاء في الفريق' : 'No team members yet'}
                </p>
                <p className="text-xs text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'ضيف صاحبك أو اتنين من الفورم اللي فوق وابعتلهم دعوة واتساب بضغطة واحدة.'
                    : 'Add your first teammate above and share their invite via WhatsApp.'}
                </p>
              </div>
            ) : (
              members.map((m) => {
                const isBusy = busyEmail === m.email;
                const waUrl = m.phone
                  ? buildWhatsAppUrl(m.phone, buildInviteMessage(m))
                  : null;
                return (
                  <div
                    key={m.id}
                    className={`theme-card flex flex-col gap-4 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between ${
                      !m.active ? 'opacity-70' : ''
                    }`}
                  >
                    <div className="min-w-0 space-y-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-bold text-[#F1F5F9]">{m.name}</span>
                        <span
                          className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${ROLE_META[m.role].badgeClass}`}
                        >
                          {ROLE_META[m.role][lang === 'ar' ? 'shortAr' : 'shortEn']}
                        </span>
                        <span
                          className={`rounded-md px-2 py-0.5 text-[10px] font-semibold ${
                            m.active
                              ? 'bg-emerald-500/15 text-emerald-300'
                              : 'bg-red-500/15 text-red-300'
                          }`}
                        >
                          {m.active
                            ? lang === 'ar'
                              ? 'نشط'
                              : 'Active'
                            : lang === 'ar'
                              ? 'موقوف'
                              : 'Paused'}
                        </span>
                      </div>
                      <p dir="ltr" className="truncate font-mono text-xs text-[#94A3B8] text-start">
                        {m.email}
                      </p>
                      {m.notes && <p className="text-xs text-[#CBD5E1]">{m.notes}</p>}
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <select
                        aria-label={lang === 'ar' ? 'تغيير الدور' : 'Change role'}
                        disabled={isBusy}
                        value={m.role}
                        onChange={(e) =>
                          void handleRoleChange(m, e.target.value as AssignableRole)
                        }
                        className="h-9 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-2.5 text-xs text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none disabled:opacity-50"
                      >
                        {ASSIGNABLE_ROLES.map((r) => (
                          <option key={r} value={r}>
                            {ROLE_META[r][lang === 'ar' ? 'shortAr' : 'shortEn']}
                          </option>
                        ))}
                      </select>

                      <button
                        type="button"
                        onClick={() => void handleCopyInvite(m)}
                        title={lang === 'ar' ? 'نسخ رسالة الدعوة' : 'Copy invite message'}
                        className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-2.5 text-xs text-[#CBD5E1] hover:border-[#22D3EE] cursor-pointer"
                      >
                        {copiedEmail === m.email ? (
                          <Check className="h-3.5 w-3.5 text-emerald-400" />
                        ) : (
                          <Copy className="h-3.5 w-3.5" />
                        )}
                        <span className="hidden md:inline">
                          {copiedEmail === m.email
                            ? lang === 'ar'
                              ? 'تم النسخ'
                              : 'Copied'
                            : lang === 'ar'
                              ? 'نسخ الدعوة'
                              : 'Copy Invite'}
                        </span>
                      </button>

                      {waUrl && (
                        <a
                          href={waUrl}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#25D366]/45 bg-[#25D366]/12 px-2.5 text-xs font-medium text-[#25D366] hover:bg-[#25D366]/20"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span className="hidden md:inline">
                            {lang === 'ar' ? 'دعوة واتساب' : 'WhatsApp Invite'}
                          </span>
                        </a>
                      )}

                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleToggleActive(m)}
                        title={
                          m.active
                            ? lang === 'ar'
                              ? 'إيقاف الدخول مؤقتاً'
                              : 'Pause access'
                            : lang === 'ar'
                              ? 'إعادة تفعيل الدخول'
                              : 'Reactivate access'
                        }
                        className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-amber-500/35 bg-[#0B1020] text-amber-300 hover:bg-amber-950/30 disabled:opacity-50 cursor-pointer"
                      >
                        {m.active ? (
                          <PauseCircle className="h-4 w-4" />
                        ) : (
                          <PlayCircle className="h-4 w-4 text-emerald-400" />
                        )}
                      </button>

                      {confirmDeleteEmail === m.email ? (
                        <div className="flex items-center gap-1">
                          <button
                            type="button"
                            disabled={isBusy}
                            onClick={() => void handleDelete(m.email)}
                            className="h-9 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white hover:bg-red-500 cursor-pointer"
                          >
                            {lang === 'ar' ? 'تأكيد' : 'Confirm'}
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteEmail(null)}
                            className="h-9 rounded-lg border border-[#6366F1]/25 px-2.5 text-xs text-[#94A3B8] cursor-pointer"
                          >
                            {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                          </button>
                        </div>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteEmail(m.email)}
                          aria-label={lang === 'ar' ? 'حذف العضو' : 'Remove member'}
                          className="inline-flex h-9 w-9 items-center justify-center rounded-lg border border-red-500/30 bg-[#0B1020] text-red-400 hover:bg-red-950/30 cursor-pointer"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      )}
                    </div>
                  </div>
                );
              })
            )}
          </div>
        </div>
      )}

      {/* Sub-tab: Activity Log */}
      {subTab === 'logs' && (
        <div className="theme-card space-y-4 rounded-2xl p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h3 className="text-sm font-bold text-[#F1F5F9]">
                {lang === 'ar' ? 'سجل نشاط الفريق (آخر 50 حركة)' : 'Team Activity Log (Latest 50)'}
              </h3>
              <p className="text-xs text-[#94A3B8]">
                {lang === 'ar'
                  ? 'أي تعديل يعمله عضو فريق في المشاريع، الطلبات، الحجوزات، أو الدعم بيتسجّل هنا تلقائياً ومينفعش يتمسح من حسابه.'
                  : 'Actions taken by team members are logged automatically and cannot be altered by them.'}
              </p>
            </div>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => void loadLogs()}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#CBD5E1] cursor-pointer"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
                <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
              </button>
              {logs.length > 0 &&
                (confirmClearLogs ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      disabled={clearingLogs}
                      onClick={() => void handleClearLogs()}
                      className="h-8 rounded-lg bg-red-600 px-3 text-xs font-semibold text-white cursor-pointer"
                    >
                      {lang === 'ar' ? 'تأكيد المسح' : 'Confirm Clear'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearLogs(false)}
                      className="h-8 rounded-lg border border-[#6366F1]/25 px-2.5 text-xs text-[#94A3B8] cursor-pointer"
                    >
                      {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearLogs(true)}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/30 bg-red-950/20 px-3 text-xs text-red-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'مسح السجل' : 'Clear'}</span>
                  </button>
                ))}
            </div>
          </div>

          {loadingLogs ? (
            <div className="flex justify-center py-12">
              <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
            </div>
          ) : logs.length === 0 ? (
            <p className="py-10 text-center text-xs text-[#94A3B8]">
              {lang === 'ar'
                ? 'لا توجد حركات مسجلة حتى الآن.'
                : 'No activity recorded yet.'}
            </p>
          ) : (
            <div className="divide-y divide-[#6366F1]/15">
              {logs.map((entry) => (
                <div
                  key={entry.id}
                  className="flex flex-col gap-1.5 py-3 text-xs sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-bold text-[#F1F5F9]">{entry.actorName}</span>
                    <span
                      className={`rounded border px-1.5 py-0.5 text-[10px] font-semibold ${
                        ROLE_META[entry.actorRole]?.badgeClass ?? ROLE_META.manager.badgeClass
                      }`}
                    >
                      {ROLE_META[entry.actorRole]?.[lang === 'ar' ? 'shortAr' : 'shortEn'] ??
                        entry.actorRole}
                    </span>
                    <span className="text-[#CBD5E1]">{entry.action}</span>
                    {entry.target && (
                      <span className="rounded bg-[#0B1020] px-2 py-0.5 font-mono text-[11px] text-[#22D3EE]">
                        {entry.target}
                      </span>
                    )}
                  </div>
                  <span className="shrink-0 tabular-nums text-[11px] text-[#94A3B8]">
                    {formatDateTime(entry.createdAt, lang)}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Sub-tab: Roles Guide */}
      {subTab === 'guide' && (
        <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
          {(['owner', 'manager', 'support', 'developer'] as const).map((r) => {
            const meta = ROLE_META[r];
            return (
              <div key={r} className="theme-card space-y-3 rounded-2xl p-5">
                <div className="flex items-center justify-between gap-2">
                  <h3 className="font-bold text-[#F1F5F9]">{meta[lang]}</h3>
                  <span
                    className={`rounded-md border px-2 py-0.5 text-[10px] font-semibold ${meta.badgeClass}`}
                  >
                    {meta[lang === 'ar' ? 'shortAr' : 'shortEn']}
                  </span>
                </div>
                <p className="text-xs leading-relaxed text-[#94A3B8]">
                  {meta[lang === 'ar' ? 'descriptionAr' : 'descriptionEn']}
                </p>
                <div className="flex flex-wrap gap-1.5 pt-1">
                  {meta.allowedTabs.map((t) => (
                    <span
                      key={t}
                      className="rounded-md border border-[#6366F1]/25 bg-[#0B1020] px-2 py-1 text-[11px] text-[#E2E8F0]"
                    >
                      {TAB_LABEL[t]?.[lang] ?? t}
                    </span>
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
