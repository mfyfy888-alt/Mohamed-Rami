import React, {useCallback, useEffect, useState} from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Info,
  Loader2,
  MessageSquare,
  PowerOff,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Send,
  Smartphone,
} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {
  DEFAULT_WHATSAPP_SETTINGS,
  TEMPLATE_VARIABLES,
  connectWhatsAppGateway,
  disconnectWhatsAppGateway,
  fetchWhatsAppGatewayStatus,
  fetchWhatsAppSettingsAdmin,
  renderWhatsAppTemplate,
  saveWhatsAppSettingsAdmin,
  sendWhatsAppBackgroundMessage,
  type WhatsAppGatewaySnapshot,
  type WhatsAppSettingsDoc,
  type WhatsAppTemplateKey,
} from '../../lib/whatsappService';

const TEMPLATE_META: Array<{
  key: WhatsAppTemplateKey;
  field: keyof Pick<
    WhatsAppSettingsDoc,
    'verifiedTemplate' | 'completedTemplate' | 'rejectedTemplate' | 'followUpTemplate'
  >;
  title: {ar: string; en: string};
  desc: {ar: string; en: string};
}> = [
  {
    key: 'verified',
    field: 'verifiedTemplate',
    title: {ar: 'رسالة تفعيل الباقة (تلقائية)', en: 'Package Activated Template (Auto)'},
    desc: {
      ar: 'تُرسل للعميل تلقائياً عند الضغط على «تأكيد وتفعيل».',
      en: 'Sent automatically when you click Verify & Activate.',
    },
  },
  {
    key: 'completed',
    field: 'completedTemplate',
    title: {ar: 'رسالة إنهاء المشروع وإلغاء التفعيل (تلقائية)', en: 'Completed & Deactivated Template (Auto)'},
    desc: {
      ar: 'تُرسل للعميل تلقائياً عند الضغط على «إلغاء التفعيل (تم التنفيذ)».',
      en: 'Sent automatically when you click Deactivate (Completed).',
    },
  },
  {
    key: 'rejected',
    field: 'rejectedTemplate',
    title: {ar: 'رسالة رفض / مراجعة التحويل (تلقائية)', en: 'Transfer Rejected Template (Auto)'},
    desc: {
      ar: 'تُرسل للعميل تلقائياً عند الضغط على «رفض».',
      en: 'Sent automatically when you click Reject.',
    },
  },
  {
    key: 'followUp',
    field: 'followUpTemplate',
    title: {ar: 'رسالة متابعة سريعة (يدوية)', en: 'Quick Follow-Up Template (Manual)'},
    desc: {
      ar: 'متاحة ضمن قائمة «إرسال قالب جاهز» بجانب كل طلب.',
      en: 'Available in the Send Template picker on each payment request.',
    },
  },
];

