import type {ServiceItem} from '../data/portfolioData';
import type {SiteSettingsDoc} from './portfolioService';
import type {PaymentSettingsDoc} from './paymentService';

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
    id: 'systems',
    label: {ar: 'الأنظمة المخصصة (سيستم)', en: 'Custom Systems'},
    question: {
      ar: 'ما أنواع أنظمة الإدارة (السيستم) التي تنفذها؟',
      en: 'What types of custom management systems do you build?',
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
    `Developer: Mohamed Rami (محمد رامي) — Websites & Custom Management Systems`,
    `WhatsApp / Phone: ${settings.contact.phoneDisplay} (wa.me/${settings.contact.whatsappNumberIntl})`,
    `Accepted Payments ONLY: ${payMethods.join(', ') || 'Vodafone Cash, Etisalat Cash & InstaPay'}`,
    `Services & Systems:\n${summarizeServices(settings.services, lang)}`,
    `Custom Systems Examples: Clinic / Doctor management systems, Student / School / Center management systems, Restaurant digital menus & POS, Inventory & sales ERP, HR & company dashboards.`,
    `Ordering: Visitors submit their details in "اطلب مشروعك المخصص الآن" (Custom Project section) and can proceed directly to payment (Vodafone Cash / Etisalat Cash / InstaPay) or WhatsApp.`,
    `Support: Visitors can open the side "Support / الدعم الفني" button to submit a ticket directly to the admin dashboard or message WhatsApp.`,
  ].join('\n\n');
}

export function getInstantPromptAnswer(id: string, ctx: ChatSiteContext): string {
  const {settings, paymentSettings, lang} = ctx;
  switch (id) {
    case 'systems':
      return lang === 'ar'
        ? 'ننفّذ مواقع إلكترونية وأي سيستم إدارة متكامل حسب طلبك، مثل:\n• سيستم إدارة عيادات وأطباء (حجوزات، ملفات مرضى، روشتات، حسابات).\n• سيستم إدارة طلاب ومدارس وسناتر (حضور، مصروفات، درجات).\n• منيو إلكتروني وسيستم مطاعم وكافيهات.\n• سيستم مخازن ومبيعات وفواتير وشؤون موظفين.\n\nاضغط على «اطلب مشروعك المخصص الآن» لتسجيل التفاصيل والتوجه مباشرة للدفع أو واتساب.'
        : 'We build websites and custom management systems tailored to your business, including:\n• Clinic & doctor management systems.\n• Student, school & center platforms.\n• Restaurant digital menus & POS.\n• Inventory, sales, billing & HR dashboards.\n\nClick "Request Custom Project" to submit your details and proceed directly to payment or WhatsApp.';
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
        ? `طرق الدفع المعتمدة حالياً فقط:\n${lines.join('\n')}\n\nبعد إرسال بيانات طلب مشروعك المخصص يظهر لك زر «التوجه للدفع الآن» مباشرة.`
        : `Accepted payment methods:\n${lines.join('\n')}\n\nRight after submitting your custom project request, you can click "Proceed to Payment".`;
    }
    case 'services':
      return lang === 'ar'
        ? `أهم الخدمات والأنظمة التي يقدمها محمد رامي:\n${summarizeServices(settings.services, 'ar')}`
        : `Key services and systems offered by Mohamed Rami:\n${summarizeServices(settings.services, 'en')}`;
    case 'timeline':
      return lang === 'ar'
        ? 'تختلف مدة التنفيذ حسب حجم المشروع أو السيستم:\n• صفحة هبوط أو منيو إلكتروني: 2 إلى 5 أيام.\n• موقع تعريفي أو نشاط تجاري كامل: 5 إلى 10 أيام.\n• سيستم إدارة مخصص (عيادة، طلاب، مخازن...): يُحدد بعد مراجعة التفاصيل.'
        : 'Delivery timeline depends on project scope:\n• Landing page or digital menu: 2–5 days.\n• Full business website: 5–10 days.\n• Custom management system (clinic, school, ERP): estimated after reviewing requirements.';
    case 'support':
    default:
      return lang === 'ar'
        ? `يمكنك التواصل معنا بطريقتين سريعتين:\n• اضغط زر «الدعم الفني» الجانبي لإرسال تذكرة مباشرة إلى لوحة التحكم.\n• أو تواصل فوراً عبر واتساب على الرقم: ${settings.contact.phoneDisplay}`
        : `You can reach us in two quick ways:\n• Click the side "Support" tab to send a ticket straight to our dashboard.\n• Or chat directly on WhatsApp: ${settings.contact.phoneDisplay}`;
  }
}

const OUT_OF_SCOPE_MSG = {
  ar: 'عذراً، أنا مخصص فقط للإجابة على الأسئلة المتعلقة بخدمات محمد رامي (المواقع وأنظمة الإدارة المخصصة)، الطلب، الدفع، والدعم الفني للموقع. كيف أقدر أساعدك بخصوص مشروعك؟',
  en: 'Sorry, I only assist with questions about Mohamed Rami’s websites, custom management systems, ordering, payments, and site support. How can I help with your project?',
};

function computeWorkScopedFallback(text: string, ctx: ChatSiteContext): string {
  const q = text.toLowerCase();
  const {lang} = ctx;

  // Check clear off-topic greetings vs work intents
  if (/(^(مرحبا|اهلا|أهلا|السلام عليكم|هاي|هلو|hi|hello|hey)\b)/.test(q) && q.length < 32) {
    return lang === 'ar'
      ? 'أهلاً بك في مساعد محمد رامي! اسألني عن المواقع، الأنظمة المخصصة (عيادات، طلاب، مطاعم، مخازن)، طرق الدفع، أو مدة التنفيذ.'
      : 'Welcome to Mohamed Rami’s assistant! Ask me about websites, custom systems (clinics, schools, restaurants, inventory), payment methods, or timelines.';
  }

  if (/باي بال|paypal/.test(q)) {
    return lang === 'ar'
      ? 'الدفع عبر باي بال غير متاح حالياً. الطرق المعتمدة هي فودافون كاش، اتصالات كاش، وإنستاباي (InstaPay) فقط.'
      : 'PayPal is not available. Accepted payment methods are Vodafone Cash, Etisalat Cash, and InstaPay only.';
  }

  if (/(سيستم|نظام|أنظمة|انظمة|عيادة|عياده|دكتور|طلاب|طالب|مدرسة|مدرسه|سنتر|مخازن|مخزن|مبيعات|سعر|اسعار|أسعار|تكلفة|تكلفه|بكام|كام|باقة|باقات|system|clinic|doctor|student|school|erp|inventory|price|pricing|cost|package)/.test(q)) {
    return getInstantPromptAnswer('systems', ctx);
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
