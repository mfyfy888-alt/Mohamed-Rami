/**
 * Single Source of Truth for Mohamed Rami's Portfolio Website.
 * Edit this file to add projects, update copy in Arabic & English,
 * replace placeholder images, or enable stats, testimonials, and prices.
 * No layout files need to be touched for routine content updates.
 */

export type Language = 'ar' | 'en';

export interface LocalizedText {
  ar: string;
  en: string;
}

export type TechKey =
  | 'react'
  | 'typescript'
  | 'tailwind'
  | 'firebase'
  | 'javascript'
  | 'vite'
  | 'html'
  | 'css'
  | 'pwa'
  | 'i18n'
  | 'whatsapp'
  | 'ai'
  | 'cloudflare';

export type ProjectCategory = 'all' | 'restaurants' | 'business' | 'dashboards';

export interface ProjectGalleryItem {
  /** Replace with your real optimized WebP/JPG screenshot in /public/images/ or /src/assets/images/ */
  src: string;
  alt: LocalizedText;
  caption?: LocalizedText;
  /** Flag clearly marks illustrative preview imagery until replaced with real screenshots */
  isPlaceholder?: boolean;
}

export interface ProjectItem {
  id: string;
  slug: string;
  category: Exclude<ProjectCategory, 'all'>;
  name: LocalizedText;
  shortDescription: LocalizedText;
  liveUrl: string;
  /** Primary card image and case study hero */
  coverImage: string;
  coverAlt: LocalizedText;
  isCoverPlaceholder?: boolean;
  /** Optional short demo video URL (MP4/WebM) for the case study page */
  demoVideoUrl?: string;
  year: string;
  role: LocalizedText;
  technologies: TechKey[];
  overview: LocalizedText;
  problem: LocalizedText;
  solution: LocalizedText;
  features: {
    ar: string[];
    en: string[];
  };
  gallery: ProjectGalleryItem[];
}

export interface ServiceItem {
  id: string;
  icon: 'utensils' | 'globe' | 'layout' | 'languages' | 'message';
  title: LocalizedText;
  description: LocalizedText;
}

export interface ProcessStep {
  number: string;
  title: LocalizedText;
  description: LocalizedText;
}

export interface PackageItem {
  id: string;
  name: LocalizedText;
  summary: LocalizedText;
  recommended?: boolean;
  /**
   * Editable price (hidden by default until showPrice is true and price is filled).
   * Example: { ar: 'يُحدّد حسب المشروع', en: 'Custom quote' }
   */
  price?: LocalizedText;
  showPrice: boolean;
  /** Optional package discount shown as strikethrough old price + new price underneath */
  discountEnabled?: boolean;
  discountPrice?: LocalizedText;
  discountLabel?: LocalizedText;
  features: {
    ar: string[];
    en: string[];
  };
}

export interface StatItem {
  /** Leave value empty or set enabled: false to keep the stats section hidden. */
  value: string;
  label: LocalizedText;
}

export interface TestimonialItem {
  id: string;
  clientName: LocalizedText;
  business: LocalizedText;
  quote: LocalizedText;
}

export interface FaqItem {
  id: string;
  question: LocalizedText;
  answer: LocalizedText;
}

export interface SkillGroup {
  id: string;
  title: LocalizedText;
  items: {
    key: TechKey;
    label: string;
  }[];
}

export const SITE_CONFIG = {
  /** Base canonical URL — update to your final Cloudflare Pages or custom domain */
  siteUrl: 'https://mohamed-rami.pages.dev',
  /** Cloudflare Web Analytics token placeholder (also mirrored in index.html comment) */
  cloudflareAnalyticsToken: 'REPLACE_WITH_CLOUDFLARE_WEB_ANALYTICS_TOKEN',
  name: {
    ar: 'محمد رامي',
    en: 'Mohamed Rami',
  },
  role: {
    ar: 'مطوّر مواقع وأنظمة إدارة مخصصة',
    en: 'Web & Custom Systems Developer',
  },
  seo: {
    homeTitle: {
      ar: 'محمد رامي | مطوّر مواقع وأنظمة إدارة مخصصة',
      en: 'Mohamed Rami | Web & Custom Systems Developer',
    },
    homeDescription: {
      ar: 'محمد رامي — تطوير مواقع ويب احترافية وأنظمة إدارة متكاملة حسب الطلب: سيستم عيادات وأطباء، سيستم إدارة طلاب ومدارس، منيو ومطاعم، مخازن ومبيعات، ولوحات تحكم ثنائية اللغة.',
      en: 'Mohamed Rami — building fast bilingual websites and custom management systems: clinic & doctor systems, student & school platforms, restaurant menus & POS, inventory, and dashboards.',
    },
    ogImage: '/src/assets/images/og_share_midnight_indigo_1797729590171.jpg',
  },
  assets: {
    heroBackdrop: '/src/assets/images/hero_abstract_gold_1797728710118.jpg',
    profilePhoto: '/assets/aistudio/image_5cc226d6.png',
    isProfilePhotoPlaceholder: false,
  },
  contact: {
    whatsappNumberIntl: '201556473465',
    phoneDisplay: '01556473465',
    phoneHref: 'tel:01556473465',
    whatsappBaseUrl: 'https://wa.me/201556473465',
    facebookUrl: 'https://www.facebook.com/profile.php?id=100052471821062',
    defaultWhatsappMessage: {
      ar: 'مرحباً محمد رامي، أتواصل معك بخصوص تطوير موقع إلكتروني أو سيستم إدارة خاص.',
      en: 'Hello Mohamed Rami, I am reaching out about building a website or custom management system.',
    },
  },
};

