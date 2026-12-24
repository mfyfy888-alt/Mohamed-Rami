import type {Language} from '../data/portfolioData';

export type BudgetTierKey =
  | 'under_4k'
  | '4k_8k'
  | '8k_15k'
  | 'over_15k'
  | 'custom'
  | 'open';

export type PaymentPlanKey = 'full' | 'deposit_50' | 'deposit_30' | 'monthly';

export const FIXED_SCOPE_THRESHOLD_EGP = 4000;
export const FIXED_SCOPE_ADDON_TAG = 'نطاق ثابت <4000ج';

export interface BudgetTierOption {
  key: BudgetTierKey;
  label: {ar: string; en: string};
  hint: {ar: string; en: string};
  defaultEstimate: {ar: string; en: string};
  samplePaymentAmount: string;
}

export const BUDGET_TIERS: BudgetTierOption[] = [
  {
    key: 'under_4k',
    label: {ar: 'أقل من 4,000 ج', en: 'Under 4,000 EGP'},
    hint: {ar: 'نطاق مخصص ثابت (MVP)', en: 'Fixed MVP Scope'},
    defaultEstimate: {
      ar: 'أقل من 4,000 ج (نطاق مخصص ثابت)',
      en: 'Under 4,000 EGP (Fixed Scope)',
    },
    samplePaymentAmount: '',
  },
  {
    key: '4k_8k',
    label: {ar: '4,000 – 8,000 ج', en: '4,000 – 8,000 EGP'},
    hint: {ar: 'موقع احترافي أو سيستم مبدئي', en: 'Website or starter system'},
    defaultEstimate: {ar: '4,000 - 8,000 ج', en: '4,000 - 8,000 EGP'},
    samplePaymentAmount: '6,000 ج.م',
  },
  {
    key: '8k_15k',
    label: {ar: '8,000 – 15,000 ج', en: '8,000 – 15,000 EGP'},
    hint: {ar: 'متجر أو سيستم إدارة متكامل', en: 'Store or full system'},
    defaultEstimate: {ar: '8,000 - 15,000 ج', en: '8,000 - 15,000 EGP'},
    samplePaymentAmount: '10,000 ج.م',
  },
  {
    key: 'over_15k',
    label: {ar: 'أكثر من 15,000 ج', en: 'Over 15,000 EGP'},
    hint: {ar: 'مشروع ضخم / ERP / متعدد الفروع', en: 'Large ERP / Multi-branch'},
    defaultEstimate: {ar: 'أكثر من 15,000 ج', en: 'Over 15,000 EGP'},
    samplePaymentAmount: '15,000 ج.م',
  },
  {
    key: 'custom',
    label: {ar: 'مبلغ محدد', en: 'Exact Amount'},
    hint: {ar: 'اكتب الرقم بنفسك', en: 'Enter your budget'},
    defaultEstimate: {ar: '', en: ''},
    samplePaymentAmount: '',
  },
  {
    key: 'open',
    label: {ar: 'ميزانية مرنة', en: 'Flexible Budget'},
    hint: {ar: 'نحدد السعر بعد النقاش', en: 'Decide after review'},
    defaultEstimate: {ar: 'ميزانية مرنة (حسب الاتفاق)', en: 'Flexible (TBD)'},
    samplePaymentAmount: '',
  },
];

export interface BudgetScopeSpec {
  key: Exclude<BudgetTierKey, 'custom'>;
  tone: 'amber' | 'cyan' | 'indigo' | 'emerald' | 'slate';
  badge: {ar: string; en: string};
  delivery: {ar: string; en: string};
  title: {ar: string; en: string};
  subtitle: {ar: string; en: string};
  includedTitle: {ar: string; en: string};
  included: {ar: string[]; en: string[]};
  excludedTitle: {ar: string; en: string};
  excluded: {ar: string[]; en: string[]};
  lockedFixedScope?: boolean;
  consentLabel?: {ar: string; en: string};
}

