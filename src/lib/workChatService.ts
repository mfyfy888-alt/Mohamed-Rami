import type {PackageItem, ServiceItem} from '../data/portfolioData';
import type {SiteSettingsDoc} from './portfolioService';
import type {PaymentSettingsDoc} from './paymentService';
import {computeDiscountPercent, formatPackagePrice} from './priceFormatter';

export interface WorkChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
}

export interface ChatSiteContext {
  settings: SiteSettingsDoc;
  paymentSettings: PaymentSettingsDoc;
  lang: 'ar' | 'en';
}

export interface QuickPromptItem {
  id: string;
  label: {ar: string; en: string};
  question: {ar: string; en: string};
}

export const WORK_QUICK_PROMPTS: QuickPromptItem[] = [
  {
    id: 'packages',
    label: {ar: 'الباقات والأسعار', en: 'Packages & Pricing'},
    question: {
      ar: 'ما هي الباقات المتاحة وأسعارها؟',
      en: 'What packages and pricing do you offer?',
    },
  },
  {
    id: 'payments',
    label: {ar: 'طرق الدفع', en: 'Payment Methods'},
    question: {
      ar: 'ما هي طرق الدفع المتاحة لحجز باقة؟',
      en: 'Which payment methods are accepted?',
    },
  },
  {
    id: 'services',
    label: {ar: 'الخدمات التي تقدمونها', en: 'Services Offered'},
    question: {
      ar: 'ما الخدمات التي يقدمها محمد رامي؟',
      en: 'What services does Mohamed Rami provide?',
    },
  },
  {
    id: 'timeline',
    label: {ar: 'مدة التنفيذ', en: 'Delivery Timeline'},
    question: {
      ar: 'كم تستغرق مدة تنفيذ الموقع؟',
      en: 'How long does it take to build a website?',
    },
  },
  {
    id: 'support',
    label: {ar: 'الدعم والتواصل', en: 'Contact & Support'},
    question: {
      ar: 'كيف أتواصل مع الدعم الفني أو أبدأ مشروعي؟',
      en: 'How do I contact support or start a project?',
    },
  },
];

function summarizePackages(packages: PackageItem[], lang: 'ar' | 'en'): string {
  if (!packages.length) {
    return lang === 'ar'
      ? 'الأسعار تتحدد حسب حجم المشروع والمزايا المطلوبة. تواصل معنا عبر واتساب لعرض سعر مخصص.'
      : 'Pricing depends on scope and features. Reach out on WhatsApp for a tailored quote.';
  }
  return packages
    .map((pkg) => {
      const name = pkg.name[lang];
      const original = pkg.showPrice ? formatPackagePrice(pkg.price, lang) : '';
      const discounted =
        pkg.showPrice && pkg.discountEnabled ? formatPackagePrice(pkg.discountPrice, lang) : '';
      const pct = original && discounted ? computeDiscountPercent(original, discounted) : null;
      if (discounted && original) {
        return lang === 'ar'
          ? `• ${name}: ${discounted} (بدلاً من ${original}${pct ? ` — خصم ${pct}%` : ''})`
          : `• ${name}: ${discounted} (was ${original}${pct ? ` — ${pct}% OFF` : ''})`;
      }
      if (original) {
        return `• ${name}: ${original}`;
      }
      return lang === 'ar' ? `• ${name}: حسب الاتفاق` : `• ${name}: Custom quote`;
    })
    .join('\n');
}

function summarizeServices(services: ServiceItem[], lang: 'ar' | 'en'): string {
  return services.map((s) => `• ${s.title[lang]}: ${s.description[lang]}`).join('\n');
}

export function buildContextString({settings, paymentSettings, lang}: ChatSiteContext): string {
  const payMethods: string[] = [];
  if (paymentSettings.vodafoneEnabled) {
    payMethods.push(
      lang === 'ar'
        ? `فودافون كاش (${paymentSettings.vodafoneNumber || settings.contact.phoneDisplay})`
        : `Vodafone Cash (${paymentSettings.vodafoneNumber || settings.contact.phoneDisplay})`,
    );
  }
  if (paymentSettings.etisalatEnabled) {
    payMethods.push(
      lang === 'ar'
        ? `اتصالات كاش (${paymentSettings.etisalatNumber || 'متاح عند الطلب'})`
        : `Etisalat Cash (${paymentSettings.etisalatNumber || 'available on request'})`,
    );
  }
  if (paymentSettings.instapayEnabled) {
    payMethods.push(
      lang === 'ar'
        ? `إنستاباي InstaPay (${paymentSettings.instapayHandle || 'متاح عند الطلب'})`
        : `InstaPay (${paymentSettings.instapayHandle || 'available on request'})`,
    );
  }

  return [
    `Developer: Mohamed Rami (محمد رامي)`,
    `WhatsApp / Phone: ${settings.contact.phoneDisplay} (wa.me/${settings.contact.whatsappNumberIntl})`,
    `Accepted Payments ONLY: ${payMethods.join(', ') || 'Vodafone Cash, Etisalat Cash & InstaPay'}`,
    `Services:\n${summarizeServices(settings.services, lang)}`,
    `Packages:\n${summarizePackages(settings.packages, lang)}`,
    `Support: Visitors can open the side "Support / الدعم الفني" button to submit a ticket directly to the admin dashboard or message WhatsApp.`,
  ].join('\n\n');
}

