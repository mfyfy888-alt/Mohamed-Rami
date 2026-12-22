import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {BarChart3, Calendar, Eye, Loader2, Package, RefreshCw} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {
  fetchAnalyticsAdmin,
  type AnalyticsEventType,
  type AnalyticsStatDoc,
} from '../../lib/analyticsService';
import {WhatsAppIcon} from '../SocialIcons';

const TYPE_META: Record<AnalyticsEventType, {ar: string; en: string; color: string}> = {
  project_view: {ar: 'مشاهدات المشاريع', en: 'Project Views', color: 'from-[#6366F1] to-[#22D3EE]'},
  package_click: {ar: 'ضغطات الباقات', en: 'Package Clicks', color: 'from-[#818CF8] to-[#4F46E5]'},
  whatsapp_click: {ar: 'ضغطات واتساب', en: 'WhatsApp Clicks', color: 'from-[#25D366] to-[#1DA851]'},
  calculator_quote: {ar: 'حساب تكلفة المشروع', en: 'Project Cost Quotes', color: 'from-[#22D3EE] to-[#0891B2]'},
  booking_submit: {ar: 'حجوزات المواعيد', en: 'Call Bookings', color: 'from-[#A78BFA] to-[#6366F1]'},
};

export const AnalyticsAdminTab: React.FC = () => {
  const {lang} = useLanguage();
  const [stats, setStats] = useState<AnalyticsStatDoc[]>([]);
  const [loading, setLoading] = useState(true);

  const load = useCallback(async () => {
    setLoading(true);
    try {
      const list = await fetchAnalyticsAdmin();
      setStats(list);
    } catch {
      setStats([]);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void load();
  }, [load]);

  const totals = useMemo(() => {
    const out: Record<AnalyticsEventType, number> = {
      project_view: 0,
      package_click: 0,
      whatsapp_click: 0,
      calculator_quote: 0,
      booking_submit: 0,
    };
    for (const s of stats) {
      out[s.type] = (out[s.type] || 0) + s.count;
    }
    return out;
  }, [stats]);

  const maxCount = useMemo(
    () => stats.reduce((max, s) => Math.max(max, s.count), 1),
    [stats],
  );

  const kpis = [
    {key: 'project_view' as const, icon: <Eye className="h-4 w-4 text-[#22D3EE]" />, value: totals.project_view},
    {key: 'package_click' as const, icon: <Package className="h-4 w-4 text-[#818CF8]" />, value: totals.package_click},
    {key: 'whatsapp_click' as const, icon: <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />, value: totals.whatsapp_click},
    {key: 'booking_submit' as const, icon: <Calendar className="h-4 w-4 text-[#A78BFA]" />, value: totals.booking_submit},
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-2">
          <BarChart3 className="h-5 w-5 text-[#22D3EE]" />
          <h2 className="font-display text-xl font-bold text-[#F1F5F9]">
            {lang === 'ar' ? 'إحصائيات التفاعل الحقيقية' : 'Live Interaction Analytics'}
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

      {/* KPI Cards */}
      <div className="grid grid-cols-2 gap-4 lg:grid-cols-4">
        {kpis.map((kpi) => (
          <div key={kpi.key} className="theme-card rounded-2xl p-5 space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-xs font-medium text-[#94A3B8]">
                {TYPE_META[kpi.key][lang]}
              </span>
              {kpi.icon}
            </div>
            <p className="font-display text-3xl font-extrabold text-[#F1F5F9] tabular-nums">
              {kpi.value.toLocaleString('en-US')}
            </p>
          </div>
        ))}
      </div>

      {/* Breakdown Bars */}
      {loading ? (
        <div className="flex justify-center py-14">
          <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
        </div>
      ) : stats.length === 0 ? (
        <div className="theme-card rounded-2xl p-10 text-center space-y-2">
          <BarChart3 className="mx-auto h-9 w-9 text-[#6366F1]/60" />
          <p className="text-sm font-semibold text-[#F1F5F9]">
            {lang === 'ar' ? 'لا توجد إحصائيات مسجلة بعد' : 'No analytics recorded yet'}
          </p>
          <p className="text-xs text-[#94A3B8]">
            {lang === 'ar'
              ? 'ستظهر الأرقام هنا تلقائياً فور زيارة المشاريع أو الضغط على الباقات وواتساب وحجز المواعيد.'
              : 'Counters appear automatically as visitors view projects, click packages, or book calls.'}
          </p>
        </div>
      ) : (
        <div className="theme-card rounded-2xl p-6 space-y-4">
          <h3 className="text-sm font-bold text-[#F1F5F9]">
            {lang === 'ar' ? 'أكثر العناصر تفاعلاً' : 'Top Interactions'}
          </h3>
          <div className="space-y-4">
            {stats.map((item) => {
              const pct = Math.max(4, Math.round((item.count / maxCount) * 100));
              const meta = TYPE_META[item.type] || TYPE_META.project_view;
              return (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between gap-3 text-xs">
                    <div className="min-w-0">
                      <span className="font-semibold text-[#F1F5F9]">{item.label}</span>
                      <span className="ms-2 text-[11px] text-[#94A3B8]">({meta[lang]})</span>
                    </div>
                    <span className="font-mono font-bold text-[#22D3EE] tabular-nums">
                      {item.count.toLocaleString('en-US')}
                    </span>
                  </div>
                  <div className="h-2.5 w-full overflow-hidden rounded-full bg-[#0B1020]">
                    <div
                      className={`h-full rounded-full bg-gradient-to-r ${meta.color} transition-all duration-500`}
                      style={{width: `${pct}%`}}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