export const BUDGET_SCOPES: Record<Exclude<BudgetTierKey, 'custom'>, BudgetScopeSpec> = {
  under_4k: {
    key: 'under_4k',
    tone: 'amber',
    badge: {ar: 'نطاق ثابت', en: 'Fixed Scope'},
    delivery: {ar: '3 – 5 أيام عمل', en: '3–5 business days'},
    title: {
      ar: 'نطاق شغل مخصص وثابت لميزانية أقل من 4,000 ج',
      en: 'Fixed & Exact Scope for Budgets Under 4,000 EGP',
    },
    subtitle: {
      ar: 'عشان نضمنلك جودة عالية وسرعة تنفيذ على قد ميزانيتك، أي طلب أقل من 4,000 جنيه بيتنفّذ بنطاق محدد وثابت لا يزيد ولا يقل (نسخة أولية مركزة MVP قابلة للتطوير في مراحل لاحقة).',
      en: 'To guarantee strong quality within your budget, projects under 4,000 EGP follow a strictly fixed MVP scope (no more, no less) that can be expanded in future phases.',
    },
    includedTitle: {
      ar: 'المشمول بالظبط في هذا النطاق:',
      en: 'Exactly included in this scope:',
    },
    included: {
      ar: [
        'صفحة واحدة أو واجهة أساسية متجاوبة بالكامل (موبايل وكمبيوتر)',
        'قسم تعريفي رئيسي + عرض الخدمات أو المنتجات أو نموذج تواصل واحد',
        'زر واتساب مباشر + بيانات الاتصال والموقع الجغرافي',
        'استضافة سريعة مبدئية وتسليم خلال 3 إلى 5 أيام عمل',
      ],
      en: [
        'One responsive landing page / core interface (mobile & desktop)',
        'Hero intro + services/products showcase or one simple inquiry form',
        'Direct WhatsApp CTA + contact info & location details',
        'Fast starter hosting setup delivered in 3–5 business days',
      ],
    },
    excludedTitle: {
      ar: 'غير مشمول في شريحة أقل من 4,000 ج (يُضاف لاحقاً عند التوسع):',
      en: 'Not included under 4,000 EGP (available in later upgrades):',
    },
    excluded: {
      ar: [
        'لوحات تحكم متعددة الصلاحيات أو أنظمة إدارة كبيرة (عيادات / طلاب / مخازن)',
        'دفع إلكتروني متقدم، ربط APIs خارجية، أو تعدد لغات كامل',
        'تعديلات خارج النطاق المتفق عليه أو إضافة صفحات إضافية',
      ],
      en: [
        'Multi-role admin dashboards or large management systems (clinics/schools/ERP)',
        'Advanced online gateways, external API integrations, or full multi-language',
        'Extra pages or revisions outside the agreed fixed scope',
      ],
    },
    lockedFixedScope: true,
    consentLabel: {
      ar: 'أوافق أن المشروع سيكون ضمن هذا النطاق المخصص الثابت (لا يزيد ولا يقل)، مع إمكانية التطوير وإضافة المميزات في مراحل لاحقة.',
      en: 'I agree this project follows the exact fixed MVP scope above, with optional upgrades available later.',
    },
  },
  '4k_8k': {
    key: '4k_8k',
    tone: 'cyan',
    badge: {ar: 'الأكثر طلباً', en: 'Most Popular'},
    delivery: {ar: '7 – 12 يوم عمل', en: '7–12 business days'},
    title: {
      ar: 'المشمول في ميزانية 4,000 – 8,000 ج',
      en: 'What 4,000 – 8,000 EGP Includes',
    },
    subtitle: {
      ar: 'مناسبة لموقع احترافي كامل لشركتك، منيو مطعم متكامل بالطلبات، أو نسخة أولية (MVP) لسيستم إدارة بسيط بقاعدة بيانات ولوحة تحكم.',
      en: 'Ideal for a full business website, restaurant digital menu with ordering, or a starter MVP management system with dashboard.',
    },
    includedTitle: {
      ar: 'المشمول في هذه الميزانية:',
      en: 'Included in this budget:',
    },
    included: {
      ar: [
        'موقع متعدد الأقسام/الصفحات (حتى 5 صفحات) متجاوب بالكامل أو منيو رقمي بالسلة',
        'تصميم احترافي مخصص لعلامتك التجارية + تهيئة أساسية لمحركات البحث (SEO)',
        'لوحة تحكم مبسطة لإدارة المحتوى أو الأصناف والأسعار والطلبات فورياً',
        'ربط نماذج التواصل والطلبات بواتساب + قاعدة بيانات آمنة',
        'جولتان تعديلات + دعم فني مجاني لمدة 14 يوم بعد التسليم',
      ],
      en: [
        'Multi-section/page website (up to 5 pages) or full digital menu with cart',
        'Custom branded UI design + foundational SEO setup',
        'Simple admin dashboard to update content, items, prices & orders live',
        'WhatsApp order/lead routing + secure cloud database',
        '2 revision rounds + 14 days of free post-launch support',
      ],
    },
    excludedTitle: {
      ar: 'يُضاف بتكلفة منفصلة (أو ضمن الشريحة الأعلى):',
      en: 'Available as add-ons (or in higher tiers):',
    },
    excluded: {
      ar: [
        'أنظمة إدارة كبيرة متعددة الفروع أو متعددة الصلاحيات (موظفين/محاسبة/HR)',
        'بوابات دفع بنكية متقدمة أو ربط شركات شحن/APIs خارجية مدفوعة',
        'رسوم الدومين الخاص والاستضافة المدفوعة (لو مطلوبة)',
      ],
      en: [
        'Large multi-branch systems or complex multi-role staff/HR permissions',
        'Paid bank payment gateways or external shipping/third-party APIs',
        'Custom domain name or paid hosting renewals (if needed)',
      ],
    },
  },
  '8k_15k': {
    key: '8k_15k',
    tone: 'indigo',
    badge: {ar: 'أنظمة ومتاجر', en: 'Systems & Stores'},
    delivery: {ar: '14 – 25 يوم عمل', en: '14–25 business days'},
    title: {
      ar: 'المشمول في ميزانية 8,000 – 15,000 ج',
      en: 'What 8,000 – 15,000 EGP Includes',
    },
    subtitle: {
      ar: 'مناسبة لمتجر إلكتروني متكامل أو سيستم إدارة فعلي (عيادة دكتور، طلاب وسنتر، مطعم وPOS، أو مخازن ومبيعات) مع لوحة تحكم شاملة وتقارير.',
      en: 'Built for full e-commerce stores or working management systems (clinic, students/school, restaurant POS, inventory & sales) with reports.',
    },
    includedTitle: {
      ar: 'المشمول في هذه الميزانية:',
      en: 'Included in this budget:',
    },
    included: {
      ar: [
        'سيستم إدارة متكامل أو متجر إلكتروني كامل بقاعدة بيانات حية وسريعة',
        'لوحة تحكم احترافية + صلاحيات أساسية (مدير / موظفين / دعم) حسب حاجتك',
        'دعم ثنائي اللغة (عربي / إنجليزي) عند الحاجة + إشعارات أو ربط واتساب للطلبات',
        'تقارير وإحصائيات واضحة + بحث وفلترة متقدمة وطباعة فواتير/سجلات',
        'تسجيل دخول آمن (Google Auth) + تدريب سريع على الاستخدام ودعم فني شهر كامل',
      ],
      en: [
        'Full management system or e-commerce store with real-time cloud database',
        'Complete admin dashboard + role-based access (manager / staff / support)',
        'Bilingual support (AR/EN) if needed + WhatsApp/order notifications',
        'Live analytics, search/filtering, and printable invoices or records',
        'Secure Google sign-in + quick onboarding & 1 full month of support',
      ],
    },
    excludedTitle: {
      ar: 'يُضاف بتكلفة منفصلة (أو في شريحة 15,000+):',
      en: 'Available in higher tiers or as add-ons:',
    },
    excluded: {
      ar: [
        'إدارة عدة فروع منفصلة بربط محاسبي/مخزني معقد أو ERP مؤسسي كامل',
        'تطبيقات موبايل Native منفصلة على App Store / Google Play',
        'رسوم الاشتراكات الخارجية المدفوعة (دومين، استضافة مخصصة، بوابات دفع)',
      ],
      en: [
        'Complex multi-branch accounting ERP or enterprise integrations',
        'Native iOS/Android store apps built separately',
        'External paid subscriptions (domain, dedicated servers, payment fees)',
      ],
    },
  },
  over_15k: {
    key: 'over_15k',
    tone: 'emerald',
    badge: {ar: 'حلول متكاملة', en: 'Full Enterprise'},
    delivery: {ar: '3 – 6 أسابيع (مراحل)', en: '3–6 weeks (phased)'},
    title: {
      ar: 'المشمول في ميزانية أكثر من 15,000 ج',
      en: 'What Over 15,000 EGP Includes',
    },
    subtitle: {
      ar: 'للأنظمة الكبيرة والمتخصصة للشركات والعيادات المتعددة والمؤسسات: تصميم معماري مخصص بالكامل، أمان متقدم، وتنفيذ منظم على مراحل.',
      en: 'For large custom platforms, multi-branch clinics, schools, and companies: full custom architecture, hardened security, and phased rollout.',
    },
    includedTitle: {
      ar: 'المشمول في هذه الميزانية:',
      en: 'Included in this budget:',
    },
    included: {
      ar: [
        'نظام مخصص بالكامل متعدد الأقسام والفروع مع صلاحيات دقيقة وسجل نشاط كامل (Audit Log)',
        'ربط متقدم مع وسائل الدفع، إشعارات واتساب، تقارير مالية وتصدير Excel/PDF',
        'بوابة عملاء أو طلاب أو مرضى منفصلة + لوحة إدارة ومراقبة فورية بدون ريفرش',
        'اختبارات أمان وأداء شاملة + إمكانية الدفع على مراحل أو باشتراك شهري للصيانة',
        'تدريب كامل للفريق + دعم فني ومتابعة أولوية لمدة 3 أشهر بعد التسليم',
      ],
      en: [
        'Fully custom multi-branch platform with granular RBAC & full audit logs',
        'Advanced integrations: payments, WhatsApp alerts, financial reports & Excel/PDF export',
        'Dedicated client/student/patient portal + real-time admin control panel',
        'Security hardening & performance tuning + milestone or monthly retainer options',
        'Full team onboarding + 3 months of priority support & monitoring',
      ],
    },
    excludedTitle: {
      ar: 'تفاصيل تُحدد مع العقد النهائي:',
      en: 'Finalized in the project agreement:',
    },
    excluded: {
      ar: [
        'رسوم السيرفرات السحابية أو الدومين أو مزودي الرسائل/الذكاء الاصطناعي الخارجيين',
        'أي توسعات مستقبلية جديدة خارج المراحل المتفق عليها في العقد',
      ],
      en: [
        'Third-party cloud hosting, domains, SMS/AI provider billing',
        'New future feature requests beyond the signed milestone scope',
      ],
    },
  },
  open: {
    key: 'open',
    tone: 'slate',
    badge: {ar: 'حسب الاتفاق', en: 'Custom Quote'},
    delivery: {ar: 'يُحدد بعد المراجعة', en: 'Confirmed after review'},
    title: {
      ar: 'ميزانية مرنة — نفصّل العرض على مقاس مشروعك بالظبط',
      en: 'Flexible Budget — Tailored Quote to Fit Your Goals',
    },
    subtitle: {
      ar: 'لو لسه مش محدد ميزانية معيّنة، ابعتلنا تفاصيل فكرتك وهنرجعلك باقتراحين أو تلاتة (نسخة أساسية اقتصادية، ونسخة متكاملة) وتختار الأنسب لك.',
      en: 'Not sure yet? Share your goals and we will reply with 2–3 tailored options (starter MVP vs. full build) so you pick what fits best.',
    },
    includedTitle: {
      ar: 'الخطوات بعد إرسال الطلب:',
      en: 'What happens after submitting:',
    },
    included: {
      ar: [
        'مراجعة فكرتك مجاناً وتحديد أنسب هيكل تقني (موقع أو سيستم)',
        'عرض سعر واضح ومفصّل بالمدة والمراحل والمميزات المشمولة',
        'إمكانية البدء بمقدم 50% أو 30% أو خطة تطوير على مراحل',
      ],
      en: [
        'Free review of your idea and recommended website/system structure',
        'Clear itemized proposal with timeline, milestones, and deliverables',
        'Flexible start with 50% / 30% deposit or phased roadmap',
      ],
    },
    excludedTitle: {
      ar: 'ملاحظة مهمة:',
      en: 'Helpful note:',
    },
    excluded: {
      ar: [
        'لا يوجد أي التزام بالدفع قبل الاتفاق النهائي على كل التفاصيل والسعر',
      ],
      en: [
        'No payment obligation until you approve the final scope and quote',
      ],
    },
  },
};

