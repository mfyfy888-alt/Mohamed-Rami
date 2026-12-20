import React, {useEffect, useState} from 'react';
import {
  Check,
  CheckCircle2,
  Copy,
  CreditCard,
  ShieldCheck,
  Smartphone,
  Wallet,
  X,
} from 'lucide-react';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import type {PaymentMethod} from '../lib/paymentService';
import {WhatsAppIcon} from './SocialIcons';

interface PaymentGuideModalProps {
  onClose: () => void;
}

interface GuideStep {
  title: {ar: string; en: string};
  body: {ar: string; en: string};
}

const GUIDE_DATA: Record<
  PaymentMethod,
  {
    label: {ar: string; en: string};
    badge: {ar: string; en: string};
    subtitle: {ar: string; en: string};
    steps: GuideStep[];
    tip: {ar: string; en: string};
    accentClass: string;
    iconBgClass: string;
  }
> = {
  vodafone_cash: {
    label: {ar: 'فودافون كاش', en: 'Vodafone Cash'},
    badge: {ar: 'الأسرع داخل مصر', en: 'Fastest in Egypt'},
    subtitle: {
      ar: 'ادفع مباشرة من محفظتك الإلكترونية (فودافون كاش أو أي محفظة مصرية) بدون حساب بنكي.',
      en: 'Pay directly from Vodafone Cash or any Egyptian mobile wallet without needing a bank account.',
    },
    steps: [
      {
        title: {ar: 'اختر الباقة واضغط «ادفع واحجز الباقة»', en: 'Choose a package & click Pay & Book'},
        body: {
          ar: 'من قسم الباقات، اضغط زر الدفع في الباقة المناسبة واختر تبويب «فودافون كاش».',
          en: 'From the Packages section, open the payment modal for your chosen package and select Vodafone Cash.',
        },
      },
      {
        title: {ar: 'انسخ رقم المحفظة ونفّذ التحويل', en: 'Copy the wallet number & transfer'},
        body: {
          ar: 'اطلب *9*7*رقم_المحفظة*المبلغ# أو استخدم تطبيق أنا فودافون (Ana Vodafone) لتحويل المبلغ المتفق عليه.',
          en: 'Dial *9*7*Number*Amount# or use the Ana Vodafone app to transfer the agreed amount.',
        },
      },
      {
        title: {
          ar: 'أرفق اسكرين التحويل وأرسل التأكيد',
          en: 'Attach screenshot & submit confirmation',
        },
        body: {
          ar: 'أدخل اسمك، رقم هاتفك، ورقم العملية، ثم أرفق صورة (اسكرين شوت) رسالة التحويل كخطوة إجبارية واضغط «إرسال تأكيد الدفع».',
          en: 'Enter your name, phone number, and transaction ID, attach a screenshot of your transfer receipt (required), and submit.',
        },
      },
      {
        title: {ar: 'تفعيل الباقة لحظياً', en: 'Live package activation'},
        body: {
          ar: 'بمجرد مراجعة التحويل والموافقة عليه، تتحول باقتك تلقائياً إلى حالة «مفعّلة» ويظهر لك زر بدء المشروع عبر واتساب.',
          en: 'Once verified, your package automatically switches to Active in real time with a direct WhatsApp kickoff button.',
        },
      },
    ],
    tip: {
      ar: 'احتفظ بلقطة شاشة (Screenshot) لرسالة تأكيد التحويل حتى يتم التفعيل الكامل.',
      en: 'Keep a screenshot of your transfer SMS receipt until your package is verified and active.',
    },
    accentClass: 'text-red-400',
    iconBgClass: 'border-red-500/30 bg-red-500/10',
  },
  instapay: {
    label: {ar: 'إنستاباي', en: 'InstaPay'},
    badge: {ar: 'تحويل بنكي فوري', en: 'Instant Bank Transfer'},
    subtitle: {
      ar: 'حوّل فوراً على مدار الساعة من حسابك البنكي أو بطاقة ميزة عبر تطبيق InstaPay الرسمي.',
      en: 'Send instant 24/7 transfers directly from your bank account or Meeza card using the official InstaPay app.',
    },
    steps: [
      {
        title: {ar: 'افتح نافذة الدفع واختر «إنستاباي»', en: 'Open checkout & select InstaPay'},
        body: {
          ar: 'اضغط «ادفع واحجز الباقة» في الباقة المطلوبة، ثم اختر طريقة «إنستاباي (InstaPay)».',
          en: 'Click Pay & Book Package on your selected tier and switch to the InstaPay tab.',
        },
      },
      {
        title: {ar: 'انسخ عنوان الدفع (IPA) أو افتح الرابط', en: 'Copy the IPA handle or open the link'},
        body: {
          ar: 'انسخ عنوان الدفع الظاهر (مثل name@instapay) أو اضغط رابط الدفع المباشر لفتح تطبيق InstaPay مباشرة.',
          en: 'Copy the displayed payment address (e.g. name@instapay) or tap the direct link to open InstaPay.',
        },
      },
      {
        title: {
          ar: 'أرفق اسكرين التحويل وسجّل المرجع',
          en: 'Attach screenshot & record reference',
        },
        body: {
          ar: 'بعد إتمام التحويل بنجاح، اكتب اسمك وهاتفك وعنوانك أو الرقم المرجعي، وأرفق صورة إثبات التحويل من التطبيق (إجباري).',
          en: 'After transferring, submit your name, phone, sender IPA or reference number, and attach a screenshot of the receipt (required).',
        },
      },
      {
        title: {ar: 'متابعة التفعيل برقم الطلب', en: 'Track activation via Order ID'},
        body: {
          ar: 'احتفظ برقم الطلب (مثل pay-...) — يمكنك متابعة حالة التفعيل مباشرة من قسم الباقات أو عبر الرابط المرسل لك.',
          en: 'Keep your Order ID (e.g. pay-...) to track live approval status directly in the Packages section or via your tracking link.',
        },
      },
    ],
    tip: {
      ar: 'تحقق دائماً من ظهور اسم المستلم الصحيح داخل تطبيق InstaPay قبل تأكيد الرقم السري (IPN PIN).',
      en: 'Always confirm the recipient name inside the InstaPay app before entering your IPN PIN.',
    },
    accentClass: 'text-[#A78BFA]',
    iconBgClass: 'border-[#A78BFA]/30 bg-[#A78BFA]/10',
  },
  paypal: {
    label: {ar: 'باي بال', en: 'PayPal'},
    badge: {ar: 'للعملاء خارج مصر', en: 'International Clients'},
    subtitle: {
      ar: 'خيار آمن وسهل للعملاء الدوليين للدفع عبر رصيد PayPal أو البطاقات البنكية العالمية.',
      en: 'Secure online payment option for international clients using a PayPal balance or global credit/debit cards.',
    },
    steps: [
      {
        title: {ar: 'اختر «باي بال» داخل نافذة الدفع', en: 'Select PayPal inside checkout'},
        body: {
          ar: 'من قسم الباقات، اضغط «ادفع واحجز الباقة» ثم انتقل إلى تبويب «باي بال (PayPal)».',
          en: 'Open the payment modal from any package and choose the PayPal tab.',
        },
      },
      {
        title: {ar: 'افتح رابط PayPal الرسمي وأتمم الدفع', en: 'Open the official PayPal link & pay'},
        body: {
          ar: 'اضغط «الانتقال للدفع عبر PayPal» لإتمام العملية بأمان على موقع PayPal الرسمي (بالمبلغ المتفق عليه).',
          en: 'Click Pay with PayPal to complete payment securely on the official PayPal site for the agreed amount.',
        },
      },
      {
        title: {
          ar: 'أرسل بيانات العملية مع اسكرين الدفع',
          en: 'Submit Transaction ID & receipt screenshot',
        },
        body: {
          ar: 'ارجع لنافذة الحجز وأدخل اسمك، رقم واتساب، بريد PayPal أو رقم العملية، وأرفق صورة تأكيد الدفع (إجباري).',
          en: 'Return to the checkout modal, enter your name, WhatsApp number, PayPal email or Transaction ID, and attach a payment screenshot (required).',
        },
      },
      {
        title: {ar: 'التأكيد والبدء الفوري', en: 'Confirmation & immediate kickoff'},
        body: {
          ar: 'بمجرد مراجعة وصول الدفعة، تتغير حالة طلبك إلى «مفعّلة» وتصلك رسالة تأكيد على واتساب للبدء في مشروعك.',
          en: 'As soon as payment clears, your package flips to Active and you receive a WhatsApp confirmation to start your project.',
        },
      },
    ],
    tip: {
      ar: 'إن لم يكن رابط PayPal ظاهراً أو كنت تحتاج فاتورة مخصصة، يمكنك طلبه فوراً عبر زر واتساب.',
      en: 'If no PayPal link is listed or you need a custom invoice, request one directly via WhatsApp.',
    },
    accentClass: 'text-[#38BDF8]',
    iconBgClass: 'border-[#38BDF8]/30 bg-[#38BDF8]/10',
  },
};