export const WhatsAppAdminTab: React.FC = () => {
  const {lang} = useLanguage();

  // Gateway state
  const [gateway, setGateway] = useState<WhatsAppGatewaySnapshot>({
    status: 'disconnected',
    qrDataUrl: null,
    phone: null,
    displayName: null,
    lastError: null,
  });
  const [gatewayBusy, setGatewayBusy] = useState(false);

  // Test send state
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState(
    lang === 'ar'
      ? 'رسالة اختبار من لوحة التحكم — ربط واتساب يعمل بنجاح!'
      : 'Test message from Admin Dashboard — WhatsApp gateway is connected!',
  );
  const [sendingTest, setSendingTest] = useState(false);

  // Templates state
  const [templates, setTemplates] = useState<Omit<WhatsAppSettingsDoc, 'updatedAt'>>({
    autoSendOnStatusChange: DEFAULT_WHATSAPP_SETTINGS.autoSendOnStatusChange,
    verifiedTemplate: DEFAULT_WHATSAPP_SETTINGS.verifiedTemplate,
    completedTemplate: DEFAULT_WHATSAPP_SETTINGS.completedTemplate,
    rejectedTemplate: DEFAULT_WHATSAPP_SETTINGS.rejectedTemplate,
    followUpTemplate: DEFAULT_WHATSAPP_SETTINGS.followUpTemplate,
  });
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [savingTemplates, setSavingTemplates] = useState(false);

  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const refreshGateway = useCallback(async () => {
    const snap = await fetchWhatsAppGatewayStatus();
    setGateway(snap);
  }, []);

  useEffect(() => {
    void refreshGateway();
  }, [refreshGateway]);

  // Poll faster while connecting or waiting for QR scan
  useEffect(() => {
    const intervalMs =
      gateway.status === 'connecting' || gateway.status === 'qr' ? 2500 : 12_000;
    const timer = window.setInterval(() => {
      void refreshGateway();
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [gateway.status, refreshGateway]);

  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoadingTemplates(true);
      try {
        const docData = await fetchWhatsAppSettingsAdmin();
        if (!active) return;
        setTemplates({
          autoSendOnStatusChange: docData.autoSendOnStatusChange,
          verifiedTemplate: docData.verifiedTemplate,
          completedTemplate: docData.completedTemplate,
          rejectedTemplate: docData.rejectedTemplate,
          followUpTemplate: docData.followUpTemplate,
        });
      } catch {
        // Keep defaults if Firestore doc is not created yet
      } finally {
        if (active) setLoadingTemplates(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, []);

  const handleConnect = async (fresh = false) => {
    setGatewayBusy(true);
    setFeedback(null);
    try {
      const snap = await connectWhatsAppGateway(fresh);
      setGateway(snap);
      if (snap.status === 'unavailable') {
        setFeedback({
          type: 'error',
          text:
            lang === 'ar'
              ? 'خادم واتساب الخلفي غير متاح حالياً في بيئة الاستضافة هذه. تأكد من تشغيل الخادم، ويمكنك دائماً استخدام الإرسال السريع بضغطة زر.'
              : 'The background WhatsApp server is unavailable on this host. You can still use one-click WhatsApp sending.',
        });
      }
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر بدء اتصال واتساب حالياً.'
            : 'Could not start WhatsApp connection right now.',
      });
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleDisconnect = async () => {
    setGatewayBusy(true);
    setFeedback(null);
    try {
      const snap = await disconnectWhatsAppGateway();
      setGateway(snap);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم قطع الاتصال وحذف جلسة واتساب بنجاح.'
            : 'WhatsApp disconnected and session cleared.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر قطع الاتصال.'
            : 'Failed to disconnect WhatsApp.',
      });
    } finally {
      setGatewayBusy(false);
    }
  };

  const handleSendTest = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!testPhone.trim() || !testMessage.trim()) return;
    setSendingTest(true);
    setFeedback(null);
    const res = await sendWhatsAppBackgroundMessage(testPhone, testMessage);
    setSendingTest(false);
    if (res.ok) {
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم إرسال رسالة الاختبار في الخلفية بنجاح!'
            : 'Test message sent in the background!',
      });
    } else {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? `تعذر الإرسال: ${res.error || 'تأكد من الاتصال بالباركود وصحة الرقم.'}`
            : `Failed to send: ${res.error || 'Verify connection and phone number.'}`,
      });
    }
  };

  const handleSaveTemplates = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingTemplates(true);
    setFeedback(null);
    try {
      await saveWhatsAppSettingsAdmin(templates);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم حفظ قوالب رسائل واتساب بنجاح.'
            : 'WhatsApp message templates saved successfully.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر حفظ القوالب. تأكد من صلاحيات الحساب وعدم ترك أي قالب فارغاً.'
            : 'Could not save templates. Verify permissions and make sure no template is empty.',
      });
    } finally {
      setSavingTemplates(false);
    }
  };

  const handleResetDefaults = () => {
    setTemplates({
      autoSendOnStatusChange: DEFAULT_WHATSAPP_SETTINGS.autoSendOnStatusChange,
      verifiedTemplate: DEFAULT_WHATSAPP_SETTINGS.verifiedTemplate,
      completedTemplate: DEFAULT_WHATSAPP_SETTINGS.completedTemplate,
      rejectedTemplate: DEFAULT_WHATSAPP_SETTINGS.rejectedTemplate,
      followUpTemplate: DEFAULT_WHATSAPP_SETTINGS.followUpTemplate,
    });
  };

  const statusBadge = (() => {
    switch (gateway.status) {
      case 'connected':
        return {
          text: lang === 'ar' ? 'متصل وجاهز للإرسال التلقائي' : 'Connected & Ready',
          classes: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
        };
      case 'qr':
        return {
          text: lang === 'ar' ? 'بانتظار مسح الباركود' : 'Scan QR Code',
          classes: 'border-[#22D3EE]/50 bg-[#22D3EE]/12 text-[#22D3EE]',
        };
      case 'connecting':
        return {
          text: lang === 'ar' ? 'جارٍ الاتصال...' : 'Connecting...',
          classes: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
        };
      case 'unavailable':
        return {
          text: lang === 'ar' ? 'الخادم الخلفي غير متصل' : 'Server Unavailable',
          classes: 'border-slate-500/40 bg-slate-500/12 text-slate-300',
        };
      case 'error':
        return {
          text: lang === 'ar' ? 'تعذر الاتصال' : 'Connection Error',
          classes: 'border-red-500/40 bg-red-500/12 text-red-300',
        };
      default:
        return {
          text: lang === 'ar' ? 'غير متصل' : 'Disconnected',
          classes: 'border-[#6366F1]/30 bg-[#1B2547] text-[#CBD5E1]',
        };
    }
  })();

  const fieldClass =
    'w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none';

  const sampleReq = {
    id: 'pay-sample123',
    clientName: lang === 'ar' ? 'أحمد محمد' : 'Ahmed Mohamed',
    packageName: {ar: 'باقة المطاعم', en: 'Restaurant Package'},
    amount: lang === 'ar' ? '5000 ج.م' : '5000 EGP',
    method: 'vodafone_cash' as const,
  };

  return (
    <div className="space-y-6">
      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-start gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-[#E2E8F0]'
              : 'border-red-500/40 bg-red-950/30 text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* QR Pairing Card */}
      <div className="theme-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#25D366]/35 bg-[#25D366]/10 text-[#25D366]">
              <QrCode className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#F1F5F9]">
                {lang === 'ar'
                  ? 'ربط واتساب عبر الباركود (الإرسال في الخلفية)'
                  : 'Connect WhatsApp via QR Code (Background Send)'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                {lang === 'ar'
                  ? 'امسح الباركود من هاتفك (واتساب ← الأجهزة المرتبطة ← ربط جهاز) لتُرسل رسائل التفعيل وإلغاء التفعيل تلقائياً بدون فتح واتساب.'
                  : 'Scan the QR code from your phone (WhatsApp -> Linked Devices -> Link a Device) to send messages automatically in the background.'}
              </p>
            </div>
          </div>

          <span className={`inline-flex items-center rounded-md border px-3 py-1 text-xs font-semibold ${statusBadge.classes}`}>
            {statusBadge.text}
          </span>
        </div>

        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
          {/* QR Box */}
          <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-[#6366F1]/25 bg-[#0B1020] p-6 min-h-[260px]">
            {gateway.status === 'connected' ? (
              <div className="text-center space-y-2.5">
                <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                  <Smartphone className="h-7 w-7" />
                </div>
                <p className="text-sm font-bold text-[#F1F5F9]">
                  {lang === 'ar' ? 'واتساب متصل الآن' : 'WhatsApp Connected'}
                </p>
                {gateway.displayName && (
                  <p className="text-xs text-[#CBD5E1]">{gateway.displayName}</p>
                )}
                {gateway.phone && (
                  <p dir="ltr" className="font-mono text-sm font-semibold text-[#22D3EE]">
                    +{gateway.phone}
                  </p>
                )}
              </div>
            ) : gateway.status === 'qr' && gateway.qrDataUrl ? (
              <div className="text-center space-y-3">
                <div className="mx-auto inline-block rounded-xl bg-white p-2.5 shadow-lg">
                  <img
                    src={gateway.qrDataUrl}
                    alt={lang === 'ar' ? 'باركود ربط واتساب' : 'WhatsApp pairing QR code'}
                    className="h-52 w-52 object-contain"
                  />
                </div>
                <p className="text-xs text-[#22D3EE] font-medium">
                  {lang === 'ar'
                    ? 'افتح واتساب ← الأجهزة المرتبطة ← ربط جهاز'
                    : 'Open WhatsApp -> Linked Devices -> Link a Device'}
                </p>
              </div>
            ) : gateway.status === 'connecting' ? (
              <div className="text-center space-y-3">
                <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#22D3EE]" />
                <p className="text-xs text-[#CBD5E1]">
                  {lang === 'ar'
                    ? 'جارٍ الاتصال وتوليد باركود الربط...'
                    : 'Connecting and generating QR code...'}
                </p>
              </div>
            ) : (
              <div className="text-center space-y-3">
                <QrCode className="mx-auto h-12 w-12 text-[#475569]" />
                <p className="text-xs text-[#94A3B8] max-w-xs leading-relaxed">
                  {lang === 'ar'
                    ? 'اضغط على زر «توليد باركود الاتصال» لبدء ربط رقمك.'
                    : 'Click Generate QR Code to link your WhatsApp number.'}
                </p>
              </div>
            )}
          </div>

          {/* Controls & Info */}
          <div className="lg:col-span-7 space-y-4">
            {gateway.lastError && (
              <div className="flex items-start gap-2 rounded-xl border border-red-500/35 bg-red-950/25 px-3.5 py-2.5 text-xs text-red-300">
                <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" />
                <span>{gateway.lastError}</span>
              </div>
            )}

            <div className="flex flex-wrap gap-2.5">
              {gateway.status !== 'connected' && (
                <button
                  type="button"
                  disabled={gatewayBusy}
                  onClick={() => void handleConnect(true)}
                  className="inline-flex h-10 items-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
                >
                  {gatewayBusy ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <QrCode className="h-4 w-4" />
                  )}
                  <span>
                    {gateway.status === 'qr'
                      ? lang === 'ar'
                        ? 'تحديث الباركود'
                        : 'Refresh QR Code'
                      : lang === 'ar'
                        ? 'توليد باركود الاتصال'
                        : 'Generate QR Code'}
                  </span>
                </button>
              )}

              <button
                type="button"
                disabled={gatewayBusy}
                onClick={() => void refreshGateway()}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#1B2547] px-4 text-xs font-medium text-[#CBD5E1] hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
              >
                <RefreshCw className="h-3.5 w-3.5" />
                <span>{lang === 'ar' ? 'تحديث الحالة' : 'Refresh'}</span>
              </button>

              {(gateway.status === 'connected' || gateway.status === 'qr' || gateway.hasSavedSession) && (
                <button
                  type="button"
                  disabled={gatewayBusy}
                  onClick={() => void handleDisconnect()}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-red-500/35 bg-red-950/30 px-4 text-xs font-medium text-red-300 hover:bg-red-950/50 cursor-pointer"
                >
                  <PowerOff className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'إلغاء الربط' : 'Disconnect'}</span>
                </button>
              )}
            </div>

            <div className="flex items-start gap-2.5 rounded-xl border border-[#22D3EE]/20 bg-[#22D3EE]/6 px-4 py-3 text-xs leading-relaxed text-[#CBD5E1]">
              <Info className="mt-0.5 h-4 w-4 shrink-0 text-[#22D3EE]" />
              <span>
                {lang === 'ar'
                  ? 'يعمل الإرسال في الخلفية طالما خادم التطبيق يعمل. في حال كان الخادم متوقفاً أو الاستضافة ملفات ثابتة فقط، سيظهر لك تلقائياً زر إرسال سريع بنفس القالب الجاهز عبر واتساب. تنبيه: ربط واتساب بالباركود يتم عبر جلسة ويب غير رسمية، فحافظ على معدل إرسال طبيعي.'
                  : 'Background sending works while the Node server is running. On static-only hosts or when disconnected, actions smoothly fall back to one-click WhatsApp sending using your exact template. Note: QR linking uses an unofficial web session, so avoid bulk messaging.'}
              </span>
            </div>

            {/* Quick Test Message */}
            {gateway.status === 'connected' && (
              <form
                onSubmit={handleSendTest}
                className="rounded-xl border border-[#6366F1]/20 bg-[#0B1020] p-4 space-y-3"
              >
                <p className="text-xs font-semibold text-[#F1F5F9]">
                  {lang === 'ar' ? 'تجربة الإرسال في الخلفية:' : 'Test Background Send:'}
                </p>
                <div className="flex flex-col gap-2.5 sm:flex-row">
                  <input
                    type="tel"
                    dir="ltr"
                    value={testPhone}
                    onChange={(e) => setTestPhone(e.target.value)}
                    placeholder="01XXXXXXXXX"
                    className={`${fieldClass} sm:max-w-[190px]`}
                  />
                  <input
                    type="text"
                    value={testMessage}
                    onChange={(e) => setTestMessage(e.target.value)}
                    className={`${fieldClass} flex-1`}
                  />
                  <button
                    type="submit"
                    disabled={sendingTest || !testPhone.trim()}
                    className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white disabled:opacity-50 cursor-pointer"
                  >
                    {sendingTest ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>{lang === 'ar' ? 'إرسال تجربة' : 'Send Test'}</span>
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      </div>

      {/* Message Templates Form */}
      <form onSubmit={handleSaveTemplates} className="space-y-5">
        <div className="theme-card rounded-2xl p-6 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4">
            <div className="flex items-center gap-2.5">
              <MessageSquare className="h-5 w-5 text-[#22D3EE]" />
              <h3 className="text-lg font-bold text-[#F1F5F9]">
                {lang === 'ar' ? 'قوالب رسائل واتساب الجاهزة' : 'Ready-Made WhatsApp Templates'}
              </h3>
            </div>
            <label className="inline-flex items-center gap-2.5 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2 text-xs text-[#E2E8F0] cursor-pointer">
              <input
                type="checkbox"
                checked={templates.autoSendOnStatusChange}
                onChange={(e) =>
                  setTemplates({...templates, autoSendOnStatusChange: e.target.checked})
                }
                className="h-4 w-4 accent-[#6366F1]"
              />
              <span>
                {lang === 'ar'
                  ? 'إرسال تلقائي عند التفعيل أو إلغاء التفعيل أو الرفض'
                  : 'Auto-send on Activate, Deactivate, or Reject'}
              </span>
            </label>
          </div>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]">
            <span>{lang === 'ar' ? 'المتغيرات المتاحة داخل القوالب:' : 'Available placeholders:'}</span>
            {TEMPLATE_VARIABLES.map((v) => (
              <code
                key={v}
                dir="ltr"
                className="rounded border border-[#6366F1]/25 bg-[#0B1020] px-2 py-0.5 font-mono text-[#22D3EE]"
              >
                {v}
              </code>
            ))}
          </div>
        </div>

        {loadingTemplates ? (
          <div className="flex justify-center py-12">
            <Loader2 className="h-6 w-6 animate-spin text-[#6366F1]" />
          </div>
        ) : (
          <div className="space-y-4">
            {TEMPLATE_META.map((item) => {
              const pair = templates[item.field];
              const previewText = renderWhatsAppTemplate(pair[lang], sampleReq, lang);
              return (
                <div key={item.key} className="theme-card rounded-2xl p-5 space-y-4">
                  <div>
                    <h4 className="text-sm font-bold text-[#F1F5F9]">{item.title[lang]}</h4>
                    <p className="mt-0.5 text-xs text-[#94A3B8]">{item.desc[lang]}</p>
                  </div>
                  <div className="grid grid-cols-1 gap-4 md:grid-cols-2">
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar' ? 'النص العربي' : 'Arabic Message'}
                      </label>
                      <textarea
                        rows={4}
                        dir="rtl"
                        maxLength={1500}
                        value={pair.ar}
                        onChange={(e) =>
                          setTemplates({
                            ...templates,
                            [item.field]: {...pair, ar: e.target.value},
                          })
                        }
                        className={fieldClass}
                      />
                    </div>
                    <div>
                      <label className="mb-1 block text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar' ? 'النص الإنجليزي' : 'English Message'}
                      </label>
                      <textarea
                        rows={4}
                        dir="ltr"
                        maxLength={1500}
                        value={pair.en}
                        onChange={(e) =>
                          setTemplates({
                            ...templates,
                            [item.field]: {...pair, en: e.target.value},
                          })
                        }
                        className={fieldClass}
                      />
                    </div>
                  </div>
                  <div className="rounded-xl border border-[#6366F1]/15 bg-[#0B1020] p-3">
                    <p className="mb-1 text-[11px] font-semibold text-[#818CF8]">
                      {lang === 'ar' ? 'معاينة شكل الرسالة للعميل:' : 'Sample preview:'}
                    </p>
                    <p className="whitespace-pre-line text-xs leading-relaxed text-[#CBD5E1]">
                      {previewText}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}

        <div className="flex flex-wrap items-center justify-between gap-3">
          <button
            type="button"
            onClick={handleResetDefaults}
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 px-4 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'استعادة القوالب الافتراضية' : 'Reset Defaults'}</span>
          </button>

          <button
            type="submit"
            disabled={savingTemplates}
            className="inline-flex h-11 items-center gap-2 rounded-lg brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
          >
            {savingTemplates ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Save className="h-4 w-4" />
            )}
            <span>{lang === 'ar' ? 'حفظ القوالب' : 'Save Templates'}</span>
          </button>
        </div>
      </form>
    </div>
  );
};