export const UNDER_4K_FIXED_SCOPE = BUDGET_SCOPES.under_4k;

export function resolveBudgetScopeKey(
  tier: BudgetTierKey,
  parsedExactAmount: number | null,
): Exclude<BudgetTierKey, 'custom'> {
  if (tier !== 'custom') return tier;
  if (parsedExactAmount === null) return 'open';
  if (parsedExactAmount < FIXED_SCOPE_THRESHOLD_EGP) return 'under_4k';
  if (parsedExactAmount <= 8000) return '4k_8k';
  if (parsedExactAmount <= 15000) return '8k_15k';
  return 'over_15k';
}

export interface PaymentPlanOption {
  key: PaymentPlanKey;
  label: {ar: string; en: string};
  shortLabel: {ar: string; en: string};
  desc: {ar: string; en: string};
  ratio: number | null;
}

export const PAYMENT_PLANS: PaymentPlanOption[] = [
  {
    key: 'full',
    label: {ar: 'دفع كامل (100%)', en: 'Full Payment (100%)'},
    shortLabel: {ar: 'دفع كامل 100%', en: 'Full 100%'},
    desc: {
      ar: 'تحويل المبلغ بالكامل وبدء التنفيذ بأولوية فورية.',
      en: 'Pay the full amount now for immediate priority start.',
    },
    ratio: 1,
  },
  {
    key: 'deposit_50',
    label: {ar: 'مقدم 50% لبدء الشغل', en: '50% Deposit to Start'},
    shortLabel: {ar: 'مقدم 50%', en: '50% Deposit'},
    desc: {
      ar: 'ادفع النصف الآن للبدء والنصف الآخر عند التسليم النهائي.',
      en: 'Pay half now to start and the remaining 50% on delivery.',
    },
    ratio: 0.5,
  },
  {
    key: 'deposit_30',
    label: {ar: 'مقدم 30% + دفعات على مراحل', en: '30% Deposit + Milestones'},
    shortLabel: {ar: 'مقدم 30%', en: '30% Deposit'},
    desc: {
      ar: 'حجز الدور بمقدم 30% والباقي يُقسم على مراحل التسليم.',
      en: 'Reserve your slot with 30% and pay the rest per milestone.',
    },
    ratio: 0.3,
  },
  {
    key: 'monthly',
    label: {ar: 'اشتراك شهري / تقسيط', en: 'Monthly Plan / Installments'},
    shortLabel: {ar: 'اشتراك شهري', en: 'Monthly Plan'},
    desc: {
      ar: 'مناسب للأنظمة الكبيرة — دفعة شهرية ثابتة بدل المبلغ الكامل.',
      en: 'Ideal for larger systems — fixed monthly installments.',
    },
    ratio: null,
  },
];

