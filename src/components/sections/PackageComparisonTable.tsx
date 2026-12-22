import React, {useState} from 'react';
import {Check, Minus, Sparkles} from 'lucide-react';
import type {PackageItem} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {formatPackagePrice} from '../../lib/priceFormatter';
import {getPackageTierMeta} from '../../lib/packageMeta';

interface PackageComparisonTableProps {
  packages: PackageItem[];
  onSelectPackage: (pkg: PackageItem) => void;
}

interface MatrixRow {
  id: string;
  label: {ar: string; en: string};
  evaluate: (pkg: PackageItem, index: number, total: number) => boolean | {ar: string; en: string};
}

const COMPARISON_ROWS: MatrixRow[] = [
  {
    id: 'responsive',
    label: {ar: 'تصميم متجاوب (موبايل + تابلت + كمبيوتر)', en: 'Responsive (Mobile, Tablet, Desktop)'},
    evaluate: () => true,
  },
  {
    id: 'bilingual',
    label: {ar: 'دعم اللغتين العربية والإنجليزية (RTL/LTR)', en: 'Bilingual AR / EN (RTL/LTR)'},
    evaluate: (_pkg, idx, total) => idx >= 1 || total === 1,
  },
  {
    id: 'seo',
    label: {ar: 'تهيئة أساسية لمحركات البحث (SEO)', en: 'Search Engine Optimization (SEO)'},
    evaluate: () => true,
  },
  {
    id: 'whatsapp',
    label: {ar: 'ربط الطلبات والتواصل عبر واتساب', en: 'WhatsApp Ordering & Integration'},
    evaluate: () => true,
  },
  {
    id: 'dashboard',
    label: {ar: 'لوحة تحكم لإدارة المحتوى والطلبات', en: 'Admin Dashboard for Content & Orders'},
    evaluate: (_pkg, idx) => idx >= 1,
  },
  {
    id: 'analytics',
    label: {ar: 'تتبع الأداء وتحليلات الزوار', en: 'Live Performance & Analytics'},
    evaluate: (_pkg, idx, total) => idx === total - 1,
  },
  {
    id: 'speed',
    label: {ar: 'تحسين السرعة وتجربة المستخدم المتقدمة', en: 'Speed & Advanced UX Polish'},
    evaluate: () => true,
  },
  {
    id: 'delivery',
    label: {ar: 'مدة التنفيذ المتوقعة', en: 'Estimated Delivery'},
    evaluate: (pkg, idx, total) => getPackageTierMeta(pkg, idx, total).deliveryTime,
  },
  {
    id: 'revisions',
    label: {ar: 'جولات التعديل المجانية', en: 'Free Revisions'},
    evaluate: (pkg, idx, total) => getPackageTierMeta(pkg, idx, total).revisions,
  },
  {
    id: 'support',
    label: {ar: 'دعم فني بعد التسليم', en: 'Post-Launch Support'},
    evaluate: (pkg, idx, total) => getPackageTierMeta(pkg, idx, total).supportDuration,
  },
];

