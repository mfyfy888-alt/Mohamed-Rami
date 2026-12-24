import React, {useState} from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Building2,
  CheckCircle2,
  Clock,
  Globe,
  GraduationCap,
  Layers,
  Lock,
  ShoppingCart,
  Sparkles,
  Stethoscope,
  UtensilsCrossed,
  Wallet,
} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {BUDGET_SCOPES, type BudgetTierKey} from '../../lib/budgetConfig';
import {Reveal} from '../Reveal';
import {CustomProjectModal, type CustomProjectPrefill} from '../CustomProjectModal';

interface SystemShowcaseItem {
  id: string;
  icon: React.FC<{className?: string}>;
  title: {ar: string; en: string};
  desc: {ar: string; en: string};
  projectType: {ar: string; en: string};
}

const SYSTEM_TYPES: SystemShowcaseItem[] = [
  {
    id: 'clinics',
    icon: Stethoscope,
    title: {ar: 'أنظمة العيادات والأطباء', en: 'Clinic & Doctor Systems'},
    desc: {
      ar: 'حجز مواعيد، ملفات المرضى، الروشتات، المتابعات، وتقارير الإيرادات اليومية.',
      en: 'Appointments, patient records, prescriptions, follow-ups, and revenue tracking.',
    },
    projectType: {ar: 'سيستم إدارة عيادة / دكتور', en: 'Clinic / Doctor Management System'},
  },
  {
    id: 'students',
    icon: GraduationCap,
    title: {ar: 'أنظمة إدارة الطلاب والمدارس', en: 'Student & School Systems'},
    desc: {
      ar: 'سجلات الطلاب، الحضور والغياب، المصروفات، الدرجات، وتواصل أولياء الأمور.',
      en: 'Student records, attendance, tuition fees, grades, and parent notifications.',
    },
    projectType: {ar: 'سيستم إدارة طلاب / سنتر / مدرسة', en: 'Student / School Management System'},
  },
  {
    id: 'restaurants',
    icon: UtensilsCrossed,
    title: {ar: 'مطاعم، كافيهات، ومنيو رقمي', en: 'Restaurants & POS Menus'},
    desc: {
      ar: 'منيو إلكتروني سريع، سلة طلبات، إرسال عبر واتساب، ولوحة تحكم بالأسعار والأصناف.',
      en: 'Fast digital menus, ordering cart, WhatsApp checkout, and live menu dashboard.',
    },
    projectType: {ar: 'منيو إلكتروني / سيستم مطعم', en: 'Digital Restaurant Menu / POS'},
  },
  {
    id: 'company-erp',
    icon: Building2,
    title: {ar: 'أنظمة الشركات، المخازن، وHR', en: 'Inventory, HR & Company Systems'},
    desc: {
      ar: 'إدارة المبيعات والمخزون، شؤون الموظفين، الفواتير، والصلاحيات لكل موظف.',
      en: 'Sales, inventory, staff management, invoicing, and multi-role permissions.',
    },
    projectType: {ar: 'سيستم مخازن / مبيعات / شركة', en: 'Inventory / Sales / Company System'},
  },
  {
    id: 'websites',
    icon: Globe,
    title: {ar: 'مواقع تعريفية للشركات', en: 'Business Websites'},
    desc: {
      ar: 'تصميم عصري ثنائي اللغة (عربي / إنجليزي) سريع التصفح ومهيّأ لمحركات البحث.',
      en: 'Modern bilingual websites built for speed, trust, and search visibility.',
    },
    projectType: {ar: 'موقع تعريفي لشركة', en: 'Business Website'},
  },
  {
    id: 'ecommerce',
    icon: ShoppingCart,
    title: {ar: 'متاجر إلكترونية متكاملة', en: 'E-Commerce Stores'},
    desc: {
      ar: 'عرض منتجات، خصومات، سلة مشتريات، متابعة طلبات، ودفع إلكتروني مرن.',
      en: 'Product catalogs, discounts, cart flow, order tracking, and flexible checkout.',
    },
    projectType: {ar: 'متجر إلكتروني', en: 'E-commerce Store'},
  },
];