export const UI_TEXT = {
  nav: {
    projects: {ar: 'الأعمال', en: 'Projects'},
    about: {ar: 'عني', en: 'About'},
    services: {ar: 'الخدمات', en: 'Services'},
    packages: {ar: 'الباقات', en: 'Packages'},
    faq: {ar: 'الأسئلة', en: 'FAQ'},
    contact: {ar: 'تواصل معي', en: 'Contact'},
    privacy: {ar: 'سياسة الخصوصية', en: 'Privacy Policy'},
    backHome: {ar: 'العودة للرئيسية', en: 'Back to Home'},
    switchLang: {ar: 'EN', en: 'عربي'},
    switchLangLabel: {ar: 'التبديل إلى الإنجليزية', en: 'Switch to Arabic'},
    installApp: {ar: 'تثبيت التطبيق', en: 'Install App'},
  },
  hero: {
    kicker: {
      ar: 'مواقع سريعة · أنظمة إدارة مخصصة · ثنائية اللغة',
      en: 'Websites · Custom Management Systems · Bilingual',
    },
    intro: {
      ar: 'أطوّر مواقع إلكترونية عصرية وأنظمة إدارة متكاملة لأي مجال: سيستم عيادات وأطباء، سيستم إدارة طلاب ومدارس، منيو ومطاعم، مخازن ومبيعات، ولوحات تحكم بصلاحيات كاملة.',
      en: 'I build modern websites and complete custom management systems for any business: clinic & doctor systems, student & school platforms, restaurant menus & POS, inventory, and role-based dashboards.',
    },
    ctaPrimary: {
      ar: 'شاهد أعمالي',
      en: 'View my work',
    },
    ctaSecondary: {
      ar: 'اطلب مشروعك أو السيستم',
      en: 'Request Website / System',
    },
  },
  projects: {
    sectionTitle: {ar: 'أبرز الأعمال والأنظمة', en: 'Selected Projects & Systems'},
    sectionSubtitle: {
      ar: 'مشاريع مواقع وأنظمة إدارة مبنية بعناية مع تركيز على السرعة، سهولة الاستخدام، وتجربة العميل.',
      en: 'Real websites and management systems crafted for speed, clarity, and effortless daily use.',
    },
    filters: {
      all: {ar: 'الكل', en: 'All'},
      restaurants: {ar: 'مطاعم', en: 'Restaurants'},
      business: {ar: 'مواقع شركات', en: 'Business Websites'},
      dashboards: {ar: 'أنظمة ولوحات تحكم', en: 'Systems & Dashboards'},
    },
    liveDemo: {ar: 'معاينة مباشرة', en: 'Live demo'},
    viewDetails: {ar: 'عرض التفاصيل', en: 'View details'},
    emptyState: {
      ar: 'لا توجد مشاريع مضافة في هذا التصنيف حالياً. تواصل معي لمناقشة مشروعك القادم.',
      en: 'No projects are listed in this category yet. Reach out to discuss your next project.',
    },
    placeholderNotice: {
      ar: 'معاينة توضيحية — سيتم استبدالها بلقطات شاشة فعلية',
      en: 'Illustrative preview — ready to be replaced with live screenshots',
    },
  },
  caseStudy: {
    backToProjects: {ar: 'العودة إلى الأعمال', en: 'Back to projects'},
    liveDemo: {ar: 'معاينة مباشرة', en: 'Live demo'},
    startSimilar: {ar: 'ابدأ مشروعاً مشابهاً', en: 'Start a similar project'},
    similarWhatsappMsg: {
      ar: 'مرحباً محمد رامي، أعجبني مشروع "{name}" وأرغب في تنفيذ مشروع مشابه.',
      en: 'Hello Mohamed Rami, I liked the "{name}" project and would like to start a similar project.',
    },
    roleLabel: {ar: 'الدور', en: 'Role'},
    yearLabel: {ar: 'السنة', en: 'Year'},
    categoryLabel: {ar: 'التصنيف', en: 'Category'},
    overview: {ar: 'نظرة عامة', en: 'Project Overview'},
    problem: {ar: 'التحدي والمشكلة', en: 'The Problem'},
    solution: {ar: 'الحل المنفّذ', en: 'The Solution'},
    features: {ar: 'أهم المميزات', en: 'Key Features'},
    technologies: {ar: 'التقنيات المستخدمة', en: 'Technologies Used'},
    gallery: {ar: 'صور المشروع', en: 'Screenshot Gallery'},
    videoTitle: {ar: 'فيديو تعريفي للمشروع', en: 'Project Demo Video'},
    notFoundTitle: {ar: 'المشروع غير موجود', en: 'Project not found'},
    notFoundDesc: {
      ar: 'يبدو أن رابط المشروع غير صحيح أو تم نقله.',
      en: 'This project link appears to be invalid or has been moved.',
    },
  },
  about: {
    sectionTitle: {ar: 'عن محمد رامي', en: 'About Mohamed Rami'},
    /**
     * PLACEHOLDER BIO: Edit this paragraph with Mohamed Rami's personal story & experience.
     */
    bio: {
      ar: 'مرحباً، أنا محمد رامي، مطوّر مواقع إلكترونية وأنظمة إدارة متكاملة. لا يقتصر عملي على المواقع التعريفية والمتاجر فقط — بل أبني أي سيستم خاص يناسب طبيعة شغلك مثل: سيستم عيادات وأطباء، سيستم إدارة طلاب ومدارس وسناتر تعليمية، أنظمة مطاعم ومنيو رقمي، مخازن ومبيعات، ولوحات تحكم بصلاحيات فريق العمل.',
      en: 'Hi, I am Mohamed Rami, a web and custom systems developer. Beyond business websites and stores, I design and build complete management systems tailored to your workflow — clinic & doctor systems, student & school platforms, restaurant menus & POS, inventory & sales tracking, and multi-role admin dashboards.',
    },
    bioPlaceholderHint: {
      ar: 'صورة مؤقتة — يمكنك استبدالها بصورتك الشخصية لاحقاً',
      en: 'Placeholder image — replace with your personal photo later',
    },
    skillsTitle: {ar: 'المهارات والتقنيات', en: 'Skills & Technologies'},
  },
  services: {
    sectionTitle: {ar: 'الخدمات والأنظمة', en: 'Services & Systems'},
    sectionSubtitle: {
      ar: 'مواقع ويب احترافية وأنظمة إدارة مخصصة لأي مجال — من العيادات والمدارس حتى المطاعم والشركات.',
      en: 'Practical websites and tailored management systems for any industry — from clinics and schools to restaurants and companies.',
    },
  },
  process: {
    sectionTitle: {ar: 'كيف نعمل معاً', en: 'Work Process'},
    sectionSubtitle: {
      ar: 'خطوات واضحة ومنظمة من أول فكرة وحتى الإطلاق والدعم.',
      en: 'A clear step-by-step path from initial idea to launch and support.',
    },
  },
  packages: {
    sectionTitle: {ar: 'الباقات وطلب عرض سعر', en: 'Packages & Quote'},
    sectionSubtitle: {
      ar: 'اختر النطاق الأقرب لاحتياجات مشروعك وتواصل معي عبر واتساب للحصول على عرض سعر مخصّص.',
      en: 'Choose the scope that fits your project best and request a tailored quote directly on WhatsApp.',
    },
    recommendedLabel: {ar: 'الأكثر طلباً', en: 'Most requested'},
    requestQuote: {ar: 'اطلب عرض سعر', en: 'Request a quote'},
    quoteWhatsappMsg: {
      ar: 'مرحباً محمد رامي، أرغب في طلب عرض سعر لباقة "{pkg}".',
      en: 'Hello Mohamed Rami, I would like to request a quote for the "{pkg}" package.',
    },
    priceNote: {
      ar: 'الأسعار المعروضة مبدئية وتُحدّد التكلفة النهائية حسب التفاصيل عبر واتساب. رسوم الدومين والاستضافة منفصلة إلا في حال الاتفاق على غير ذلك.',
      en: 'Listed prices are starting estimates; final pricing is confirmed on WhatsApp after reviewing your details. Domain and hosting fees are separate unless agreed otherwise.',
    },
  },
  stats: {
    sectionTitle: {ar: 'أرقام وإنجازات', en: 'Key Numbers'},
  },
  testimonials: {
    sectionTitle: {ar: 'آراء العملاء', en: 'Testimonials'},
  },
  faq: {
    sectionTitle: {ar: 'الأسئلة الشائعة', en: 'Frequently Asked Questions'},
    sectionSubtitle: {
      ar: 'إجابات واضحة على أكثر الأسئلة تكراراً قبل بدء المشروع.',
      en: 'Clear answers to the most common questions before starting a project.',
    },
  },
  contact: {
    sectionTitle: {ar: 'تواصل معي', en: 'Get in Touch'},
    sectionSubtitle: {
      ar: 'هل لديك فكرة مشروع أو ترغب في تطوير موقعك؟ أرسل لي رسالة مباشرة أو تواصل عبر واتساب.',
      en: 'Have a project idea or need a website upgrade? Send a message directly or reach out on WhatsApp.',
    },
    whatsappBtn: {ar: 'تواصل عبر واتساب', en: 'Chat on WhatsApp'},
    facebookBtn: {ar: 'صفحة فيسبوك', en: 'Facebook'},
    callBtn: {ar: 'اتصال مباشر', en: 'Call now'},
    formTitle: {ar: 'أرسل تفاصيل مشروعك', en: 'Send project details'},
    nameLabel: {ar: 'الاسم', en: 'Name'},
    namePlaceholder: {ar: 'أدخل اسمك', en: 'Enter your name'},
    phoneLabel: {ar: 'رقم الهاتف', en: 'Phone number'},
    phonePlaceholder: {ar: 'مثال: 01XXXXXXXXX', en: 'Example: 01XXXXXXXXX'},
    messageLabel: {ar: 'رسالتك', en: 'Message'},
    messagePlaceholder: {
      ar: 'احكِ لي باختصار عن المشروع أو الموقع الذي تحتاجه...',
      en: 'Briefly tell me about the website or app you need...',
    },
    submitBtn: {ar: 'إرسال عبر واتساب', en: 'Send via WhatsApp'},
    privacyNotice: {
      ar: 'تُستخدم بياناتك فقط لتجهيز رسالة واتساب ولا يتم تخزينها على أي خادم.',
      en: 'Your details are used only to compose your WhatsApp message and are never stored on a server.',
    },
    errors: {
      nameRequired: {ar: 'يرجى إدخال الاسم (حرفان على الأقل).', en: 'Please enter your name (at least 2 characters).'},
      phoneRequired: {ar: 'يرجى إدخال رقم هاتف صحيح.', en: 'Please enter a valid phone number.'},
      messageRequired: {ar: 'يرجى كتابة رسالة توضح طلبك (10 أحرف على الأقل).', en: 'Please write a short message (at least 10 characters).'},
      rateLimit: {
        ar: 'تم إرسال طلب قبل لحظات. يرجى الانتظار {seconds} ثانية قبل الإرسال مجدداً.',
        en: 'A message was just prepared. Please wait {seconds} seconds before trying again.',
      },
    },
    successNotice: {
      ar: 'تم تجهيز رسالتك وفتح واتساب. إذا لم يُفتح تلقائياً يمكنك الضغط على الرابط أدناه.',
      en: 'Your message is ready and WhatsApp should open. If it did not open automatically, click the link below.',
    },
    openWhatsappLink: {ar: 'افتح واتساب الآن', en: 'Open WhatsApp now'},
    composedMsg: {
      ar: 'مرحباً محمد رامي،\nالاسم: {name}\nرقم الهاتف: {phone}\nالرسالة: {message}',
      en: 'Hello Mohamed Rami,\nName: {name}\nPhone: {phone}\nMessage: {message}',
    },
  },
  footer: {
    tagline: {
      ar: 'تصميم وتطوير مواقع ويب سريعة وأنظمة إدارة مخصصة لأي مجال.',
      en: 'Building fast bilingual websites and custom management systems for any business.',
    },
    rights: {
      ar: 'جميع الحقوق محفوظة.',
      en: 'All rights reserved.',
    },
  },
  privacy: {
    title: {ar: 'سياسة الخصوصية', en: 'Privacy Policy'},
    updated: {ar: 'آخر تحديث: ديسمبر 2026', en: 'Last updated: December 2026'},
    sections: [
      {
        heading: {ar: '1. المعلومات التي نجمعها', en: '1. Information We Collect'},
        body: {
          ar: 'عند استخدام نموذج التواصل في هذا الموقع، تقوم بإدخال اسمك، رقم هاتفك، وتفاصيل رسالتك اختيارياً للتواصل بخصوص مشروعك.',
          en: 'When you use the contact form on this website, you voluntarily enter your name, phone number, and message details to inquire about a project.',
        },
      },
      {
        heading: {ar: '2. كيف يتم استخدام بياناتك', en: '2. How Your Data Is Used'},
        body: {
          ar: 'هذا الموقع ثابت بالكامل ولا يحتوي على قاعدة بيانات أو خادم خلفي. عند الضغط على زر الإرسال، يتم تجميع البيانات مباشرة داخل رابط واتساب لفتح المحادثة على جهازك فقط. كما يتم حفظ تفضيل اللغة محلياً داخل متصفحك لتذكر اختيارك في الزيارات القادمة.',
          en: 'This portfolio is a fully static website with no backend server or database. Submitting the form simply prepares a WhatsApp message link directly on your device. Your selected language preference is also saved locally in your browser.',
        },
      },
      {
        heading: {ar: '3. التحليلات وحماية الخصوصية', en: '3. Privacy-Friendly Analytics'},
        body: {
          ar: 'قد يستخدم الموقع أداة Cloudflare Web Analytics الصديقة للخصوصية لقياس الزيارات العامة دون تتبّع شخصي أو استخدام ملفات تعريف ارتباط إعلانية.',
          en: 'This site may use privacy-friendly Cloudflare Web Analytics to understand aggregate visits without personal tracking or advertising cookies.',
        },
      },
      {
        heading: {ar: '4. التواصل بخصوص الخصوصية', en: '4. Contact Regarding Privacy'},
        body: {
          ar: 'لأي استفسار حول سياسة الخصوصية، يمكنك التواصل مباشرة عبر واتساب أو الهاتف على الرقم 01556473465.',
          en: 'If you have any questions about this privacy policy, please contact Mohamed Rami directly via WhatsApp or phone at 01556473465.',
        },
      },
    ],
  },
  notFound: {
    code: '404',
    title: {ar: 'الصفحة غير موجودة', en: 'Page Not Found'},
    description: {
      ar: 'عذراً، الصفحة التي تبحث عنها غير متوفرة أو تم تغيير رابطها.',
      en: 'Sorry, the page you are looking for does not exist or has been moved.',
    },
    cta: {ar: 'العودة إلى الصفحة الرئيسية', en: 'Return to Home Page'},
  },
  pwa: {
    offline: {
      ar: 'أنت غير متصل بالإنترنت — يتم عرض النسخة المحفوظة.',
      en: 'You are offline — showing the cached version.',
    },
    iosTitle: {
      ar: 'تثبيت على آيفون / آيباد',
      en: 'Install on iPhone / iPad',
    },
    iosStep1: {
      ar: '1. اضغط على زر المشاركة (Share) في شريط متصفح Safari.',
      en: '1. Tap the Share button in the Safari toolbar.',
    },
    iosStep2: {
      ar: '2. مرّر للأسفل واختر "إضافة إلى الشاشة الرئيسية" (Add to Home Screen).',
      en: '2. Scroll down and tap "Add to Home Screen".',
    },
    close: {ar: 'إغلاق', en: 'Close'},
  },
};