export const PackageComparisonTable: React.FC<PackageComparisonTableProps> = ({
  packages,
  onSelectPackage,
}) => {
  const {lang} = useLanguage();
  const [selectedMobileIdx, setSelectedMobileIdx] = useState(
    Math.max(
      0,
      packages.findIndex((p) => p.recommended),
    ),
  );

  if (packages.length < 2) return null;

  const safeMobileIdx = Math.min(packages.length - 1, Math.max(0, selectedMobileIdx));
  const activeMobilePkg = packages[safeMobileIdx];
  const mobileOrig = activeMobilePkg.showPrice ? formatPackagePrice(activeMobilePkg.price, lang) : '';
  const mobileDisc =
    activeMobilePkg.showPrice && activeMobilePkg.discountEnabled
      ? formatPackagePrice(activeMobilePkg.discountPrice, lang)
      : '';
  const mobilePrice = mobileDisc || mobileOrig;

  return (
    <div className="mt-10 overflow-hidden rounded-2xl border border-[#6366F1]/22 bg-[#121A33] sm:mt-12">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#6366F1]/18 px-4 py-4 sm:px-6">
        <div>
          <h3 className="font-display text-lg font-bold text-[#F1F5F9] sm:text-xl">
            {lang === 'ar' ? 'مقارنة سريعة بين الباقات' : 'Quick Package Comparison'}
          </h3>
          <p className="mt-0.5 text-xs text-[#94A3B8]">
            {lang === 'ar'
              ? 'اختر الباقة الأنسب لحجم مشروعك بكل وضوح.'
              : 'Compare core deliverables side-by-side to pick the right plan.'}
          </p>
        </div>
      </div>

      {/* Mobile View: Crisp Switchable Package Comparison (No Horizontal Scroll) */}
      <div className="space-y-4 p-4 md:hidden">
        <div
          className="grid gap-1.5 rounded-xl border border-[#6366F1]/20 bg-[#0B1020] p-1"
          style={{gridTemplateColumns: `repeat(${packages.length}, minmax(0, 1fr))`}}
        >
          {packages.map((pkg, idx) => {
            const active = idx === safeMobileIdx;
            return (
              <button
                key={pkg.id}
                type="button"
                onClick={() => setSelectedMobileIdx(idx)}
                className={`flex min-h-[40px] items-center justify-center gap-1 rounded-lg px-2 py-1.5 text-center text-[11px] font-bold leading-tight transition-all cursor-pointer ${
                  active
                    ? 'brand-gradient-bg text-[#F1F5F9] shadow-sm'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                {pkg.recommended && active && (
                  <Sparkles className="h-3 w-3 shrink-0" aria-hidden="true" />
                )}
                <span className="truncate">{pkg.name[lang]}</span>
              </button>
            );
          })}
        </div>

        {mobilePrice && (
          <div className="flex items-center justify-between rounded-xl border border-[#6366F1]/20 bg-[#0B1020]/55 px-4 py-3">
            <span className="text-xs font-medium text-[#94A3B8]">
              {activeMobilePkg.name[lang]}
            </span>
            <span className="flex items-baseline gap-1.5">
              <span className="text-[10px] font-semibold text-[#94A3B8]">
                {lang === 'ar' ? 'يبدأ من' : 'From'}
              </span>
              <span className="text-lg font-extrabold brand-gradient-text tabular-nums">
                {mobilePrice}
              </span>
            </span>
          </div>
        )}

        <ul className="divide-y divide-[#6366F1]/12 rounded-xl border border-[#6366F1]/16 bg-[#0B1020]/35">
          {COMPARISON_ROWS.map((row) => {
            const val = row.evaluate(activeMobilePkg, safeMobileIdx, packages.length);
            return (
              <li key={row.id} className="flex items-center justify-between gap-3 px-3.5 py-3">
                <span className="text-xs font-medium leading-snug text-[#E2E8F0]">
                  {row.label[lang]}
                </span>
                <span className="shrink-0">
                  {typeof val === 'object' ? (
                    <span className="rounded-md border border-[#22D3EE]/30 bg-[#22D3EE]/10 px-2 py-0.5 text-[11px] font-bold text-[#22D3EE]">
                      {val[lang]}
                    </span>
                  ) : val ? (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-emerald-500/15 text-emerald-400">
                      <Check className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  ) : (
                    <span className="inline-flex h-6 w-6 items-center justify-center rounded-full bg-[#1B2547] text-[#64748B]">
                      <Minus className="h-3.5 w-3.5" aria-hidden="true" />
                    </span>
                  )}
                </span>
              </li>
            );
          })}
        </ul>

        <button
          type="button"
          onClick={() => onSelectPackage(activeMobilePkg)}
          className="inline-flex h-11 w-full items-center justify-center rounded-xl brand-gradient-bg px-5 text-sm font-bold text-[#F1F5F9] cursor-pointer"
        >
          {lang === 'ar'
            ? `اختر باقة ${activeMobilePkg.name.ar}`
            : `Choose ${activeMobilePkg.name.en}`}
        </button>
      </div>

      {/* Desktop View: Full Side-by-Side Comparison Matrix */}
      <div className="hidden overflow-x-auto md:block">
        <table className="w-full min-w-[600px] border-collapse text-start">
          <thead>
            <tr className="border-b border-[#6366F1]/18 bg-[#0B1020]/45">
              <th className="px-5 py-4 text-start text-xs font-semibold text-[#94A3B8] sm:px-6">
                {lang === 'ar' ? 'الميزة' : 'Feature'}
              </th>
              {packages.map((pkg) => {
                const orig = pkg.showPrice ? formatPackagePrice(pkg.price, lang) : '';
                const disc =
                  pkg.showPrice && pkg.discountEnabled
                    ? formatPackagePrice(pkg.discountPrice, lang)
                    : '';
                const activePrice = disc || orig;

                return (
                  <th
                    key={pkg.id}
                    className={`px-4 py-4 text-center align-top ${
                      pkg.recommended ? 'bg-[#6366F1]/10' : ''
                    }`}
                  >
                    <div className="flex flex-col items-center gap-1">
                      <span className="inline-flex items-center gap-1 text-sm font-bold text-[#F1F5F9]">
                        {pkg.recommended && (
                          <Sparkles className="h-3.5 w-3.5 text-[#22D3EE]" aria-hidden="true" />
                        )}
                        <span>{pkg.name[lang]}</span>
                      </span>
                      {activePrice && (
                        <span className="inline-flex items-baseline gap-1 text-xs font-semibold tabular-nums">
                          <span className="text-[10px] font-normal text-[#94A3B8]">
                            {lang === 'ar' ? 'يبدأ من' : 'From'}
                          </span>
                          <span className="brand-gradient-text">{activePrice}</span>
                        </span>
                      )}
                    </div>
                  </th>
                );
              })}
            </tr>
          </thead>
          <tbody>
            {COMPARISON_ROWS.map((row) => (
              <tr
                key={row.id}
                className="border-b border-[#6366F1]/10 transition-colors hover:bg-[#1B2547]/40"
              >
                <td className="px-5 py-3.5 text-xs font-medium text-[#E2E8F0] sm:px-6 sm:text-sm">
                  {row.label[lang]}
                </td>
                {packages.map((pkg, idx) => {
                  const val = row.evaluate(pkg, idx, packages.length);
                  return (
                    <td
                      key={`${row.id}-${pkg.id}`}
                      className={`px-4 py-3.5 text-center ${
                        pkg.recommended ? 'bg-[#6366F1]/6' : ''
                      }`}
                    >
                      {typeof val === 'object' ? (
                        <span className="text-xs font-semibold text-[#22D3EE]">
                          {val[lang]}
                        </span>
                      ) : val ? (
                        <Check
                          className="mx-auto h-4 w-4 text-emerald-400"
                          aria-label={lang === 'ar' ? 'متوفر' : 'Included'}
                        />
                      ) : (
                        <Minus
                          className="mx-auto h-4 w-4 text-[#64748B]/70"
                          aria-label={lang === 'ar' ? 'غير متوفر' : 'Not included'}
                        />
                      )}
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
          <tfoot>
            <tr>
              <td className="px-5 py-4 sm:px-6" />
              {packages.map((pkg) => (
                <td
                  key={`cta-${pkg.id}`}
                  className={`px-4 py-4 text-center ${pkg.recommended ? 'bg-[#6366F1]/10' : ''}`}
                >
                  <button
                    type="button"
                    onClick={() => onSelectPackage(pkg)}
                    className={`inline-flex h-9 items-center justify-center rounded-lg px-4 text-xs font-semibold transition-all whitespace-nowrap cursor-pointer ${
                      pkg.recommended
                        ? 'brand-gradient-bg text-[#F1F5F9] hover:opacity-92'
                        : 'border border-[#6366F1]/40 bg-[#1B2547] text-[#F1F5F9] hover:border-[#22D3EE] hover:text-[#22D3EE]'
                    }`}
                  >
                    {lang === 'ar' ? 'اختر الباقة' : 'Choose Plan'}
                  </button>
                </td>
              ))}
            </tr>
          </tfoot>
        </table>
      </div>
    </div>
  );
};
