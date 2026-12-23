import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Clock,
  Copy,
  Loader2,
  Mail,
  RefreshCw,
  Search,
  Users,
} from 'lucide-react';
import {collection, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {db} from '../../lib/firebase';
import {fetchAllUsersAdmin, type UserProfileDoc} from '../../lib/userProfileService';

function formatArabicDate(ts?: {toDate?: () => Date} | null): string {
  if (!ts || typeof ts.toDate !== 'function') return '—';
  try {
    return new Intl.DateTimeFormat('ar-EG', {
      dateStyle: 'medium',
      timeStyle: 'short',
    }).format(ts.toDate());
  } catch {
    return '—';
  }
}

export const UsersAdminTab: React.FC = () => {
  const [users, setUsers] = useState<UserProfileDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [copiedUid, setCopiedUid] = useState<string | null>(null);

  const loadUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const list = await fetchAllUsersAdmin();
      setUsers(list);
    } catch {
      setError('تعذر تحميل قائمة العملاء المسجلين. تأكد من الصلاحيات وحاول مجدداً.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    setLoading(true);
    const unsub = onSnapshot(
      query(collection(db, 'users'), orderBy('lastLoginAt', 'desc'), limit(200)),
      (snap) => {
        setUsers(
          snap.docs.map((d) => ({
            uid: d.id,
            ...(d.data() as Omit<UserProfileDoc, 'uid'>),
          })),
        );
        setError(null);
        setLoading(false);
      },
      () => {
        setLoading(false);
      },
    );
    return unsub;
  }, []);

  const filtered = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    if (!q) return users;
    return users.filter(
      (u) =>
        u.displayName.toLowerCase().includes(q) ||
        u.email.toLowerCase().includes(q) ||
        u.uid.toLowerCase().includes(q),
    );
  }, [users, searchQuery]);

  const handleCopyEmail = async (uid: string, email: string) => {
    try {
      await navigator.clipboard.writeText(email);
      setCopiedUid(uid);
      window.setTimeout(() => setCopiedUid(null), 1800);
    } catch {
      // ignore clipboard errors
    }
  };

  const googleCount = users.filter((u) => u.provider === 'google.com').length;
  const emailCount = users.filter((u) => u.provider === 'password').length;

  return (
    <div className="space-y-6">
      {/* Header + Stats */}
      <div className="flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="font-display text-xl font-bold text-[#F1F5F9] sm:text-2xl">
            العملاء المسجلون
          </h2>
          <p className="mt-1 text-xs text-[#94A3B8] sm:text-sm">
            كل عميل يسجّل الدخول بحساب Gmail أو البريد يظهر هنا تلقائياً مع آخر وقت دخول.
          </p>
        </div>

        <button
          type="button"
          onClick={() => void loadUsers()}
          disabled={loading}
          className="inline-flex h-10 shrink-0 items-center justify-center gap-2 self-start rounded-xl border border-[#6366F1]/35 bg-[#121A33] px-4 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] disabled:opacity-60 cursor-pointer sm:self-auto"
        >
          <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
          <span>تحديث القائمة</span>
        </button>
      </div>

      {/* KPI Summary Cards */}
      <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
        <div className="rounded-2xl border border-[#6366F1]/25 bg-[#121A33] p-4">
          <p className="text-xs text-[#94A3B8]">إجمالي العملاء المسجلين</p>
          <p className="mt-1 text-2xl font-bold text-[#F1F5F9] tabular-nums">{users.length}</p>
        </div>
        <div className="rounded-2xl border border-[#22D3EE]/25 bg-[#121A33] p-4">
          <p className="text-xs text-[#94A3B8]">عبر Google / Gmail</p>
          <p className="mt-1 text-2xl font-bold text-[#22D3EE] tabular-nums">{googleCount}</p>
        </div>
        <div className="rounded-2xl border border-[#6366F1]/25 bg-[#121A33] p-4">
          <p className="text-xs text-[#94A3B8]">عبر البريد وكلمة السر</p>
          <p className="mt-1 text-2xl font-bold text-[#818CF8] tabular-nums">{emailCount}</p>
        </div>
      </div>

      {/* Search */}
      <div className="relative">
        <Search className="pointer-events-none absolute start-3.5 top-1/2 h-4 w-4 -translate-y-1/2 text-[#64748B]" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="ابحث بالاسم أو البريد الإلكتروني (Gmail)..."
          className="h-11 w-full rounded-xl border border-[#6366F1]/25 bg-[#121A33] ps-10 pe-4 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
        />
      </div>

      {error && (
        <div className="flex items-start gap-2 rounded-xl border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-200">
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-400" />
          <span>{error}</span>
        </div>
      )}

      {loading ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#6366F1]/20 bg-[#121A33] p-12 text-center">
          <Loader2 className="h-7 w-7 animate-spin text-[#22D3EE]" />
          <p className="mt-3 text-xs text-[#94A3B8]">جاري تحميل حسابات العملاء...</p>
        </div>
      ) : filtered.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-2xl border border-[#6366F1]/20 bg-[#121A33] p-12 text-center">
          <Users className="h-9 w-9 text-[#64748B]" />
          <p className="mt-3 text-sm font-semibold text-[#F1F5F9]">
            {searchQuery.trim()
              ? 'لا يوجد عميل يطابق بحثك'
              : 'لا يوجد عملاء مسجلون حتى الآن'}
          </p>
          <p className="mt-1 text-xs text-[#94A3B8]">
            {searchQuery.trim()
              ? 'جرّب البحث بكلمة أو بريد مختلف.'
              : 'بمجرد تسجيل أي زائر الدخول بحساب Gmail سيظهر اسمه وبريده هنا.'}
          </p>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {filtered.map((client) => {
            const label = client.displayName || client.email.split('@')[0] || 'Client';
            const initial = (label[0] || 'U').toUpperCase();
            const isGoogle = client.provider === 'google.com';

            return (
              <div
                key={client.uid}
                className="flex flex-col justify-between gap-4 rounded-2xl border border-[#6366F1]/25 bg-[#121A33] p-4 transition-colors hover:border-[#6366F1]/50"
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="flex min-w-0 items-center gap-3">
                    {client.photoURL ? (
                      <img
                        src={client.photoURL}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-11 w-11 shrink-0 rounded-full object-cover ring-1 ring-[#22D3EE]/40"
                      />
                    ) : (
                      <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-full bg-[#4F46E5] text-sm font-bold text-white">
                        {initial}
                      </div>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <p className="truncate text-sm font-bold text-[#F1F5F9]">{label}</p>
                        {client.emailVerified && (
                          <span
                            title="بريد موثق"
                            className="inline-flex items-center gap-1 rounded-full border border-emerald-500/35 bg-emerald-500/10 px-2 py-0.5 text-[10px] font-semibold text-emerald-300"
                          >
                            <CheckCircle2 className="h-3 w-3" />
                            <span>موثّق</span>
                          </span>
                        )}
                      </div>
                      <div className="mt-1 flex items-center gap-1.5 text-xs text-[#22D3EE]">
                        <Mail className="h-3 w-3 shrink-0" />
                        <span dir="ltr" className="truncate font-mono">
                          {client.email}
                        </span>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => void handleCopyEmail(client.uid, client.email)}
                    title="نسخ البريد الإلكتروني"
                    className="inline-flex h-8 shrink-0 items-center gap-1 rounded-lg border border-[#6366F1]/30 bg-[#0B1020] px-2.5 text-[11px] font-medium text-[#CBD5E1] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
                  >
                    {copiedUid === client.uid ? (
                      <>
                        <Check className="h-3.5 w-3.5 text-emerald-400" />
                        <span>تم النسخ</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3.5 w-3.5" />
                        <span>نسخ</span>
                      </>
                    )}
                  </button>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-[#6366F1]/18 pt-3 text-[11px] text-[#94A3B8]">
                  <span
                    className={`rounded-full border px-2.5 py-0.5 font-semibold ${
                      isGoogle
                        ? 'border-[#22D3EE]/35 bg-[#22D3EE]/10 text-[#22D3EE]'
                        : 'border-[#6366F1]/35 bg-[#6366F1]/10 text-[#818CF8]'
                    }`}
                  >
                    {isGoogle ? 'Google / Gmail' : client.provider === 'password' ? 'بريد وكلمة سر' : 'أخرى'}
                  </span>
                  <div className="flex flex-wrap items-center gap-3">
                    <span className="inline-flex items-center gap-1">
                      <Clock className="h-3 w-3" />
                      <span>آخر دخول: {formatArabicDate(client.lastLoginAt)}</span>
                    </span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