export const PROJECTS: ProjectItem[] = [
  {
    id: 'al-atawla',
    slug: 'al-atawla',
    category: 'restaurants',
    name: {
      ar: 'العتاولة',
      en: 'Al Atawla',
    },
    shortDescription: {
      ar: 'منيو رقمي متكامل للمطعم مع سلة طلبات، إرسال الطلب عبر واتساب، لوحة تحكم للإدارة، دعم اللغتين، ومحادثة ذكية.',
      en: 'Bilingual digital restaurant menu with cart, WhatsApp ordering, admin dashboard, and AI chat assistant.',
    },
    liveUrl: 'https://al-atawla.pages.dev/',
    coverImage: '/src/assets/images/project_al_atawla_hero_1797728710811.jpg',
    coverAlt: {
      ar: 'عرض توضيحي لمنيو مطعم العتاولة الرقمي على الكمبيوتر والهاتف',
      en: 'Illustrative preview of Al Atawla digital restaurant menu on laptop and mobile',
    },
    isCoverPlaceholder: true,
    year: '2026',
    role: {
      ar: 'تصميم وتطوير واجهة أمامية متكاملة',
      en: 'Full Frontend Design & Development',
    },
    technologies: ['react', 'typescript', 'tailwind', 'firebase', 'whatsapp', 'i18n', 'ai', 'cloudflare'],
    overview: {
      ar: 'مشروع العتاولة هو تجربة منيو رقمي حديثة لمطعم تتيح للعملاء تصفح الأصناف بسرعة، إضافة الطلبات إلى السلة، وإرسال الطلب مباشرة عبر واتساب، مع لوحة تحكم تسهّل على إدارة المطعم تحديث الأصناف والأسعار ومتابعة الطلبات، ودعم كامل للغتين العربية والإنجليزية بالإضافة إلى محادثة ذكية لمساعدة الزوار.',
      en: 'Al Atawla is a modern digital restaurant menu experience that lets diners browse dishes effortlessly, add items to a cart, and submit orders straight via WhatsApp. It pairs a clean customer-facing bilingual menu with an admin dashboard for managing items and orders, plus an integrated AI chat helper.',
    },
    problem: {
      ar: 'كانت المطاعم تواجه صعوبة في إدارة الطلبات الهاتفية العشوائية، وتحديث المنيو الورقي أو صور PDF الثقيلة، مما يبطئ تجربة العميل ويصعّب تعديل الأسعار والأصناف اليومية.',
      en: 'Managing unstructured phone orders and static PDF menus slowed down customer ordering and made updating daily dishes, availability, or prices unnecessarily tedious.',
    },
    solution: {
      ar: 'تم بناء تطبيق ويب سريع وخفيف يعمل بسلاسة على الهواتف، يضم سلة طلبات واضحة تُحوّل الطلب إلى رسالة واتساب منظمة، ولوحة تحكم مرنة لتحديث المحتوى، ومساعد محادثة ذكي يوجّه العميل لاختيار وجبته، مع دعم كامل للغتين العربية والإنجليزية.',
      en: 'Built a fast, mobile-first web app combining an interactive ordering cart that formats clean WhatsApp orders, a streamlined admin dashboard for live menu control, full Arabic/English switching, and an AI chat assistant to help guests pick dishes.',
    },
    features: {
      ar: [
        'منيو رقمي منظم وسريع التصفح على الهاتف وسطح المكتب',
        'سلة طلبات تفاعلية مع حساب الإجمالي وإرسال الطلب عبر واتساب',
        'لوحة تحكم إدارية لتعديل الأصناف، الأسعار، وحالة التوفر',
        'دعم كامل للغتين العربية والإنجليزية مع قلب الاتجاه RTL/LTR',
        'محادثة ذكية (AI Chat) لمساعدة العملاء واقتراح الوجبات',
        'استضافة سريعة وآمنة عبر Cloudflare Pages',
      ],
      en: [
        'Clean, mobile-first digital menu organized by category',
        'Interactive shopping cart that sends structured orders to WhatsApp',
        'Admin dashboard for updating menu items, pricing, and availability',
        'Full bilingual support (Arabic & English) with proper RTL/LTR mirroring',
        'Integrated AI chat to guide guests and answer menu questions',
        'Fast, globally distributed hosting on Cloudflare Pages',
      ],
    },
    gallery: [
      {
        src: '/src/assets/images/project_al_atawla_hero_1797728710811.jpg',
        alt: {
          ar: 'معاينة توضيحية لواجهة المنيو الرقمي على الشاشات الكبيرة والهاتف',
          en: 'Illustrative preview of the digital menu on desktop and mobile',
        },
        caption: {
          ar: 'واجهة المنيو المتجاوبة (صورة توضيحية قابلة للاستبدال)',
          en: 'Responsive menu interface (illustrative placeholder)',
        },
        isPlaceholder: true,
      },
      {
        src: '/src/assets/images/project_al_atawla_cart_1797728711082.jpg',
        alt: {
          ar: 'معاينة توضيحية لتجربة التصفح وسلة الطلبات على الهاتف',
          en: 'Illustrative preview of mobile browsing and cart experience',
        },
        caption: {
          ar: 'تجربة الهاتف وسلة الطلبات (صورة توضيحية قابلة للاستبدال)',
          en: 'Mobile browsing & cart flow (illustrative placeholder)',
        },
        isPlaceholder: true,
      },
      {
        src: '/src/assets/images/project_al_atawla_admin_1797728710488.jpg',
        alt: {
          ar: 'معاينة توضيحية للوحة التحكم الإدارية لإدارة الأصناف والطلبات',
          en: 'Illustrative preview of the admin dashboard interface',
        },
        caption: {
          ar: 'لوحة تحكم الإدارة (صورة توضيحية قابلة للاستبدال)',
          en: 'Admin management dashboard (illustrative placeholder)',
        },
        isPlaceholder: true,
      },
    ],
  },
];

