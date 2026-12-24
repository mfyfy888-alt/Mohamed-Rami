import React, {useCallback, useEffect, useState} from 'react';
import {CheckCircle2, Gift, Loader2, Plus, RefreshCw, Tag, Trash2, XCircle} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {
  deletePromoCodeAdmin,
  fetchPromoCodesAdmin,
  normalizePromoCode,
  savePromoCodeAdmin,
  type PromoCodeDoc,
} from '../../lib/promoCodesService';
import {
  approveAndRewardReferralAdmin,
  deleteReferralAdmin,
  fetchAllReferralsAdmin,
  rejectReferralAdmin,
  type ReferralDoc,
} from '../../lib/referralsService';

export const PromoCodesAdminTab: React.FC = () => {
  const {lang} = useLanguage();
  const [codes, setCodes] = useState<PromoCodeDoc[]>([]);
  const [loading, setLoading] = useState(true);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const [newCode, setNewCode] = useState('');
  const [discountPercent, setDiscountPercent] = useState(15);
  const [expiresAt, setExpiresAt] = useState('');
  const [maxUses, setMaxUses] = useState(0);
  const [label, setLabel] = useState('');
  const [confirmDelete, setConfirmDelete] = useState<string | null>(null);
  const [referrals, setReferrals] = useState<ReferralDoc[]>([]);
  const [rewardPercentDrafts, setRewardPercentDrafts] = useState<Record<string, number>>({});
  const [refBusyId, setRefBusyId] = useState<string | null>(null);
  const [refNotice, setRefNotice] = useState<string | null>(null);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const [list, refList] = await Promise.all([
        fetchPromoCodesAdmin(),
        fetchAllReferralsAdmin().catch(() => [] as ReferralDoc[]),
      ]);
      setCodes(list);
      setReferrals(refList);
    } catch {
      setCodes([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const handleGenerateCode = () => {
    const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    const bytes = new Uint8Array(8);
    if (typeof window !== 'undefined' && window.crypto?.getRandomValues) {
      window.crypto.getRandomValues(bytes);
    } else {
      for (let i = 0; i < bytes.length; i += 1) {
        bytes[i] = Math.floor(Math.random() * 256);
      }
    }
    let out = '';
    for (let i = 0; i < bytes.length; i += 1) {
      out += alphabet[bytes[i] % alphabet.length];
    }
    setNewCode(out);
    setError(null);
  };

  const handleCreate = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const code = normalizePromoCode(newCode);
    if (code.length < 3) {
      setError(
        lang === 'ar'
          ? 'الكود يجب أن يكون 3 أحرف/أرقام إنجليزية على الأقل.'
          : 'Promo code must be at least 3 uppercase alphanumeric characters.',
      );
      return;
    }

    setBusy(true);
    try {
      await savePromoCodeAdmin(
        {
          code,
          discountPercent,
          active: true,
          expiresAt,
          maxUses,
          usedCount: 0,
          label,
        },
        true,
      );
      setNewCode('');
      setLabel('');
      setExpiresAt('');
      setMaxUses(0);
      await load();
    } catch {
      setError(lang === 'ar' ? 'تعذر حفظ الكود.' : 'Failed to save promo code.');
    } finally {
      setBusy(false);
    }
  };

  const handleToggleActive = async (item: PromoCodeDoc) => {
    await savePromoCodeAdmin({...item, active: !item.active}, false, item.createdAt);
    setCodes((prev) => prev.map((c) => (c.code === item.code ? {...c, active: !c.active} : c)));
  };

  const handleDelete = async (code: string) => {
    await deletePromoCodeAdmin(code);
    setCodes((prev) => prev.filter((c) => c.code !== code));
    setConfirmDelete(null);
  };

  const handleRewardReferral = async (ref: ReferralDoc) => {
    setRefBusyId(ref.id);
    setRefNotice(null);
    const pct = rewardPercentDrafts[ref.id] ?? 15;
    try {
      const coupon = await approveAndRewardReferralAdmin(ref, pct);
      setRefNotice(
        lang === 'ar'
          ? `تم إصدار كود المكافأة ${coupon} بخصم ${pct}% وإرسال إشعار فوري لصاحب الترشيح!`
          : `Issued reward coupon ${coupon} (${pct}% off) and notified the referrer!`,
      );
      await load();
    } catch {
      setRefNotice(
        lang === 'ar' ? 'تعذر إصدار كود المكافأة.' : 'Could not issue reward code.',
      );
    } finally {
      setRefBusyId(null);
    }
  };

  const handleRejectReferral = async (id: string) => {
    setRefBusyId(id);
    try {
      await rejectReferralAdmin(id);
      setReferrals((prev) => prev.map((r) => (r.id === id ? {...r, status: 'rejected'} : r)));
    } finally {
      setRefBusyId(null);
    }
  };

  const handleDeleteReferral = async (id: string) => {
    setRefBusyId(id);
    try {
      await deleteReferralAdmin(id);
      setReferrals((prev) => prev.filter((r) => r.id !== id));
    } finally {
      setRefBusyId(null);
    }
  };

  return (
    <div className="space-y-6">
      <div className="flex items-center gap-2">
        <Tag className="h-5 w-5 text-[#22D3EE]" />
        <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
          {lang === 'ar' ? `أكواد الخصم والكوبونات (${codes.length})` : `Promo Codes (${codes.length})`}
        </h2>
      </div>

      {/* Add new promo code form */}
      <form onSubmit={handleCreate} className="theme-card rounded-2xl p-5 space-y-4">
        <h3 className="text-sm font-bold text-[#F1F5F9]">
          {lang === 'ar' ? 'إنشاء كود خصم جديد' : 'Create New Promo Code'}
        </h3>
        <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-5">
          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]">
              {lang === 'ar' ? 'الكود (إنجليزي)' : 'Code'}
            </label>
            <div className="flex gap-1.5">
              <input
                type="text"
                dir="ltr"
                required
                maxLength={32}
                value={newCode}
                onChange={(e) => setNewCode(e.target.value.toUpperCase())}
                className="h-10 min-w-0 flex-1 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 font-mono text-xs uppercase text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
              />
              <button
                type="button"
                onClick={handleGenerateCode}
                title={lang === 'ar' ? 'توليد كود عشوائي' : 'Generate random code'}
                className="inline-flex h-10 shrink-0 items-center justify-center gap-1 rounded-lg border border-[#22D3EE]/40 bg-[#1B2547] px-2.5 text-[11px] font-semibold text-[#22D3EE] transition-colors hover:bg-[#22D3EE] hover:text-[#0B1020] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">{lang === 'ar' ? 'توليد' : 'Gen'}</span>
              </button>
            </div>
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]">
              {lang === 'ar' ? 'نسبة الخصم %' : 'Discount %'}
            </label>
            <input
              type="number"
              min={1}
              max={90}
              required
              value={discountPercent}
              onChange={(e) => setDiscountPercent(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#F1F5F9]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]">
              {lang === 'ar' ? 'تاريخ الانتهاء (اختياري)' : 'Expiry Date'}
            </label>
            <input
              type="date"
              dir="ltr"
              value={expiresAt}
              onChange={(e) => setExpiresAt(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#F1F5F9]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]">
              {lang === 'ar' ? 'أقصى استخدام (0 = مفتوح)' : 'Max Uses (0=∞)'}
            </label>
            <input
              type="number"
              min={0}
              value={maxUses}
              onChange={(e) => setMaxUses(Number(e.target.value))}
              className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#F1F5F9]"
            />
          </div>
          <div>
            <label className="mb-1 block text-xs text-[#94A3B8]">
              {lang === 'ar' ? 'وصف قصير' : 'Note'}
            </label>
            <input
              type="text"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
              className="h-10 w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 text-xs text-[#F1F5F9] focus:border-[#22D3EE] focus:outline-none"
            />
          </div>
        </div>
        {error && <p className="text-xs text-red-300">{error}</p>}
        <button
          type="submit"
          disabled={busy}
          className="inline-flex h-10 items-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] cursor-pointer disabled:opacity-60"
        >
          {busy ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Plus className="h-3.5 w-3.5" />}
          <span>{lang === 'ar' ? 'حفظ الكود' : 'Add Code'}</span>
        </button>
      </form>

      {loading ? (
        <div className="flex justify-center py-12">
          <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
        </div>
      ) : codes.length === 0 ? (
        <div className="theme-card rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
          {lang === 'ar' ? 'لا توجد أكواد خصم بعد.' : 'No promo codes yet.'}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3 md:grid-cols-2">
          {codes.map((item) => (
            <div
              key={item.code}
              className="theme-card flex items-center justify-between gap-4 rounded-2xl p-4"
            >
              <div className="min-w-0 space-y-1">
                <div className="flex flex-wrap items-center gap-2">
                  <span dir="ltr" className="font-mono text-base font-bold text-[#22D3EE]">
                    {item.code}
                  </span>
                  <span className="rounded-md border border-emerald-500/35 bg-emerald-500/12 px-2 py-0.5 text-[11px] font-bold text-emerald-300">
                    -{item.discountPercent}%
                  </span>
                </div>
                <p className="text-xs text-[#94A3B8]">
                  {lang === 'ar' ? 'الاستخدام:' : 'Used:'} {item.usedCount} /{' '}
                  {item.maxUses === 0 ? '∞' : item.maxUses}
                  {item.expiresAt ? ` · ${lang === 'ar' ? 'ينتهي' : 'Exp:'} ${item.expiresAt}` : ''}
                  {item.label ? ` · ${item.label}` : ''}
                </p>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => void handleToggleActive(item)}
                  className={`h-8 rounded-lg border px-3 text-[11px] font-semibold cursor-pointer ${
                    item.active
                      ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                      : 'border-[#6366F1]/25 bg-[#0B1020] text-[#94A3B8]'
                  }`}
                >
                  {item.active ? (lang === 'ar' ? 'مفعّل' : 'Active') : lang === 'ar' ? 'متوقف' : 'Off'}
                </button>
                {confirmDelete === item.code ? (
                  <button
                    type="button"
                    onClick={() => void handleDelete(item.code)}
                    className="h-8 rounded-lg bg-red-600 px-2.5 text-[11px] font-semibold text-white cursor-pointer"
                  >
                    {lang === 'ar' ? 'تأكيد' : 'Yes'}
                  </button>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmDelete(item.code)}
                    aria-label="Delete"
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 bg-[#0B1020] text-red-400 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Referrals Management & Auto Reward Coupons */}
      <div className="space-y-4 border-t border-[#6366F1]/18 pt-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex items-center gap-2">
            <Gift className="h-5 w-5 text-amber-300" />
            <h3 className="font-display text-lg font-bold text-[#F1F5F9]">
              {lang === 'ar'
                ? `ترشيحات العملاء والمكافآت (${referrals.length})`
                : `Client Referrals & Rewards (${referrals.length})`}
            </h3>
          </div>
          <p className="text-xs text-[#94A3B8]">
            {lang === 'ar'
              ? 'عند الموافقة يتم توليد كود خصم للاستخدام مرة واحدة وإرساله بإشعار فوري لصاحب الترشيح.'
              : 'Approving creates a single-use promo code and notifies the referrer instantly.'}
          </p>
        </div>

        {refNotice && (
          <div className="flex items-center gap-2 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-2.5 text-xs text-emerald-200">
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
            <span>{refNotice}</span>
          </div>
        )}

        {referrals.length === 0 ? (
          <div className="theme-card rounded-2xl p-8 text-center text-xs text-[#94A3B8]">
            {lang === 'ar'
              ? 'لا توجد ترشيحات مسجلة بعد. يظهر هنا أي طلب قادم عبر رابط ترشيح عميل آخر.'
              : 'No referrals recorded yet. Orders placed via a referral link will appear here.'}
          </div>
        ) : (
          <div className="space-y-3">
            {referrals.map((ref) => {
              const isBusy = refBusyId === ref.id;
              const pct = rewardPercentDrafts[ref.id] ?? 15;
              return (
                <div
                  key={ref.id}
                  className="theme-card flex flex-col gap-3 rounded-2xl p-4 sm:flex-row sm:items-center sm:justify-between"
                >
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span dir="ltr" className="font-mono font-bold text-[#22D3EE]">
                        {ref.referralCode}
                      </span>
                      <span
                        className={`rounded-md border px-2 py-0.5 text-[11px] font-semibold ${
                          ref.status === 'rewarded'
                            ? 'border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                            : ref.status === 'rejected'
                              ? 'border-red-500/40 bg-red-950/30 text-red-300'
                              : 'border-amber-500/40 bg-amber-500/12 text-amber-300'
                        }`}
                      >
                        {ref.status === 'rewarded'
                          ? lang === 'ar'
                            ? `تمت المكافأة (${ref.rewardPercent}%)`
                            : `Rewarded (${ref.rewardPercent}%)`
                          : ref.status === 'rejected'
                            ? lang === 'ar'
                              ? 'مرفوض'
                              : 'Rejected'
                            : lang === 'ar'
                              ? 'قيد المراجعة'
                              : 'Pending'}
                      </span>
                      {ref.rewardPromoCode && (
                        <span
                          dir="ltr"
                          className="rounded-md border border-[#22D3EE]/35 bg-[#0B1020] px-2 py-0.5 font-mono text-[11px] font-bold text-[#22D3EE]"
                        >
                          {ref.rewardPromoCode}
                        </span>
                      )}
                    </div>
                    <p className="text-xs text-[#E2E8F0]">
                      {lang === 'ar' ? 'العميل الجديد:' : 'Referred:'}{' '}
                      <span className="font-semibold">{ref.referredName}</span>
                      {ref.orderId ? ` · #${ref.orderId}` : ''}
                    </p>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {ref.status === 'pending' && (
                      <>
                        <select
                          value={pct}
                          onChange={(e) =>
                            setRewardPercentDrafts((prev) => ({
                              ...prev,
                              [ref.id]: Number(e.target.value),
                            }))
                          }
                          className="h-8 rounded-lg border border-[#6366F1]/30 bg-[#0B1020] px-2 text-xs text-[#F1F5F9]"
                        >
                          {[10, 15, 20, 25, 30].map((v) => (
                            <option key={v} value={v}>
                              {v}%
                            </option>
                          ))}
                        </select>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRewardReferral(ref)}
                          className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-emerald-600 px-3 text-xs font-bold text-white hover:bg-emerald-500 disabled:opacity-50 cursor-pointer"
                        >
                          {isBusy ? (
                            <Loader2 className="h-3.5 w-3.5 animate-spin" />
                          ) : (
                            <Gift className="h-3.5 w-3.5" />
                          )}
                          <span>
                            {lang === 'ar' ? 'موافقة وإصدار كود' : 'Approve & Reward'}
                          </span>
                        </button>
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleRejectReferral(ref.id)}
                          aria-label={lang === 'ar' ? 'رفض' : 'Reject'}
                          className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 text-red-400 hover:bg-red-950/30 cursor-pointer"
                        >
                          <XCircle className="h-3.5 w-3.5" />
                        </button>
                      </>
                    )}
                    <button
                      type="button"
                      disabled={isBusy}
                      onClick={() => void handleDeleteReferral(ref.id)}
                      aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#6366F1]/25 text-[#94A3B8] hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