export const PaymentGuideModal: React.FC<PaymentGuideModalProps> = ({onClose}) => {
  const {lang} = useLanguage();
  const {paymentSettings, buildDynamicWhatsAppUrl} = useSiteData();
  const [activeMethod, setActiveMethod] = useState<PaymentMethod>('vodafone_cash');
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [onClose]);

  const handleCopy = async (text: string, key: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedKey(key);
      window.setTimeout(() => setCopiedKey(null), 2000);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const guide = GUIDE_DATA[activeMethod];
  const methods: PaymentMethod[] = ['vodafone_cash', 'instapay', 'paypal'];

  const activeHandleValue =
    activeMethod === 'vodafone_cash'
      ? paymentSettings.vodafoneNumber
      : activeMethod === 'instapay'
        ? paymentSettings.instapayHandle
        : '';

  const helpWhatsappUrl = buildDynamicWhatsAppUrl(
    lang === 'ar'
      ? 'السلام عليكم، لدي استفسار بخصوص طريقة الدفع للباقات.'
      : 'Hello, I have a question about how package payments work.',
  );

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-guide-title"
      className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/85 p-3 sm:p-6 backdrop-blur-sm"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/60">
        {/* Header */}
        <div className="flex items-start justify-between gap-4 border-b border-[#6366F1]/18 px-6 py-4">
          <div>
            <h2
              id="payment-guide-title"
              className="font-display text-xl font-bold text-[#F1F5F9]"
            >
              {lang === 'ar' ? 'دليل الدفع وتفعيل الباقات' : 'Payment & Activation Guide'}
            </h2>
            <p className="mt-1 text-xs text-[#94A3B8]">
              {lang === 'ar'
                ? 'شرح خطوة بخطوة للدفع عبر فودافون كاش، إنستاباي، وباي بال.'
                : 'Step-by-step instructions for Vodafone Cash, InstaPay, and PayPal.'}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
            className="inline-flex h-9 w-9 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-6 py-5 space-y-6">
          {/* Method tabs */}
          <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-3">
            {methods.map((method) => {
              const item = GUIDE_DATA[method];
              const isSelected = activeMethod === method;
              const Icon =
                method === 'vodafone_cash'
                  ? Smartphone
                  : method === 'instapay'
                    ? Wallet
                    : CreditCard;
              return (
                <button
                  key={method}
                  type="button"
                  onClick={() => setActiveMethod(method)}
                  className={`flex items-center gap-2.5 rounded-xl border px-3.5 py-3 text-start transition-all cursor-pointer ${
                    isSelected
                      ? 'border-[#22D3EE]/70 bg-[#1B2547] text-[#F1F5F9] shadow-md shadow-[#6366F1]/20'
                      : 'border-[#6366F1]/20 bg-[#0B1020] text-[#94A3B8] hover:border-[#6366F1]/50 hover:text-[#E2E8F0]'
                  }`}
                >
                  <span
                    className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border ${item.iconBgClass}`}
                  >
                    <Icon className={`h-4 w-4 ${item.accentClass}`} aria-hidden="true" />
                  </span>
                  <div className="min-w-0">
                    <p className="truncate text-sm font-semibold">{item.label[lang]}</p>
                    <p className="truncate text-[11px] text-[#94A3B8]">{item.badge[lang]}</p>
                  </div>
                </button>
              );
            })}
          </div>

          {/* Selected method overview + live info */}
          <div className="rounded-xl border border-[#6366F1]/20 bg-[#0B1020] p-5 space-y-4">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <h3 className={`text-base font-bold ${guide.accentClass}`}>
                  {guide.label[lang]}
                </h3>
                <p className="mt-1 text-sm leading-relaxed text-[#CBD5E1]">
                  {guide.subtitle[lang]}
                </p>
              </div>
              {activeHandleValue && (
                <div className="flex items-center gap-2 rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3 py-2">
                  <span dir="ltr" className="text-xs font-semibold text-[#F1F5F9]">
                    {activeHandleValue}
                  </span>
                  <button
                    type="button"
                    onClick={() => void handleCopy(activeHandleValue, activeMethod)}
                    className="inline-flex h-7 items-center gap-1 rounded-md border border-[#6366F1]/30 px-2 text-[11px] font-medium text-[#818CF8] hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
                  >
                    {copiedKey === activeMethod ? (
                      <>
                        <Check className="h-3 w-3 text-emerald-400" />
                        <span>{lang === 'ar' ? 'تم' : 'Copied'}</span>
                      </>
                    ) : (
                      <>
                        <Copy className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'نسخ' : 'Copy'}</span>
                      </>
                    )}
                  </button>
                </div>
              )}
            </div>

            {/* Step-by-step instructions */}
            <ol className="space-y-3 pt-1">
              {guide.steps.map((step, idx) => (
                <li
                  key={idx}
                  className="flex items-start gap-3.5 rounded-lg border border-[#6366F1]/12 bg-[#121A33]/75 p-3.5"
                >
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-full brand-gradient-bg text-xs font-bold text-[#F1F5F9] tabular-nums">
                    {idx + 1}
                  </span>
                  <div>
                    <p className="text-sm font-semibold text-[#F1F5F9]">{step.title[lang]}</p>
                    <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">{step.body[lang]}</p>
                  </div>
                </li>
              ))}
            </ol>

            {/* Safety tip */}
            <div className="flex items-start gap-2.5 rounded-lg border border-[#22D3EE]/25 bg-[#22D3EE]/8 px-4 py-3 text-xs text-[#E2E8F0]">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#22D3EE]" aria-hidden="true" />
              <span>{guide.tip[lang]}</span>
            </div>
          </div>

          {/* What happens after submitting */}
          <div className="rounded-xl border border-[#6366F1]/20 bg-[#151E3B]/65 p-5 space-y-3">
            <h4 className="flex items-center gap-2 text-sm font-bold text-[#F1F5F9]">
              <CheckCircle2 className="h-4 w-4 text-emerald-400" aria-hidden="true" />
              <span>
                {lang === 'ar'
                  ? 'ماذا يحدث بعد إرسال تأكيد الدفع؟'
                  : 'What happens after submitting confirmation?'}
              </span>
            </h4>
            <div className="grid grid-cols-1 gap-3 text-xs sm:grid-cols-3">
              <div className="rounded-lg border border-[#6366F1]/15 bg-[#0B1020] p-3">
                <p className="font-semibold text-amber-300">
                  {lang === 'ar' ? '1. قيد المراجعة' : '1. Pending Review'}
                </p>
                <p className="mt-1 leading-relaxed text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'يظهر لك رقم طلب مباشر (Order ID) وتُسجّل العملية لمراجعتها.'
                    : 'You receive a live Order ID and your transfer is logged for review.'}
                </p>
              </div>
              <div className="rounded-lg border border-[#6366F1]/15 bg-[#0B1020] p-3">
                <p className="font-semibold text-emerald-400">
                  {lang === 'ar' ? '2. التأكيد والتفعيل' : '2. Verified & Active'}
                </p>
                <p className="mt-1 leading-relaxed text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'بعد التأكد من وصول المبلغ، تتحول باقتك فوراً لحالة «مفعّلة» على الموقع.'
                    : 'Once payment clears, your package flips live to Active status.'}
                </p>
              </div>
              <div className="rounded-lg border border-[#6366F1]/15 bg-[#0B1020] p-3">
                <p className="font-semibold text-[#22D3EE]">
                  {lang === 'ar' ? '3. بدء التنفيذ' : '3. Project Kickoff'}
                </p>
                <p className="mt-1 leading-relaxed text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'يصلك إشعار عبر واتساب مع رابط المتابعة لبدء تنفيذ مشروعك فوراً.'
                    : 'You get a WhatsApp message with your tracking link to start building.'}
                </p>
              </div>
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#6366F1]/18 px-6 py-4">
          <a
            href={helpWhatsappUrl}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex h-10 items-center gap-2 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
          >
            <WhatsAppIcon className="h-4 w-4" />
            <span>
              {lang === 'ar' ? 'لديك سؤال؟ تواصل واتساب' : 'Questions? Chat on WhatsApp'}
            </span>
          </a>
          <button
            type="button"
            onClick={onClose}
            className="inline-flex h-10 items-center justify-center rounded-lg border border-[#6366F1]/35 bg-[#1B2547] px-5 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer"
          >
            {lang === 'ar' ? 'فهمت، إغلاق' : 'Got it, Close'}
          </button>
        </div>
      </div>
    </div>
  );
};