export const SKILL_GROUPS: SkillGroup[] = [
  {
    id: 'frontend',
    title: {ar: 'تطوير الواجهات', en: 'Frontend Development'},
    items: [
      {key: 'react', label: 'React'},
      {key: 'typescript', label: 'TypeScript'},
      {key: 'javascript', label: 'JavaScript'},
      {key: 'tailwind', label: 'Tailwind CSS'},
    ],
  },
  {
    id: 'core',
    title: {ar: 'الأساسيات والأداء', en: 'Core Web & Performance'},
    items: [
      {key: 'html', label: 'HTML5'},
      {key: 'css', label: 'CSS3'},
      {key: 'vite', label: 'Vite'},
      {key: 'pwa', label: 'PWA'},
    ],
  },
  {
    id: 'integrations',
    title: {ar: 'المنصات والتكاملات', en: 'Platforms & Integrations'},
    items: [
      {key: 'firebase', label: 'Firebase'},
      {key: 'cloudflare', label: 'Cloudflare Pages'},
      {key: 'i18n', label: 'RTL / Bilingual'},
      {key: 'whatsapp', label: 'WhatsApp Ordering'},
    ],
  },
];

export const SERVICES: ServiceItem[] = [
  {
    id: 'clinic-systems',
    icon: 'layout',
    title: {ar: 'أنظمة العيادات والأطباء', en: 'Clinic & Doctor Systems'},
    description: {
      ar: 'سيستم متكامل لحجز المواعيد، ملفات المرضى، الروشتات، المتابعات، والحسابات اليومية بسهولة.',
      en: 'Complete system for appointments, patient files, prescriptions, follow-ups, and daily billing.',
    },
  },
  {
    id: 'student-systems',
    icon: 'languages',
    title: {ar: 'أنظمة إدارة الطلاب والمدارس', en: 'Student & School Systems'},
    description: {
      ar: 'إدارة بيانات الطلاب، الحضور والغياب، المصروفات، الدرجات، والتقارير للسناتر والمدارس.',
      en: 'Student records, attendance tracking, tuition fees, grades, and reports for schools and centers.',
    },
  },
  {
    id: 'restaurant-menus',
    icon: 'utensils',
    title: {ar: 'منيوهات المطاعم وأنظمة الطلب', en: 'Digital Restaurant Menus & POS'},
    description: {
      ar: 'منيو تفاعلي سريع على الهاتف يتيح للعملاء تصفح الأصناف، الإضافة إلى السلة، وإرسال الطلب عبر واتساب.',
      en: 'Fast mobile-first menus with categories, shopping cart, and structured WhatsApp ordering.',
    },
  },
  {
    id: 'business-websites',
    icon: 'globe',
    title: {ar: 'مواقع الشركات والمتاجر الإلكترونية', en: 'Business Websites & Stores'},
    description: {
      ar: 'مواقع تعريفية ومتاجر أنيقة وسريعة ثنائية اللغة تعكس هوية علامتك التجارية وتحوّل الزوار إلى عملاء.',
      en: 'Refined, fast bilingual websites and e-commerce stores crafted to convert visitors into customers.',
    },
  },
  {
    id: 'custom-dashboards',
    icon: 'message',
    title: {ar: 'أنظمة مخصصة، مخازن، ولوحات تحكم', en: 'Custom ERP, Inventory & Dashboards'},
    description: {
      ar: 'أي سيستم إدارة خاص (مخازن، مبيعات، موظفين، حجوزات) مع صلاحيات فريق وتحديث فوري للبيانات.',
      en: 'Tailored management systems (inventory, sales, HR, bookings) with multi-role team permissions.',
    },
  },
];