const ARABIC_DIGITS = '٠١٢٣٤٥٦٧٨٩';

export function normalizeNumericInput(input: string): string {
  return input
    .replace(/[٠-٩]/g, (d) => String(ARABIC_DIGITS.indexOf(d)))
    .replace(/٫/g, '.')
    .replace(/٬/g, ',');
}

/**
 * Extracts a positive numeric amount from free-form text (e.g. "3,500 ج" -> 3500).
 * Returns null for range strings like "4,000 - 8,000" when exactOnly is true.
 */
export function parseSingleBudgetNumber(raw: string, exactOnly = false): number | null {
  const norm = normalizeNumericInput(raw || '').trim();
  if (!norm) return null;
  if (exactOnly && /\d\s*[-–—]\s*\d/.test(norm)) return null;
  const match = norm.match(/\d+(?:,\d{3})*(?:\.\d+)?/);
  if (!match) return null;
  const value = parseFloat(match[0].replace(/,/g, ''));
  return Number.isFinite(value) && value > 0 ? value : null;
}

/**
 * Detects whether a budget estimate string or addons array represents
 * the strict fixed-scope tier (< 4,000 EGP).
 */
export function isUnder4kBudget(
  budgetText: string,
  addons?: string[],
): boolean {
  if (addons?.some((a) => a.includes('4000') || a.includes('4,000'))) {
    return true;
  }
  const text = normalizeNumericInput(budgetText || '').toLowerCase();
  if (!text) return false;
  if (
    text.includes('أقل من 4') ||
    text.includes('اقل من 4') ||
    text.includes('under 4') ||
    text.includes('<4000') ||
    text.includes('< 4000') ||
    text.includes('نطاق مخصص ثابت') ||
    text.includes('نطاق ثابت')
  ) {
    return true;
  }
  const isUsd = /\$|usd|دولار/i.test(text);
  if (isUsd) return false;
  const exact = parseSingleBudgetNumber(text, true);
  if (exact !== null && exact < FIXED_SCOPE_THRESHOLD_EGP) {
    return true;
  }
  return false;
}