export function getInstantPromptAnswer(id: string, ctx: ChatSiteContext): string {
  const {settings, paymentSettings, lang} = ctx;
  switch (id) {
    case 'packages':
      return lang === 'ar'
        ? `إليك الباقات المتاحة حالياً:\n${summarizePackages(settings.packages, 'ar')}\n\nيمكنك الحجز مباشرة من قسم «الباقات» وإرفاق صورة التحويل للتفعيل السريع.`
        : `Here are the currently available packages:\n${summarizePackages(settings.packages, 'en')}\n\nYou can book directly in the Packages section and upload your receipt for fast activation.`;
    case 'payments': {
      const lines: string[] = [];
      if (paymentSettings.vodafoneEnabled) {
        lines.push(
          lang === 'ar'
            ? `• فودافون كاش${paymentSettings.vodafoneNumber ? `: ${paymentSettings.vodafoneNumber}` : ''}`
            : `• Vodafone Cash${paymentSettings.vodafoneNumber ? `: ${paymentSettings.vodafoneNumber}` : ''}`,
        );
      }
      if (paymentSettings.etisalatEnabled) {
        lines.push(
          lang === 'ar'
            ? `• اتصالات كاش${paymentSettings.etisalatNumber ? `: ${paymentSettings.etisalatNumber}` : ''}`
            : `• Etisalat Cash${paymentSettings.etisalatNumber ? `: ${paymentSettings.etisalatNumber}` : ''}`,
        );
      }
      if (paymentSettings.instapayEnabled) {
        lines.push(
          lang === 'ar'
            ? `• إنستاباي (InstaPay)${paymentSettings.instapayHandle ? `: ${paymentSettings.instapayHandle}` : ''}`
            : `• InstaPay${paymentSettings.instapayHandle ? `: ${paymentSettings.instapayHandle}` : ''}`,
        );
      }
      return lang === 'ar'
        ? `طرق الدفع المعتمدة حالياً فقط:\n${lines.join('\n')}\n\nبعد التحويل ارفع اسكرين شوت داخل نافذة الدفع ليتم مراجعته وتفعيل باقتك فوراً.`
        : `Accepted payment methods:\n${lines.join('\n')}\n\nAfter transferring, attach a screenshot in the checkout modal for fast verification.`;
    }
    case 'services':
      return lang === 'ar'
        ? `أهم الخدمات التي يقدمها محمد رامي:\n${summarizeServices(settings.services, 'ar')}`
        : `Key services offered by Mohamed Rami:\n${summarizeServices(settings.services, 'en')}`;
    case 'timeline':
      return lang === 'ar'
        ? 'تختلف مدة التنفيذ حسب حجم المشروع:\n• صفحة هبوط أو منيو إلكتروني: 2 إلى 5 أيام.\n• موقع تعريفي أو نشاط تجاري كامل: 5 إلى 10 أيام.\n• لوحة تحكم أو نظام مخصص: يُحدد بعد مراجعة التفاصيل.'
        : 'Delivery timeline depends on project scope:\n• Landing page or digital menu: 2–5 days.\n• Full business website: 5–10 days.\n• Custom dashboard / web app: estimated after reviewing requirements.';
    case 'support':
    default:
      return lang === 'ar'
        ? `يمكنك التواصل معنا بطريقتين سريعتين:\n• اضغط زر «الدعم الفني» الجانبي لإرسال تذكرة مباشرة إلى لوحة التحكم.\n• أو تواصل فوراً عبر واتساب على الرقم: ${settings.contact.phoneDisplay}`
        : `You can reach us in two quick ways:\n• Click the side "Support" tab to send a ticket straight to our dashboard.\n• Or chat directly on WhatsApp: ${settings.contact.phoneDisplay}`;
  }
}

const OUT_OF_SCOPE_MSG = {
  ar: 'عذراً، أنا مخصص فقط للإجابة على الأسئلة المتعلقة بخدمات محمد رامي، الباقات، الأسعار، الدفع، والدعم الفني للموقع. كيف أقدر أساعدك بخصوص مشروعك؟',
  en: 'Sorry, I only assist with questions about Mohamed Rami’s web development services, packages, pricing, payments, and site support. How can I help with your project?',
};