export const PROCESS_STEPS: ProcessStep[] = [
  {
    number: '01',
    title: {ar: 'مناقشة الفكرة', en: 'Discuss the idea'},
    description: {
      ar: 'نحدد أهداف الموقع، الجمهور المستهدف، والصفحات والمميزات المطلوبة بدقة.',
      en: 'We align on your goals, target audience, required pages, and core features.',
    },
  },
  {
    number: '02',
    title: {ar: 'التصميم والتخطيط', en: 'Design'},
    description: {
      ar: 'إعداد واجهة أنيقة ومتجاوبة تعكس هوية نشاطك التجاري وتسهّل رحلة المستخدم.',
      en: 'Shaping a clean, responsive layout tailored to your brand and effortless mobile usability.',
    },
  },
  {
    number: '03',
    title: {ar: 'التطوير والبرمجة', en: 'Build'},
    description: {
      ar: 'بناء الموقع بتقنيات حديثة سريعة مع تحسين الأداء، اللغتين، وتهيئة محركات البحث.',
      en: 'Developing the site with modern, fast web standards, bilingual support, and SEO foundations.',
    },
  },
  {
    number: '04',
    title: {ar: 'المراجعة والاختبار', en: 'Review'},
    description: {
      ar: 'اختبار الموقع على الهواتف والأجهزة المختلفة وتطبيق أي تعديلات مطلوبة قبل الإطلاق.',
      en: 'Testing across phones and screens, refining details, and confirming everything works smoothly.',
    },
  },
  {
    number: '05',
    title: {ar: 'التسليم والدعم', en: 'Deliver & support'},
    description: {
      ar: 'نشر الموقع وتشغيله على النطاق الخاص بك مع متابعة ودعم فني بعد التسليم.',
      en: 'Launching your site smoothly on your domain with follow-up support after delivery.',
    },
  },
];