export function formatEgp(amount: number, lang: Language): string {
  const formatted = Math.round(amount).toLocaleString('en-US');
  return lang === 'ar' ? `${formatted} ج.م` : `${formatted} EGP`;
}

export function computePaymentPlanSummary(
  baseFormattedAmount: string,
  planKey: PaymentPlanKey,
  lang: Language,
): {dueNow: string; remaining: string; note: string} {
  const plan = PAYMENT_PLANS.find((p) => p.key === planKey) || PAYMENT_PLANS[0];
  if (!baseFormattedAmount) {
    return {
      dueNow: '',
      remaining: '',
      note: plan.shortLabel[lang],
    };
  }

  // Handle pure ranges like "4,000 - 8,000 ج.م" without forcing wrong math
  const norm = normalizeNumericInput(baseFormattedAmount);
  const isRange = /\d\s*[-–—]\s*\d/.test(norm);
  const isUsd = /\$|usd|دولار/i.test(norm);
  const num = !isRange ? parseSingleBudgetNumber(norm, true) : null;

  if (!num || plan.ratio === null) {
    if (plan.key === 'monthly') {
      return {
        dueNow: lang === 'ar' ? 'الدفعة الشهرية (حسب الاتفاق)' : 'Monthly installment (TBD)',
        remaining: '',
        note: plan.shortLabel[lang],
      };
    }
    return {
      dueNow: `${baseFormattedAmount} (${plan.shortLabel[lang]})`,
      remaining: '',
      note: plan.shortLabel[lang],
    };
  }

  const fmt = (val: number) =>
    isUsd
      ? `$${Math.round(val).toLocaleString('en-US')}`
      : formatEgp(val, lang);

  if (plan.ratio === 1) {
    return {
      dueNow: fmt(num),
      remaining: '',
      note: plan.shortLabel[lang],
    };
  }

  const due = Math.round(num * plan.ratio);
  const rem = Math.max(0, Math.round(num - due));
  return {
    dueNow: fmt(due),
    remaining: rem > 0 ? fmt(rem) : '',
    note: `${plan.shortLabel[lang]} (${fmt(due)})`,
  };
}