export const CustomProjectSection: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const [modalOpen, setModalOpen] = useState(false);
  const [prefill, setPrefill] = useState<CustomProjectPrefill | undefined>(undefined);
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  const openModalWith = (nextPrefill?: CustomProjectPrefill) => {
    setPrefill(nextPrefill);
    setModalOpen(true);
  };

  return (
    <section
      id="custom-project"
      className="scroll-mt-20 border-t border-[#6366F1]/14 bg-[#0B1020] py-14 sm:py-16 lg:py-20"
    >
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between">
            <div className="max-w-2xl">
              <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#22D3EE]">
                <Layers className="h-4 w-4 shrink-0" aria-hidden="true" />
                <span>
                  {lang === 'ar'
                    ? 'مواقع إلكترونية + أنظمة إدارة مخصصة'
                    : 'Websites + Custom Management Systems'}
                </span>
              </div>
              <h2 className="font-display mt-2.5 text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {lang === 'ar'
                  ? 'ننفّذ لك موقعك أو السيستم الخاص بمشروعك'
                  : 'Custom Websites & Systems Built for Your Business'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                {lang === 'ar'
                  ? 'مش بس مواقع ويب — بنبني أي سيستم إدارة متكامل يناسب شغلك بالظبط: عيادة دكتور، إدارة طلاب أو سنتر تعليمي، مطعم وكافيه، مخازن ومبيعات، أو أي فكرة خاصة تحتاج لوحة تحكم وصلاحيات.'
                  : 'Beyond websites, I build custom management systems tailored to your workflow: clinic & doctor systems, student & school platforms, restaurant POS menus, inventory & sales dashboards, and any custom idea.'}
              </p>
            </div>

            <button
              type="button"
              onClick={() => openModalWith(undefined)}
              className="inline-flex h-12 shrink-0 items-center justify-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-bold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/30 transition-opacity hover:opacity-92 cursor-pointer"
            >
              <Sparkles className="h-4 w-4 shrink-0" aria-hidden="true" />
              <span>
                {lang === 'ar' ? 'اطلب مشروعك المخصص الآن' : 'Request Custom Project'}
              </span>
              <ArrowIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </Reveal>

        <div className="mt-10 grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
          {SYSTEM_TYPES.map((item) => {
            const Icon = item.icon;
            return (
              <Reveal key={item.id} delay={0.03}>
                <button
                  type="button"
                  onClick={() =>
                    openModalWith({
                      projectType: item.projectType[lang],
                    })
                  }
                  className="theme-card group flex h-full w-full flex-col justify-between rounded-2xl p-5 text-start transition-all duration-200 hover:-translate-y-0.5 hover:border-[#22D3EE]/55 cursor-pointer"
                >
                  <div>
                    <div className="flex h-11 w-11 items-center justify-center rounded-xl border border-[#6366F1]/35 bg-[#1B2547] text-[#22D3EE] transition-colors group-hover:border-[#22D3EE] group-hover:bg-[#22D3EE]/12">
                      <Icon className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <h3 className="mt-4 text-base font-bold text-[#F1F5F9] group-hover:text-[#22D3EE] transition-colors">
                      {item.title[lang]}
                    </h3>
                    <p className="mt-2 text-xs leading-relaxed text-[#94A3B8] sm:text-sm">
                      {item.desc[lang]}
                    </p>
                  </div>

                  <span className="mt-5 inline-flex items-center gap-1.5 text-xs font-semibold text-[#818CF8] group-hover:text-[#22D3EE]">
                    <span>
                      {lang === 'ar' ? 'اطلب هذا النوع الآن' : 'Request this build'}
                    </span>
                    <ArrowIcon className="h-3.5 w-3.5 transition-transform group-hover:translate-x-0.5 rtl:group-hover:-translate-x-0.5" aria-hidden="true" />
                  </span>
                </button>
              </Reveal>
            );
          })}
        </div>

        {/* Clear Budget Scopes Grid (Every Tier Explained) */}
        <Reveal delay={0.04}>
          <div className="mt-12 space-y-5">
            <div className="flex flex-col gap-2 sm:flex-row sm:items-end sm:justify-between">
              <div>
                <div className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#22D3EE]">
                  <Wallet className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span>
                    {lang === 'ar' ? 'نطاق الشغل حسب ميزانيتك' : 'Scope Breakdown by Budget'}
                  </span>
                </div>
                <h3 className="font-display mt-1.5 text-xl font-bold text-[#F1F5F9] sm:text-2xl">
                  {lang === 'ar'
                    ? 'شوف ميزانيتك بتشمل إيه بالظبط قبل ما تطلب'
                    : 'See Exactly What Each Budget Includes'}
                </h3>
              </div>
              <p className="text-xs text-[#94A3B8]">
                {lang === 'ar'
                  ? 'دفع مرن: كامل 100% أو مقدم 50% / 30% أو خطة شهرية للأنظمة الكبيرة'
                  : 'Flexible plans: Full 100%, 50% / 30% deposit, or monthly for big systems'}
              </p>
            </div>

            <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
              {(
                [
                  {key: 'under_4k' as const, label: {ar: 'أقل من 4,000 ج', en: 'Under 4,000 EGP'}},
                  {key: '4k_8k' as const, label: {ar: '4,000 – 8,000 ج', en: '4,000 – 8,000 EGP'}},
                  {key: '8k_15k' as const, label: {ar: '8,000 – 15,000 ج', en: '8,000 – 15,000 EGP'}},
                  {key: 'over_15k' as const, label: {ar: 'أكثر من 15,000 ج', en: 'Over 15,000 EGP'}},
                ] as Array<{key: Exclude<BudgetTierKey, 'custom' | 'open'>; label: {ar: string; en: string}}>
              ).map(({key, label}) => {
                const scope = BUDGET_SCOPES[key];
                const cardClass =
                  scope.tone === 'amber'
                    ? 'border-amber-500/40 bg-amber-950/15 hover:border-amber-400/70'
                    : scope.tone === 'cyan'
                      ? 'border-[#22D3EE]/40 bg-[#0D1A32] hover:border-[#22D3EE]/80'
                      : scope.tone === 'indigo'
                        ? 'border-[#6366F1]/40 bg-[#12183A] hover:border-[#818CF8]'
                        : 'border-emerald-500/35 bg-emerald-950/15 hover:border-emerald-400/70';
                const badgeClass =
                  scope.tone === 'amber'
                    ? 'border-amber-500/40 bg-amber-500/15 text-amber-200'
                    : scope.tone === 'cyan'
                      ? 'border-[#22D3EE]/40 bg-[#22D3EE]/12 text-[#22D3EE]'
                      : scope.tone === 'indigo'
                        ? 'border-[#6366F1]/40 bg-[#6366F1]/15 text-[#C7D2FE]'
                        : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200';
                const btnClass =
                  scope.tone === 'amber'
                    ? 'border-amber-400/50 bg-amber-500/15 text-amber-200 hover:bg-amber-500/25'
                    : scope.tone === 'cyan'
                      ? 'border-[#22D3EE]/50 bg-[#22D3EE]/12 text-[#22D3EE] hover:bg-[#22D3EE]/22'
                      : scope.tone === 'indigo'
                        ? 'border-[#6366F1]/50 bg-[#6366F1]/15 text-[#C7D2FE] hover:bg-[#6366F1]/25'
                        : 'border-emerald-400/45 bg-emerald-500/15 text-emerald-200 hover:bg-emerald-500/25';

                return (
                  <div
                    key={key}
                    className={`flex flex-col justify-between gap-4 rounded-2xl border p-5 transition-colors ${cardClass}`}
                  >
                    <div className="space-y-3">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span
                          className={`inline-flex items-center gap-1 rounded-md border px-2 py-0.5 text-[10px] font-bold ${badgeClass}`}
                        >
                          {scope.lockedFixedScope && <Lock className="h-2.5 w-2.5 shrink-0" />}
                          <span>{scope.badge[lang]}</span>
                        </span>
                        <span className="inline-flex items-center gap-1 text-[10px] text-[#94A3B8]">
                          <Clock className="h-3 w-3 shrink-0" />
                          <span>{scope.delivery[lang]}</span>
                        </span>
                      </div>

                      <h4 className="font-display text-lg font-bold text-[#F1F5F9] tabular-nums">
                        {label[lang]}
                      </h4>

                      <ul className="space-y-1.5 text-xs leading-relaxed text-[#CBD5E1]">
                        {scope.included[lang].slice(0, 4).map((item, idx) => (
                          <li key={idx} className="flex items-start gap-1.5">
                            <CheckCircle2 className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400" />
                            <span>{item}</span>
                          </li>
                        ))}
                      </ul>
                    </div>

                    <button
                      type="button"
                      onClick={() => openModalWith({budgetTier: key})}
                      className={`inline-flex h-9 w-full items-center justify-center gap-1.5 rounded-lg border px-3 text-xs font-bold transition-colors cursor-pointer ${btnClass}`}
                    >
                      <span>
                        {lang === 'ar' ? 'اطلب بهذه الميزانية' : 'Order with this budget'}
                      </span>
                      <ArrowIcon className="h-3.5 w-3.5" aria-hidden="true" />
                    </button>
                  </div>
                );
              })}
            </div>
          </div>
        </Reveal>

        {/* Highlighted custom idea CTA strip */}
        <Reveal delay={0.05}>
          <div className="mt-6 flex flex-col items-start justify-between gap-4 rounded-2xl border border-[#22D3EE]/30 bg-gradient-to-r from-[#121A33] via-[#162145] to-[#10253D] p-6 sm:flex-row sm:items-center">
            <div className="max-w-xl">
              <h3 className="font-display text-lg font-bold text-[#F1F5F9] sm:text-xl">
                {lang === 'ar'
                  ? 'عندك فكرة سيستم أو موقع تاني مختلف؟'
                  : 'Have another custom system or website idea?'}
              </h3>
              <p className="mt-1.5 text-xs leading-relaxed text-[#CBD5E1] sm:text-sm">
                {lang === 'ar'
                  ? 'سجّل بياناتك وتفاصيل فكرتك، وبعد الإرسال تقدر تتوجه مباشرة للدفع بنفس وسائل الدفع المعتمدة (فودافون كاش · اتصالات كاش · إنستاباي) أو تكمل معنا على واتساب.'
                  : 'Share your project details and after submitting you can proceed directly to payment (Vodafone Cash · Etisalat Cash · InstaPay) or follow up on WhatsApp.'}
              </p>
            </div>
            <button
              type="button"
              onClick={() =>
                openModalWith({
                  projectType:
                    lang === 'ar' ? 'سيستم / فكرة مخصصة أخرى' : 'Other Custom System / Idea',
                })
              }
              className="inline-flex h-11 shrink-0 items-center justify-center gap-2 rounded-xl border border-[#22D3EE]/60 bg-[#22D3EE]/12 px-5 text-xs font-bold text-[#22D3EE] transition-colors hover:bg-[#22D3EE] hover:text-[#0B1020] cursor-pointer sm:text-sm"
            >
              <span>
                {lang === 'ar' ? 'ابدأ طلبك المخصص' : 'Start Custom Request'}
              </span>
              <ArrowIcon className="h-4 w-4 shrink-0" aria-hidden="true" />
            </button>
          </div>
        </Reveal>
      </div>

      {modalOpen && (
        <CustomProjectModal
          prefill={prefill}
          onClose={() => setModalOpen(false)}
        />
      )}
    </section>
  );
};