export const PACKAGES: PackageItem[] = [
  {
    id: 'basic',
    name: {ar: 'الأساسية', en: 'Basic'},
    summary: {
      ar: 'مناسبة للتواجد الرقمي السريع أو صفحة تعريفية احترافية.',
      en: 'Ideal for a clean, focused online presence or single-page showcase.',
    },
    /** Hidden by default — set showPrice to true and add price when ready */
    showPrice: false,
    price: {ar: '', en: ''},
    features: {
      ar: [
        'تصميم متجاوب مع الهاتف وسطح المكتب',
        'صفحة تعريفية متكاملة بأقسام واضحة',
        'ربط مباشر بأزرار واتساب والاتصال',
        'تهيئة أساسية لمحركات البحث (SEO)',
      ],
      en: [
        'Responsive design for mobile and desktop',
        'Complete single-page layout with clear sections',
        'Direct WhatsApp and phone call integration',
        'Essential SEO setup',
      ],
    },
  },
  {
    id: 'professional',
    name: {ar: 'الاحترافية', en: 'Professional'},
    summary: {
      ar: 'الخيار الأنسب للمطاعم والأنشطة التجارية الباحثة عن تجربة متكاملة.',
      en: 'Best suited for restaurants and growing businesses needing full bilingual experiences.',
    },
    recommended: true,
    showPrice: false,
    price: {ar: '', en: ''},
    features: {
      ar: [
        'دعم كامل للغتين العربية والإنجليزية (RTL/LTR)',
        'منيو رقمي مع سلة طلبات عبر واتساب أو صفحات متعددة',
        'سرعة تحميل عالية وتهيئة متقدمة لمحركات البحث',
        'تصميم مخصّص يعكس هوية علامتك التجارية',
      ],
      en: [
        'Full Arabic & English bilingual support (RTL/LTR)',
        'Digital menu with WhatsApp cart or multi-page structure',
        'High performance and advanced SEO metadata',
        'Custom visual identity aligned with your brand',
      ],
    },
  },
  {
    id: 'advanced',
    name: {ar: 'المتقدمة', en: 'Advanced'},
    summary: {
      ar: 'للمشاريع التي تحتاج لوحة تحكم إدارية وتكاملات مخصّصة.',
      en: 'Designed for projects requiring an admin dashboard and custom integrations.',
    },
    showPrice: false,
    price: {ar: '', en: ''},
    features: {
      ar: [
        'كل مميزات الباقة الاحترافية',
        'لوحة تحكم لإدارة المحتوى، الأصناف، والطلبات',
        'ربط قاعدة بيانات أو تكاملات ذكية حسب الحاجة',
        'تجهيز تطبيق ويب قابل للتثبيت (PWA)',
      ],
      en: [
        'Everything included in the Professional package',
        'Admin dashboard for managing content, items, and orders',
        'Database or smart integrations as required',
        'Installable Progressive Web App (PWA) setup',
      ],
    },
  },
];