function computeWorkScopedFallback(text: string, ctx: ChatSiteContext): string {
  const q = text.toLowerCase();
  const {lang} = ctx;

  // Check clear off-topic greetings vs work intents
  if (/(^(مرحبا|اهلا|أهلا|السلام عليكم|هاي|هلو|hi|hello|hey)\b)/.test(q) && q.length < 32) {
    return lang === 'ar'
      ? 'أهلاً بك في مساعد محمد رامي! اسألني عن الباقات والأسعار، طرق الدفع (فودافون كاش / اتصالات كاش / إنستاباي)، مدة التنفيذ، أو الدعم الفني.'
      : 'Welcome to Mohamed Rami’s assistant! Ask me about packages, pricing, payment methods (Vodafone Cash / Etisalat Cash / InstaPay), timelines, or support.';
  }

  if (/باي بال|paypal/.test(q)) {
    return lang === 'ar'
      ? 'الدفع عبر باي بال غير متاح حالياً. الطرق المعتمدة هي فودافون كاش، اتصالات كاش، وإنستاباي (InstaPay) فقط.'
      : 'PayPal is not available. Accepted payment methods are Vodafone Cash, Etisalat Cash, and InstaPay only.';
  }

  if (/(باقه|باقة|باقات|سعر|اسعار|أسعار|تكلفة|تكلفه|بكام|كام|خصم|عروض|package|price|pricing|cost|discount|offer)/.test(q)) {
    return getInstantPromptAnswer('packages', ctx);
  }

  if (/(دفع|تحويل|فودافون|اتصالات|انستا|إنستا|instapay|vodafone|etisalat|pay|payment|حجز|احجز|book)/.test(q)) {
    return getInstantPromptAnswer('payments', ctx);
  }

  if (/(خدمة|خدمه|خدمات|منيو|متجر|موقع|لوحة|لوحه|تطبيق|تصميم|برمجة|service|menu|dashboard|website|store|build|develop)/.test(q)) {
    return getInstantPromptAnswer('services', ctx);
  }

  if (/(مدة|مده|وقت|يوم|ايام|أيام|تسليم|يخلص|time|long|days|delivery|timeline|deadline)/.test(q)) {
    return getInstantPromptAnswer('timeline', ctx);
  }

  if (/(دعم|مشكلة|مشكله|تواصل|واتس|رقم|فون|حساب|دخول|تفعيل|support|help|issue|contact|whatsapp|phone|login|ticket)/.test(q)) {
    return getInstantPromptAnswer('support', ctx);
  }

  if (/(مشروع|مشاريع|اعمال|أعمال|نماذج|بورتفوليو|العتاولة|project|portfolio|work|demo|sample)/.test(q)) {
    return lang === 'ar'
      ? 'يمكنك استعراض المشاريع المنفذة بالكامل في قسم «الأعمال» أعلى الصفحة، بما في ذلك أنظمة المنيو الإلكتروني ولوحات التحكم الاحترافية.'
      : 'You can explore completed projects in the Projects section above, including digital menu systems and live dashboards.';
  }

  return OUT_OF_SCOPE_MSG[lang];
}

export async function askWorkAssistant(
  message: string,
  history: WorkChatMessage[],
  ctx: ChatSiteContext,
): Promise<string> {
  const clean = message.trim().slice(0, 500);
  if (!clean) {
    return OUT_OF_SCOPE_MSG[ctx.lang];
  }

  // Immediate local refusal check for PayPal removal consistency
  if (/باي بال|paypal/i.test(clean)) {
    return ctx.lang === 'ar'
      ? 'الدفع عبر باي بال غير متاح حالياً. الطرق المعتمدة هي فودافون كاش، اتصالات كاش، وإنستاباي (InstaPay) فقط.'
      : 'PayPal is not available. Accepted payment methods are Vodafone Cash, Etisalat Cash, and InstaPay only.';
  }

  try {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: {'Content-Type': 'application/json'},
      body: JSON.stringify({
        message: clean,
        lang: ctx.lang,
        history: history.slice(-6).map((m) => ({role: m.role, text: m.text})),
        context: buildContextString(ctx),
      }),
    });

    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      const data = (await res.json()) as {ok?: boolean; reply?: string};
      if (data.ok && typeof data.reply === 'string' && data.reply.trim()) {
        return data.reply.trim();
      }
    }
  } catch {
    // Fallback seamlessly when running on static hosting without the Express API server
  }

  return computeWorkScopedFallback(clean, ctx);
}