/**
 * STATS SECTION (Hidden by default)
 * Fill in real, verified numbers and set showStats = true to display this section.
 * Do NOT invent placeholder numbers that look real.
 */
export const SHOW_STATS = false;
export const STATS: StatItem[] = [
  // Example:
  // { value: '5+', label: { ar: 'مشاريع منفّذة', en: 'Projects Delivered' } },
];

/**
 * TESTIMONIALS SECTION (Hidden by default)
 * Add real client testimonials here; the section appears automatically once at least one entry exists.
 */
export const TESTIMONIALS: TestimonialItem[] = [
  // Example:
  // {
  //   id: 'client-1',
  //   clientName: { ar: 'اسم العميل الحقيقي', en: 'Real Client Name' },
  //   business: { ar: 'اسم النشاط', en: 'Business Name' },
  //   quote: { ar: 'رأي العميل الحقيقي...', en: 'Real client quote...' },
  // },
];

export const FAQ_ITEMS: FaqItem[] = [
  {
    id: 'delivery-time',
    question: {
      ar: 'كم يستغرق تنفيذ الموقع؟',
      en: 'How long does it take to build a website?',
    },
    answer: {
      ar: 'تعتمد المدة على حجم المشروع وعدد الصفحات والمميزات المطلوبة. بعد مناقشة الفكرة، أزودك بجدول زمني واضح ومحدد قبل البدء.',
      en: 'Timeline depends on the scope, number of pages, and required features. After discussing your idea, I share a clear delivery schedule before starting.',
    },
  },
  {
    id: 'whats-included',
    question: {
      ar: 'هل تنفّذ مواقع فقط أم أنظمة إدارة (سيستم) أيضاً؟',
      en: 'Do you build only websites or custom systems too?',
    },
    answer: {
      ar: 'أقوم بتنفيذ الاثنين معاً: مواقع إلكترونية ومتاجر، وأي سيستم إدارة متكامل حسب طلبك مثل سيستم عيادات وأطباء، سيستم إدارة طلاب ومدارس، أنظمة مطاعم ومنيو رقمي، مخازن ومبيعات، ولوحات تحكم بصلاحيات فريق.',
      en: 'Both! I build websites and e-commerce stores as well as custom management systems such as clinic & doctor systems, student & school platforms, restaurant menus & POS, inventory, and role-based dashboards.',
    },
  },
  {
    id: 'hosting-domain',
    question: {
      ar: 'هل يشمل العمل الاستضافة والنطاق (الدومين)؟',
      en: 'Are hosting and domain included?',
    },
    answer: {
      ar: 'أساعدك في اختيار وربط النطاق الخاص بك، كما أجهّز الموقع أو السيستم للنشر على استضافة سريعة وموثوقة. تُحدّد تكاليف النطاق المدفوع بشكل مستقل باسمك.',
      en: 'I help configure your custom domain and deploy the site or system to fast, reliable hosting. Any paid domain registration stays registered directly under your name.',
    },
  },
  {
    id: 'support',
    question: {
      ar: 'هل يوجد دعم فني بعد التسليم؟',
      en: 'Is support available after delivery?',
    },
    answer: {
      ar: 'نعم، أقدّم متابعة بعد التسليم للتأكد من عمل الموقع أو السيستم بسلاسة والإجابة عن أي استفسارات أو تعديلات بسيطة، مع إمكانية الاتفاق على تحديثات مستقبلية.',
      en: 'Yes, I provide follow-up support after launch to make sure everything runs smoothly and handle minor fixes, with ongoing updates available anytime.',
    },
  },
  {
    id: 'payment',
    question: {
      ar: 'كيف يتم الطلب والدفع؟',
      en: 'How do ordering and payment work?',
    },
    answer: {
      ar: 'تضغط على زر «اطلب مشروعك المخصص الآن» وتكتب بياناتك وتفاصيل الموقع أو السيستم، وبعد الإرسال يظهر لك زر «التوجه للدفع الآن» بنفس الوسائل المعتمدة (فودافون كاش · اتصالات كاش · إنستاباي) مع إمكانية المتابعة على واتساب.',
      en: 'Click "Request Custom Project", fill in your project or system details, and after submitting you can click "Proceed to Payment" using Vodafone Cash, Etisalat Cash, or InstaPay, or follow up on WhatsApp.',
    },
  },
];

export function buildWhatsAppUrl(message: string): string {
  return `${SITE_CONFIG.contact.whatsappBaseUrl}?text=${encodeURIComponent(message)}`;
}
