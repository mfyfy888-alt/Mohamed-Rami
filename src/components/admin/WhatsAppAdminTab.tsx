import React, {useCallback, useEffect, useMemo, useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  Copy,
  History,
  Loader2,
  MessageSquare,
  Pause,
  Play,
  PowerOff,
  QrCode,
  RefreshCw,
  RotateCcw,
  Save,
  Search,
  Send,
  ShieldCheck,
  Smartphone,
  Square,
  Trash2,
  Users,
} from 'lucide-react';
import {useLanguage} from '../../context/LanguageContext';
import {fetchPaymentRequestsAdmin, type PaymentRequestDoc} from '../../lib/paymentService';
import {
  DEFAULT_WHATSAPP_SETTINGS,
  EMPTY_BULK,
  TEMPLATE_VARIABLES,
  buildWhatsAppUrl,
  cancelBulkCampaign,
  clearWhatsAppLogs,
  connectWhatsAppGateway,
  disconnectWhatsAppGateway,
  fetchBulkCampaignStatus,
  fetchWhatsAppGatewayStatus,
  fetchWhatsAppLogs,
  fetchWhatsAppSettingsAdmin,
  getWhatsAppGatewayBaseUrl,
  normalizeWaPhone,
  pauseBulkCampaign,
  pingWhatsAppGateway,
  renderWhatsAppTemplate,
  resumeBulkCampaign,
  retryFailedWhatsAppLogs,
  saveWhatsAppSettingsAdmin,
  sendWhatsAppBackgroundMessage,
  setWhatsAppGatewayBaseUrl,
  startBulkCampaign,
  type BulkCampaignSnapshot,
  type BulkRecipientInput,
  type LogEntryStatus,
  type MessageLogEntry,
  type WhatsAppGatewaySnapshot,
  type WhatsAppSettingsDoc,
  type WhatsAppTemplateKey,
} from '../../lib/whatsappService';
import {WhatsAppIcon} from '../SocialIcons';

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
    title: {ar: 'رسالة تفعيل الباقة', en: 'Package Activated Template'},
    desc: {
      ar: 'تُرسل للعميل تلقائياً عند الضغط على «تأكيد وتفعيل».',
      en: 'Sent automatically when clicking Verify & Activate.',
    },
  },
  {
    key: 'completed',
    field: 'completedTemplate',
    title: {ar: 'رسالة إنهاء المشروع وإلغاء التفعيل', en: 'Completed & Deactivated Template'},
    desc: {
      ar: 'تُرسل للعميل تلقائياً عند الضغط على «إلغاء التفعيل (تم التنفيذ)».',
      en: 'Sent automatically when clicking Deactivate (Completed).',
    },
  },
  {
    key: 'rejected',
    field: 'rejectedTemplate',
    title: {ar: 'رسالة رفض / مراجعة التحويل', en: 'Transfer Rejected Template'},
    desc: {
      ar: 'تُرسل للعميل تلقائياً عند الضغط على «رفض».',
      en: 'Sent automatically when clicking Reject.',
    },
  },
  {
    key: 'followUp',
    field: 'followUpTemplate',
    title: {ar: 'رسالة متابعة سريعة', en: 'Quick Follow-Up Template'},
    desc: {
      ar: 'متاحة ضمن الإرسال الجماعي وزر «قالب جاهز» بجانب كل طلب.',
      en: 'Available in Bulk Messaging and on each payment request.',
    },
  },
];

const STOP_REASON_LABELS: Record<string, {ar: string; en: string}> = {
  connection_replaced: {
    ar: 'تم فتح الجلسة من متصفح آخر (440)',
    en: 'Opened in another browser (440)',
  },
  bad_session: {
    ar: 'تلف ملف الجلسة (500)',
    en: 'Corrupted session (500)',
  },
  certificate_expired: {
    ar: 'عدم تطابق تاريخ النظام / الشهادة',
    en: 'System clock / certificate expired',
  },
  logged_out: {
    ar: 'تسجيل خروج من الهاتف (401)',
    en: 'Logged out from phone (401)',
  },
  max_retries: {
    ar: 'توقف بعد 4 محاولات إعادة اتصال',
    en: 'Stopped after 4 retry attempts',
  },
};

export const WhatsAppAdminTab: React.FC = () => {
  const {lang} = useLanguage();
  const [showBulkSection, setShowBulkSection] = useState(false);
  const [showLogsSection, setShowLogsSection] = useState(false);
  const [showAdvancedQr, setShowAdvancedQr] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  // Quick 1-click wa.me sender (always works 24/7 on Cloudflare Pages without a server)
  const [quickPhone, setQuickPhone] = useState('');
  const [quickTemplateKey, setQuickTemplateKey] = useState<WhatsAppTemplateKey | 'custom'>('followUp');
  const [quickMessage, setQuickMessage] = useState(DEFAULT_WHATSAPP_SETTINGS.followUpTemplate[lang]);
  const [quickSelectedReq, setQuickSelectedReq] = useState<PaymentRequestDoc | null>(null);
  const [quickClients, setQuickClients] = useState<PaymentRequestDoc[]>([]);
  const [loadingQuickClients, setLoadingQuickClients] = useState(false);
  const [showClientPicker, setShowClientPicker] = useState(false);
  const [copiedQuickMessage, setCopiedQuickMessage] = useState(false);

  // Gateway state
  const [gateway, setGateway] = useState<WhatsAppGatewaySnapshot>({
    status: 'disconnected',
    qrDataUrl: null,
    phone: null,
    displayName: null,
    savedPhone: null,
    savedDisplayName: null,
    savedConnectedAt: null,
    reconnectAttempts: 0,
    maxReconnectAttempts: 4,
    stopReason: null,
    lastError: null,
    hasSavedSession: false,
  });
  const [gatewayBusy, setGatewayBusy] = useState(false);
  const [gatewayUrlInput, setGatewayUrlInput] = useState(() => getWhatsAppGatewayBaseUrl());
  const [testingGatewayUrl, setTestingGatewayUrl] = useState(false);
  const [showGatewayUrlConfig, setShowGatewayUrlConfig] = useState(false);
  const [systemPhoneInput, setSystemPhoneInput] = useState('');
  const [savingSystemPhone, setSavingSystemPhone] = useState(false);

  // Single test message
  const [testPhone, setTestPhone] = useState('');
  const [testMessage, setTestMessage] = useState(
    lang === 'ar'
      ? 'رسالة اختبار من لوحة التحكم — ربط واتساب التلقائي يعمل بنجاح!'
      : 'Test message from Admin Dashboard — automated WhatsApp is connected!',
  );
  const [sendingTest, setSendingTest] = useState(false);

  // Templates state
  const [templates, setTemplates] = useState<Omit<WhatsAppSettingsDoc, 'updatedAt'>>({
    systemPhone: '',
    autoSendOnStatusChange: DEFAULT_WHATSAPP_SETTINGS.autoSendOnStatusChange,
    verifiedTemplate: DEFAULT_WHATSAPP_SETTINGS.verifiedTemplate,
    completedTemplate: DEFAULT_WHATSAPP_SETTINGS.completedTemplate,
    rejectedTemplate: DEFAULT_WHATSAPP_SETTINGS.rejectedTemplate,
    followUpTemplate: DEFAULT_WHATSAPP_SETTINGS.followUpTemplate,
  });
  const [loadingTemplates, setLoadingTemplates] = useState(true);
  const [savingTemplates, setSavingTemplates] = useState(false);
  const [copiedVar, setCopiedVar] = useState<string | null>(null);

  // Bulk campaign state
  const [bulk, setBulk] = useState<BulkCampaignSnapshot>(EMPTY_BULK);
  const [bulkBusy, setBulkBusy] = useState(false);
  const [bulkTemplateKey, setBulkTemplateKey] = useState<WhatsAppTemplateKey>('followUp');
  const [bulkMessage, setBulkMessage] = useState(DEFAULT_WHATSAPP_SETTINGS.followUpTemplate[lang]);
  const [bulkRecipientsText, setBulkRecipientsText] = useState('');
  const [bulkDelaySec, setBulkDelaySec] = useState(3);
  const [importingClients, setImportingClients] = useState(false);

  // Logs state
  const [logs, setLogs] = useState<MessageLogEntry[]>([]);
  const [logCounts, setLogCounts] = useState({total: 0, sent: 0, failed: 0, cancelled: 0});
  const [logFilter, setLogFilter] = useState<'all' | LogEntryStatus>('all');
  const [logSearch, setLogSearch] = useState('');
  const [loadingLogs, setLoadingLogs] = useState(false);
  const [confirmClearLogs, setConfirmClearLogs] = useState(false);

  const refreshGateway = useCallback(async () => {
    const snap = await fetchWhatsAppGatewayStatus();
    setGateway(snap);
  }, []);

  const handleSaveGatewayUrl = async () => {
    const trimmed = gatewayUrlInput.trim();
    if (!trimmed) {
      setWhatsAppGatewayBaseUrl('');
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تمت العودة للرابط الافتراضي للخادم.' : 'Reset to default server origin.',
      });
      await refreshGateway();
      return;
    }
    setTestingGatewayUrl(true);
    setFeedback(null);
    const saved = setWhatsAppGatewayBaseUrl(trimmed);
    if (!saved.ok) {
      setTestingGatewayUrl(false);
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'الرابط غير صالح. استخدم رابطاً يبدأ بـ https:// (مثال: https://your-server.run.app).'
            : 'Invalid URL. Use an https:// origin URL (e.g. https://your-server.run.app).',
      });
      return;
    }
    const reachable = await pingWhatsAppGateway(saved.url);
    setTestingGatewayUrl(false);
    if (!reachable) {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تم حفظ الرابط لكن تعذر الوصول إلى /api/whatsapp/ping عليه. تأكد أن الخادم يعمل ويسمح باتصال CORS.'
            : 'URL saved, but /api/whatsapp/ping did not respond. Verify the server is running and allows CORS.',
      });
      await refreshGateway();
      return;
    }
    setGatewayUrlInput(saved.url);
    setShowGatewayUrlConfig(false);
    setFeedback({
      type: 'success',
      text:
        lang === 'ar'
          ? 'تم الربط بخادم واتساب بنجاح!'
          : 'Connected to WhatsApp gateway server successfully!',
    });
    await refreshGateway();
  };

  const refreshBulk = useCallback(async () => {
    const snap = await fetchBulkCampaignStatus();
    if (snap) setBulk(snap);
  }, []);

  const refreshLogs = useCallback(async () => {
    setLoadingLogs(true);
    const res = await fetchWhatsAppLogs();
    if (res.ok) {
      setLogs(res.logs);
      setLogCounts(res.counts);
    }
    setLoadingLogs(false);
  }, []);

  // Initial loads
  useEffect(() => {
    void refreshGateway();
    void refreshBulk();
    void refreshLogs();
  }, [refreshGateway, refreshBulk, refreshLogs]);

  // Adaptive polling for live QR, reconnect counter, and bulk progress bar (skips polling when unavailable)
  useEffect(() => {
    if (gateway.status === 'unavailable' && !showAdvancedQr) return;
    const fast =
      gateway.status === 'connecting' ||
      gateway.status === 'qr' ||
      bulk.state === 'running';
    const intervalMs = fast ? 2000 : 10_000;
    const timer = window.setInterval(() => {
      if (gateway.status !== 'unavailable') {
        void refreshGateway();
        void refreshBulk();
        if (bulk.state === 'running' || showLogsSection) {
          void refreshLogs();
        }
      }
    }, intervalMs);
    return () => window.clearInterval(timer);
  }, [gateway.status, bulk.state, showLogsSection, showAdvancedQr, refreshGateway, refreshBulk, refreshLogs]);

  const handleLoadQuickClients = async () => {
    const nextOpen = !showClientPicker;
    setShowClientPicker(nextOpen);
    if (!nextOpen || quickClients.length > 0) return;
    setLoadingQuickClients(true);
    try {
      const list = await fetchPaymentRequestsAdmin();
      setQuickClients(list);
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تحميل العملاء حالياً.' : 'Could not load clients.',
      });
    } finally {
      setLoadingQuickClients(false);
    }
  };

  const applyQuickTemplate = (
    key: WhatsAppTemplateKey | 'custom',
    reqOverride?: PaymentRequestDoc | null,
  ) => {
    setQuickTemplateKey(key);
    const req = reqOverride !== undefined ? reqOverride : quickSelectedReq;
    if (key === 'custom') {
      if (!quickMessage.trim()) setQuickMessage('');
      return;
    }
    const rawTpl =
      key === 'verified'
        ? templates.verifiedTemplate[lang]
        : key === 'completed'
          ? templates.completedTemplate[lang]
          : key === 'rejected'
            ? templates.rejectedTemplate[lang]
            : templates.followUpTemplate[lang];
    if (req) {
      setQuickMessage(renderWhatsAppTemplate(rawTpl, req, lang));
    } else {
      setQuickMessage(
        rawTpl
          .replaceAll('{clientName}', lang === 'ar' ? 'أهلاً بحضرتك' : 'there')
          .replaceAll('{trackingUrl}', typeof window !== 'undefined' ? `${window.location.origin}/#packages` : '')
          .trim(),
      );
    }
  };

  const handleSelectQuickClient = (req: PaymentRequestDoc) => {
    setQuickSelectedReq(req);
    setQuickPhone(req.clientPhone || '');
    const key: WhatsAppTemplateKey =
      req.status === 'verified' || req.status === 'completed' || req.status === 'rejected'
        ? req.status
        : 'followUp';
    applyQuickTemplate(key, req);
    setShowClientPicker(false);
  };

  const handleCopyQuickMessage = async () => {
    if (!quickMessage.trim()) return;
    try {
      await navigator.clipboard.writeText(quickMessage);
      setCopiedQuickMessage(true);
      window.setTimeout(() => setCopiedQuickMessage(false), 1800);
    } catch {
      // Ignore
    }
  };

  // Load saved templates from Firestore
  useEffect(() => {
    let active = true;
    const load = async () => {
      setLoadingTemplates(true);
      try {
        const docData = await fetchWhatsAppSettingsAdmin();
        if (!active) return;
        const savedPhone = docData.systemPhone || '';
        setTemplates({
          systemPhone: savedPhone,
          autoSendOnStatusChange: docData.autoSendOnStatusChange,
          verifiedTemplate: docData.verifiedTemplate,
          completedTemplate: docData.completedTemplate,
          rejectedTemplate: docData.rejectedTemplate,
          followUpTemplate: docData.followUpTemplate,
        });
        setSystemPhoneInput((prev) => prev || savedPhone);
        setBulkMessage(docData.followUpTemplate[lang]);
        setQuickMessage(
          docData.followUpTemplate[lang]
            .replaceAll('{clientName}', lang === 'ar' ? 'أهلاً بحضرتك' : 'there')
            .replaceAll(
              '{trackingUrl}',
              typeof window !== 'undefined' ? `${window.location.origin}/#packages` : '',
            )
            .trim(),
        );
      } catch {
        // Keep defaults
      } finally {
        if (active) setLoadingTemplates(false);
      }
    };
    void load();
    return () => {
      active = false;
    };
  }, [lang]);

  // Parse bulk textarea lines into unique recipients ("phone" or "phone, name, packageName, amount, orderId")
  const parsedRecipients = useMemo<BulkRecipientInput[]>(() => {
    const lines = bulkRecipientsText
      .split(/\r?\n/)
      .map((l) => l.trim())
      .filter(Boolean);
    const seen = new Set<string>();
    const out: BulkRecipientInput[] = [];
    for (const line of lines) {
      const parts = line.split(/[,\t|;]/).map((p) => p.trim());
      const phone = parts[0] || '';
      const digits = phone.replace(/[^\d]/g, '');
      if (digits.length < 8 || seen.has(digits)) continue;
      seen.add(digits);
      out.push({
        phone,
        name: parts[1] || '',
        packageName: parts[2] || '',
        amount: parts[3] || '',
        orderId: parts[4] || '',
      });
    }
    return out;
  }, [bulkRecipientsText]);

  const filteredLogs = useMemo(() => {
    const q = logSearch.trim().toLowerCase();
    return logs.filter((entry) => {
      if (logFilter !== 'all' && entry.status !== logFilter) return false;
      if (!q) return true;
      return (
        entry.phone.toLowerCase().includes(q) ||
        entry.name.toLowerCase().includes(q) ||
        entry.message.toLowerCase().includes(q) ||
        (entry.error || '').toLowerCase().includes(q)
      );
    });
  }, [logs, logFilter, logSearch]);

  // Sync input with server-saved phone if Firestore didn't have one yet
  useEffect(() => {
    const serverPhone = gateway.phone || gateway.savedPhone || '';
    if (serverPhone) {
      setSystemPhoneInput((prev) => prev || serverPhone);
    }
  }, [gateway.phone, gateway.savedPhone]);

  // Actions
  const handleSaveSystemPhone = async (e: React.FormEvent) => {
    e.preventDefault();
    const normalized = normalizeWaPhone(systemPhoneInput);
    if (!/^[0-9]{8,15}$/.test(normalized)) {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'أدخل رقم واتساب صحيح (مثال: 01556473465 أو 201556473465).'
            : 'Enter a valid WhatsApp number (e.g. 01556473465 or 201556473465).',
      });
      return;
    }

    setSavingSystemPhone(true);
    setGatewayBusy(true);
    setFeedback(null);
    const updatedTemplates = {...templates, systemPhone: normalized};
    setTemplates(updatedTemplates);
    setSystemPhoneInput(normalized);

    let savedInFirestore = false;
    try {
      await saveWhatsAppSettingsAdmin(updatedTemplates);
      savedInFirestore = true;
    } catch {
      // Proceed to QR attempt even if settings write fails
    }

    const snap = await connectWhatsAppGateway(true, normalized);
    setGateway(snap);
    setSavingSystemPhone(false);
    setGatewayBusy(false);

    if (snap.status === 'unavailable') {
      setFeedback({
        type: savedInFirestore ? 'success' : 'error',
        text: savedInFirestore
          ? lang === 'ar'
            ? 'تم حفظ رقم الواتساب بنجاح في قاعدة البيانات! لكن لتوليد الباركود افتح لوحة التحكم من رابط السيرفر المباشر (نسخة Cloudflare Pages ثابتة بدون خادم).'
            : 'WhatsApp number saved permanently! Open the admin panel from the live server URL to generate the QR code.'
          : snap.lastError || (lang === 'ar' ? 'خادم واتساب غير متاح حالياً.' : 'WhatsApp server unavailable.'),
      });
      return;
    }

    if (snap.status === 'error' && snap.lastError) {
      setFeedback({type: 'error', text: snap.lastError});
      return;
    }

    setFeedback({
      type: 'success',
      text:
        lang === 'ar'
          ? 'تم حفظ الرقم بنجاح وجارٍ عرض الباركود — بعد المسح سيظل واتساب متصلاً حتى لو سجلت خروج من لوحة التحكم.'
          : 'Number saved and QR code requested — once scanned, the session stays connected even after signing out.',
    });
  };

  const handleConnect = async (fresh: boolean) => {
    setGatewayBusy(true);
    setFeedback(null);
    const cleanPhone = normalizeWaPhone(systemPhoneInput || templates.systemPhone || '');
    const snap = await connectWhatsAppGateway(fresh, cleanPhone || undefined);
    setGateway(snap);
    setGatewayBusy(false);
    if (snap.status === 'unavailable' || (snap.status === 'error' && snap.lastError)) {
      setFeedback({
        type: 'error',
        text:
          snap.lastError ||
          (lang === 'ar'
            ? 'خادم واتساب الخلفي غير متاح على هذا الرابط حالياً.'
            : 'The Node/Baileys backend is not running at this URL.'),
      });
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
            ? 'تم إلغاء ربط رقم السيستم ومسح الجلسة مع الاحتفاظ بسجل الرسائل.'
            : 'System number disconnected and auth cleared while keeping message logs.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر إلغاء الربط حالياً.' : 'Failed to disconnect.',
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
    const res = await sendWhatsAppBackgroundMessage(testPhone, testMessage, {
      name: lang === 'ar' ? 'اختبار' : 'Test',
      source: 'single',
    });
    setSendingTest(false);
    void refreshLogs();
    if (res.ok) {
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم إرسال رسالة الاختبار وسُجلت في السجل!' : 'Test message sent and logged!',
      });
    } else {
      setFeedback({
        type: 'error',
        text: res.error || (lang === 'ar' ? 'تعذر الإرسال.' : 'Failed to send.'),
      });
    }
  };

  const handleImportClients = async (filterStatus: 'all' | 'verified' | 'pending' | 'completed') => {
    setImportingClients(true);
    setFeedback(null);
    try {
      const requests: PaymentRequestDoc[] = await fetchPaymentRequestsAdmin();
      const filtered = requests.filter((r) => filterStatus === 'all' || r.status === filterStatus);
      const seen = new Set<string>();
      const lines: string[] = [];
      for (const r of filtered) {
        const cleanDigits = r.clientPhone.replace(/[^\d]/g, '');
        if (!cleanDigits || seen.has(cleanDigits)) continue;
        seen.add(cleanDigits);
        lines.push(
          [
            r.clientPhone.trim(),
            r.clientName.replace(/,/g, ' ').trim(),
            (r.packageName?.[lang] || r.packageName?.ar || '').replace(/,/g, ' ').trim(),
            (r.amount || '').replace(/,/g, ' ').trim(),
            r.id,
          ].join(', '),
        );
      }
      setBulkRecipientsText(lines.join('\n'));
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? `تم استيراد ${lines.length} عميل من طلبات الدفع.`
            : `Imported ${lines.length} clients from payment requests.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر استيراد العملاء من Firestore.' : 'Failed to import clients.',
      });
    } finally {
      setImportingClients(false);
    }
  };

  const handleSelectBulkTemplate = (key: WhatsAppTemplateKey) => {
    setBulkTemplateKey(key);
    const tpl =
      key === 'verified'
        ? templates.verifiedTemplate
        : key === 'completed'
          ? templates.completedTemplate
          : key === 'rejected'
            ? templates.rejectedTemplate
            : templates.followUpTemplate;
    setBulkMessage(tpl[lang]);
  };

  const handleStartBulk = async () => {
    if (parsedRecipients.length === 0) {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'أضف رقماً واحداً على الأقل أو استورد العملاء من طلبات الدفع.'
            : 'Add at least one recipient or import clients first.',
      });
      return;
    }
    if (!bulkMessage.trim()) {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'اكتب نص الرسالة أولاً.' : 'Enter a message template first.',
      });
      return;
    }
    setBulkBusy(true);
    setFeedback(null);
    const res = await startBulkCampaign(
      parsedRecipients,
      bulkMessage,
      Math.round(bulkDelaySec * 1000),
    );
    setBulkBusy(false);
    if (res.ok && res.snapshot) {
      setBulk(res.snapshot);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? `بدأت حملة الإرسال الجماعي إلى ${res.snapshot.total} رقم.`
            : `Bulk campaign started for ${res.snapshot.total} recipients.`,
      });
    } else {
      setFeedback({type: 'error', text: res.error || 'تعذر بدء الحملة.'});
    }
  };

  const handlePauseBulk = async () => {
    setBulkBusy(true);
    const res = await pauseBulkCampaign();
    setBulkBusy(false);
    if (res.ok && res.snapshot) setBulk(res.snapshot);
    else if (res.error) setFeedback({type: 'error', text: res.error});
  };

  const handleResumeBulk = async () => {
    setBulkBusy(true);
    const res = await resumeBulkCampaign();
    setBulkBusy(false);
    if (res.ok && res.snapshot) setBulk(res.snapshot);
    else if (res.error) setFeedback({type: 'error', text: res.error});
  };

  const handleCancelBulk = async () => {
    setBulkBusy(true);
    const res = await cancelBulkCampaign();
    setBulkBusy(false);
    if (res.ok && res.snapshot) {
      setBulk(res.snapshot);
      void refreshLogs();
    } else if (res.error) {
      setFeedback({type: 'error', text: res.error});
    }
  };

  const handleRetryFailed = async (ids?: string[]) => {
    setBulkBusy(true);
    setFeedback(null);
    const res = await retryFailedWhatsAppLogs(ids, Math.round(bulkDelaySec * 1000));
    setBulkBusy(false);
    if (res.ok && res.snapshot) {
      setBulk(res.snapshot);
      setShowBulkSection(true);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? `بدأت إعادة إرسال ${res.snapshot.total} رسالة فاشلة.`
            : `Retrying ${res.snapshot.total} failed messages.`,
      });
    } else {
      setFeedback({type: 'error', text: res.error || 'تعذر إعادة الإرسال.'});
    }
  };

  const handleClearLogs = async () => {
    const ok = await clearWhatsAppLogs();
    setConfirmClearLogs(false);
    if (ok) {
      setLogs([]);
      setLogCounts({total: 0, sent: 0, failed: 0, cancelled: 0});
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم مسح سجل الرسائل.' : 'Message log cleared.',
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
        text: lang === 'ar' ? 'تم حفظ القوالب الجاهزة بنجاح.' : 'Templates saved successfully.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حفظ القوالب.' : 'Could not save templates.',
      });
    } finally {
      setSavingTemplates(false);
    }
  };

  const handleCopyVar = async (v: string) => {
    try {
      await navigator.clipboard.writeText(v);
      setCopiedVar(v);
      window.setTimeout(() => setCopiedVar(null), 1500);
    } catch {
      // Ignore
    }
  };

  const processed = bulk.sent + bulk.failed + bulk.cancelled;
  const progressPct = bulk.total > 0 ? Math.min(100, Math.round((processed / bulk.total) * 100)) : 0;

  const statusBadge = (() => {
    switch (gateway.status) {
      case 'connected':
        return {
          text: lang === 'ar' ? 'متصل · إرسال تلقائي فعّال' : 'Connected · Auto-Send Live',
          classes: 'border-emerald-500/40 bg-emerald-500/12 text-emerald-300',
        };
      case 'qr':
        return {
          text: lang === 'ar' ? 'بانتظار مسح الباركود' : 'Scan QR Code',
          classes: 'border-[#22D3EE]/50 bg-[#22D3EE]/12 text-[#22D3EE]',
        };
      case 'connecting':
        return {
          text:
            gateway.reconnectAttempts > 0
              ? lang === 'ar'
                ? `إعادة اتصال (${gateway.reconnectAttempts}/${gateway.maxReconnectAttempts})`
                : `Reconnecting (${gateway.reconnectAttempts}/${gateway.maxReconnectAttempts})`
              : lang === 'ar'
                ? 'جارٍ الاتصال...'
                : 'Connecting...',
          classes: 'border-amber-500/40 bg-amber-500/12 text-amber-300',
        };
      case 'unavailable':
        return {
          text: lang === 'ar' ? 'الخادم غير متصل' : 'Server Unavailable',
          classes: 'border-slate-500/40 bg-slate-500/12 text-slate-300',
        };
      case 'error':
        return {
          text: gateway.stopReason
            ? lang === 'ar'
              ? 'متوقف لحماية الجلسة'
              : 'Stopped (Protected)'
            : lang === 'ar'
              ? 'خطأ في الاتصال'
              : 'Connection Error',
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
    clientName: lang === 'ar' ? 'العميل' : 'Client',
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

      {/* 0. HERO: 1-CLICK WHATSAPP SENDER (Works 24/7 everywhere — no server needed) */}
      <div className="theme-card rounded-2xl p-6 space-y-5 border border-[#25D366]/30">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#25D366]/40 bg-[#25D366]/15 text-[#25D366]">
              <WhatsAppIcon className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#F1F5F9]">
                {lang === 'ar'
                  ? 'إرسال واتساب سريع بضغطة زر'
                  : '1-Click WhatsApp Sender'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                {lang === 'ar'
                  ? 'اختر العميل أو اكتب رقمه، عدّل الرسالة واضغط «إرسال عبر واتساب» — شغال 24/7 فوراً بدون باركود أو سيرفر.'
                  : 'Pick a client or enter a phone number, customize your message, and open WhatsApp instantly — works 24/7 with no server.'}
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={() => void handleLoadQuickClients()}
            className="inline-flex h-9 items-center gap-2 rounded-lg border border-[#22D3EE]/35 bg-[#0B1020] px-3.5 text-xs font-semibold text-[#22D3EE] hover:bg-[#1B2547] cursor-pointer"
          >
            <Users className="h-4 w-4" />
            <span>
              {showClientPicker
                ? lang === 'ar'
                  ? 'إخفاء قائمة العملاء'
                  : 'Hide Clients'
                : lang === 'ar'
                  ? 'اختيار عميل من الطلبات'
                  : 'Pick from Orders'}
            </span>
          </button>
        </div>

        {showClientPicker && (
          <div className="rounded-xl border border-[#6366F1]/25 bg-[#0B1020] p-3 max-h-60 overflow-y-auto space-y-2">
            {loadingQuickClients ? (
              <div className="flex justify-center py-6">
                <Loader2 className="h-5 w-5 animate-spin text-[#22D3EE]" />
              </div>
            ) : quickClients.length === 0 ? (
              <p className="py-4 text-center text-xs text-[#94A3B8]">
                {lang === 'ar' ? 'لا توجد طلبات عملاء حتى الآن.' : 'No client orders yet.'}
              </p>
            ) : (
              quickClients.map((req) => (
                <button
                  key={req.id}
                  type="button"
                  onClick={() => handleSelectQuickClient(req)}
                  className="flex w-full items-center justify-between gap-3 rounded-lg border border-[#6366F1]/15 bg-[#121A33] px-3.5 py-2.5 text-start hover:border-[#25D366]/50 transition-colors cursor-pointer"
                >
                  <div className="min-w-0">
                    <p className="truncate text-xs font-bold text-[#F1F5F9]">
                      {req.clientName}
                      <span className="ms-2 font-normal text-[#94A3B8]">
                        {req.packageName?.[lang] || req.packageName?.ar || ''}
                      </span>
                    </p>
                    <p dir="ltr" className="text-[11px] font-mono text-[#22D3EE]">
                      {req.clientPhone}
                    </p>
                  </div>
                  <span className="shrink-0 rounded-md border border-[#6366F1]/25 bg-[#0B1020] px-2 py-0.5 text-[10px] font-semibold text-[#CBD5E1]">
                    {req.status === 'verified'
                      ? lang === 'ar'
                        ? 'مفعّل'
                        : 'Verified'
                      : req.status === 'completed'
                        ? lang === 'ar'
                          ? 'مكتمل'
                          : 'Completed'
                        : req.status === 'rejected'
                          ? lang === 'ar'
                            ? 'مرفوض'
                            : 'Rejected'
                          : lang === 'ar'
                            ? 'قيد المراجعة'
                            : 'Pending'}
                  </span>
                </button>
              ))
            )}
          </div>
        )}

        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <div className="lg:col-span-5 space-y-3">
            <div>
              <label htmlFor="wa-quick-phone" className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                {lang === 'ar' ? 'رقم واتساب العميل' : 'Client WhatsApp Number'}
              </label>
              <input
                id="wa-quick-phone"
                type="tel"
                dir="ltr"
                value={quickPhone}
                onChange={(e) => setQuickPhone(e.target.value)}
                placeholder="01012345678"
                className={`${fieldClass} font-mono`}
              />
            </div>

            {quickSelectedReq && (
              <div className="flex items-center justify-between gap-2 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-3 py-2 text-xs text-emerald-200">
                <span className="truncate">
                  {lang === 'ar' ? 'العميل: ' : 'Client: '}
                  <strong>{quickSelectedReq.clientName}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setQuickSelectedReq(null)}
                  className="text-[11px] text-emerald-300 underline cursor-pointer shrink-0"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Clear'}
                </button>
              </div>
            )}

            <div className="space-y-1.5">
              <span className="block text-xs font-semibold text-[#CBD5E1]">
                {lang === 'ar' ? 'اختر قالب رسالة جاهز:' : 'Choose a template:'}
              </span>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    {k: 'verified', ar: 'تفعيل الباقة', en: 'Activated'},
                    {k: 'completed', ar: 'تم التنفيذ', en: 'Completed'},
                    {k: 'rejected', ar: 'مراجعة التحويل', en: 'Rejected'},
                    {k: 'followUp', ar: 'متابعة سريعة', en: 'Follow-Up'},
                    {k: 'custom', ar: 'رسالة حرة', en: 'Custom'},
                  ] as const
                ).map((item) => (
                  <button
                    key={item.k}
                    type="button"
                    onClick={() => applyQuickTemplate(item.k)}
                    className={`h-8 rounded-lg border px-3 text-xs font-medium cursor-pointer transition-colors ${
                      quickTemplateKey === item.k
                        ? 'border-[#25D366]/70 bg-[#25D366]/15 text-[#86EFAC]'
                        : 'border-[#6366F1]/25 bg-[#0B1020] text-[#CBD5E1] hover:border-[#22D3EE]/50'
                    }`}
                  >
                    {item[lang]}
                  </button>
                ))}
              </div>
            </div>
          </div>

          <div className="lg:col-span-7 space-y-3">
            <div>
              <label htmlFor="wa-quick-message" className="mb-1.5 block text-xs font-semibold text-[#CBD5E1]">
                {lang === 'ar' ? 'نص الرسالة (يمكنك التعديل قبل الإرسال)' : 'Message Text (editable)'}
              </label>
              <textarea
                id="wa-quick-message"
                rows={4}
                value={quickMessage}
                onChange={(e) => setQuickMessage(e.target.value)}
                placeholder={lang === 'ar' ? 'اكتب رسالتك هنا...' : 'Type your message here...'}
                className={fieldClass}
              />
            </div>

            <div className="flex flex-wrap items-center justify-end gap-2.5">
              <button
                type="button"
                onClick={() => void handleCopyQuickMessage()}
                disabled={!quickMessage.trim()}
                className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#0B1020] px-4 text-xs font-semibold text-[#CBD5E1] hover:border-[#22D3EE] disabled:opacity-50 cursor-pointer"
              >
                {copiedQuickMessage ? (
                  <Check className="h-4 w-4 text-emerald-400" />
                ) : (
                  <Copy className="h-4 w-4" />
                )}
                <span>
                  {copiedQuickMessage
                    ? lang === 'ar'
                      ? 'تم النسخ'
                      : 'Copied'
                    : lang === 'ar'
                      ? 'نسخ النص'
                      : 'Copy Text'}
                </span>
              </button>

              {buildWhatsAppUrl(quickPhone, quickMessage) ? (
                <a
                  href={buildWhatsAppUrl(quickPhone, quickMessage)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-6 text-sm font-bold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors shadow-lg shadow-[#25D366]/15"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  <span>{lang === 'ar' ? 'إرسال عبر واتساب' : 'Send via WhatsApp'}</span>
                </a>
              ) : (
                <button
                  type="button"
                  disabled
                  className="inline-flex h-10 items-center justify-center gap-2 rounded-lg bg-[#25D366]/35 px-6 text-sm font-bold text-[#052E16]/70 cursor-not-allowed"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  <span>{lang === 'ar' ? 'إرسال عبر واتساب' : 'Send via WhatsApp'}</span>
                </button>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* 1. CONNECTION & QR CARD (shown directly when Node server is available; collapsed quietly otherwise) */}
      {gateway.status !== 'unavailable' || showAdvancedQr ? (
      <div className="theme-card rounded-2xl p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex items-start gap-3">
            <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl border border-[#25D366]/35 bg-[#25D366]/10 text-[#25D366]">
              <QrCode className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-lg font-bold text-[#F1F5F9]">
                {lang === 'ar'
                  ? 'ربط واتساب عبر الباركود (الإرسال في الخلفية)'
                  : 'Connect WhatsApp via QR Code (Background Send)'}
              </h3>
              <p className="mt-1 text-xs leading-relaxed text-[#94A3B8]">
                {lang === 'ar'
                  ? 'امسح الباركود من هاتفك لربط رقم السيستم وإرسال الرسائل تلقائياً بدون فتح واتساب.'
                  : 'Scan from your phone to link your system number and send messages automatically.'}
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span
              className={`inline-flex items-center rounded-md border px-3 py-1.5 text-xs font-semibold ${statusBadge.classes}`}
            >
              {statusBadge.text}
            </span>
            {(gateway.phone || gateway.savedPhone || templates.systemPhone) && (
              <span
                dir="ltr"
                className="inline-flex items-center rounded-md border border-[#6366F1]/25 bg-[#0B1020] px-3 py-1.5 font-mono text-xs font-semibold text-[#22D3EE]"
              >
                +{gateway.phone || gateway.savedPhone || templates.systemPhone}
              </span>
            )}
          </div>
        </div>
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12 lg:items-center">
              {/* QR Display */}
              <div className="lg:col-span-5 flex flex-col items-center justify-center rounded-2xl border border-[#6366F1]/25 bg-[#0B1020] p-6 min-h-[270px]">
                {gateway.status === 'connected' ? (
                  <div className="text-center space-y-2.5">
                    <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-emerald-500/40 bg-emerald-500/10 text-emerald-400">
                      <Smartphone className="h-7 w-7" />
                    </div>
                    <p className="text-sm font-bold text-[#F1F5F9]">
                      {lang === 'ar' ? 'واتساب السيستم متصل وجاهز' : 'System WhatsApp Connected'}
                    </p>
                    {gateway.displayName && (
                      <p className="text-xs text-[#CBD5E1]">{gateway.displayName}</p>
                    )}
                    {gateway.phone && (
                      <p dir="ltr" className="font-mono text-sm font-semibold text-[#22D3EE]">
                        +{gateway.phone}
                      </p>
                    )}
                    <p className="text-[11px] text-emerald-300">
                      {lang === 'ar'
                        ? 'سيُعاد الاتصال تلقائياً بعد أي ريستارت.'
                        : 'Will reconnect automatically after restart.'}
                    </p>
                  </div>
                ) : gateway.status === 'qr' && gateway.qrDataUrl ? (
                  <div className="text-center space-y-3">
                    <div className="mx-auto inline-block rounded-xl bg-white p-2.5 shadow-lg">
                      <img
                        src={gateway.qrDataUrl}
                        alt={lang === 'ar' ? 'باركود ربط واتساب' : 'WhatsApp QR code'}
                        className="h-52 w-52 object-contain"
                      />
                    </div>
                    <p className="text-xs font-medium text-[#22D3EE]">
                      {lang === 'ar'
                        ? 'واتساب ← الأجهزة المرتبطة ← ربط جهاز'
                        : 'WhatsApp -> Linked Devices -> Link a Device'}
                    </p>
                  </div>
                ) : gateway.status === 'connecting' ? (
                  <div className="text-center space-y-3">
                    <Loader2 className="mx-auto h-9 w-9 animate-spin text-[#22D3EE]" />
                    <p className="text-xs text-[#CBD5E1]">
                      {lang === 'ar'
                        ? 'جاري الاتصال وتجهيز الباركود...'
                        : 'Connecting and preparing QR code...'}
                    </p>
                  </div>
                ) : gateway.status === 'unavailable' ? (
                  <div className="text-center space-y-3">
                    <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl border border-amber-500/35 bg-amber-500/10 text-amber-300">
                      <AlertCircle className="h-6 w-6" />
                    </div>
                    <p className="text-xs font-bold text-[#F1F5F9]">
                      {lang === 'ar'
                        ? 'الباركود غير متاح على الاستضافة الثابتة'
                        : 'QR Unavailable on Static Host'}
                    </p>
                    <p className="text-[11px] text-[#94A3B8] max-w-xs leading-relaxed">
                      {lang === 'ar'
                        ? 'استضافة Cloudflare Pages لا تشغّل خادم Node/Baileys. انشر السيرفر ثم أضف رابطه من زر «إعداد متقدم: رابط الخادم».'
                        : 'Cloudflare Pages does not run the Node/Baileys server. Deploy the server and paste its URL under Advanced: Server URL.'}
                    </p>
                  </div>
                ) : (
                  <div className="text-center space-y-3">
                    <QrCode className="mx-auto h-12 w-12 text-[#475569]" />
                    <p className="text-xs text-[#94A3B8] max-w-xs leading-relaxed">
                      {gateway.hasSavedSession
                        ? lang === 'ar'
                          ? 'توجد جلسة محفوظة — اضغط «إعادة الاتصال» أو «باركود جديد».'
                          : 'Saved session found — click Reconnect or New QR.'
                        : lang === 'ar'
                          ? 'أدخل رقمك واضغط «حفظ وتوليد الباركود» لربط رقم السيستم.'
                          : 'Enter your number and click Save & Show QR to link your system number.'}
                    </p>
                  </div>
                )}
              </div>

              {/* Error details, loop protection & controls */}
              <div className="lg:col-span-7 space-y-4">
                {/* Persistent System Phone Input -> Save & Immediately Show QR */}
                <form
                  onSubmit={(e) => void handleSaveSystemPhone(e)}
                  className="rounded-xl border border-[#22D3EE]/35 bg-[#0B1020] p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="wa-system-phone"
                      className="text-xs font-bold text-[#F1F5F9]"
                    >
                      {lang === 'ar'
                        ? 'رقم واتساب السيستم (للربط الدائم)'
                        : 'System WhatsApp Number (Persistent Link)'}
                    </label>
                    {templates.systemPhone && (
                      <span className="inline-flex items-center gap-1 text-[11px] font-medium text-emerald-400">
                        <CheckCircle2 className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'محفوظ' : 'Saved'}</span>
                      </span>
                    )}
                  </div>
                  <div className="flex flex-col gap-2 sm:flex-row">
                    <input
                      id="wa-system-phone"
                      type="tel"
                      dir="ltr"
                      value={systemPhoneInput}
                      onChange={(e) => setSystemPhoneInput(e.target.value)}
                      placeholder="01556473465"
                      className="h-10 flex-1 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3.5 font-mono text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                    />
                    <button
                      type="submit"
                      disabled={savingSystemPhone || gatewayBusy || !systemPhoneInput.trim()}
                      className="inline-flex h-10 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-4 text-xs font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                    >
                      {savingSystemPhone ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <QrCode className="h-4 w-4" />
                      )}
                      <span>
                        {lang === 'ar' ? 'حفظ وتوليد الباركود' : 'Save & Show QR'}
                      </span>
                    </button>
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                    {lang === 'ar'
                      ? 'بمجرد الحفظ سيظهر الباركود فوراً للمسح، ويظل الرقم والجلسة متصلين في الخلفية حتى بعد تسجيل الخروج من لوحة التحكم.'
                      : 'Saving generates the QR code right away. Once scanned, the number and session stay connected even after signing out.'}
                  </p>
                </form>

                {gateway.lastError && (
                  <div
                    className={`rounded-xl border p-3.5 space-y-2 ${
                      gateway.status === 'unavailable'
                        ? 'border-[#6366F1]/25 bg-[#0B1020] text-[#CBD5E1]'
                        : 'border-red-500/40 bg-red-950/30 text-red-300'
                    }`}
                  >
                    {gateway.stopReason && STOP_REASON_LABELS[gateway.stopReason] && (
                      <p className="text-xs font-bold text-red-200">
                        {STOP_REASON_LABELS[gateway.stopReason][lang]}
                      </p>
                    )}
                    <p className="text-xs leading-relaxed">{gateway.lastError}</p>
                    <div className="flex flex-wrap items-center gap-3">
                      <button
                        type="button"
                        onClick={() => void refreshGateway()}
                        className="inline-flex h-7 items-center gap-1.5 rounded-md border border-[#6366F1]/30 bg-[#1B2547] px-2.5 text-[11px] font-medium text-[#CBD5E1] hover:border-[#22D3EE] cursor-pointer"
                      >
                        <RefreshCw className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'إعادة الفحص' : 'Retry'}</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => setShowGatewayUrlConfig((prev) => !prev)}
                        className="text-[11px] font-medium text-[#64748B] underline-offset-4 hover:text-[#CBD5E1] hover:underline cursor-pointer"
                      >
                        {lang === 'ar'
                          ? 'إعداد متقدم: رابط الخادم'
                          : 'Advanced: Server URL'}
                      </button>
                    </div>
                  </div>
                )}

                {showGatewayUrlConfig && (
                  <div className="rounded-xl border border-[#6366F1]/25 bg-[#0B1020] p-3.5 space-y-2.5">
                    <p className="text-xs font-semibold text-[#CBD5E1]">
                      {lang === 'ar'
                        ? 'رابط خادم واتساب (اختياري للمطورين)'
                        : 'WhatsApp Backend URL (Optional)'}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="url"
                        dir="ltr"
                        value={gatewayUrlInput}
                        onChange={(e) => setGatewayUrlInput(e.target.value)}
                        placeholder="https://your-node-server.run.app"
                        className="h-9 flex-1 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#22D3EE] focus:outline-none"
                      />
                      <button
                        type="button"
                        disabled={testingGatewayUrl}
                        onClick={() => void handleSaveGatewayUrl()}
                        className="inline-flex h-9 items-center justify-center gap-1.5 rounded-lg border border-[#6366F1]/35 bg-[#1B2547] px-3.5 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                      >
                        {testingGatewayUrl && <Loader2 className="h-3.5 w-3.5 animate-spin" />}
                        <span>{lang === 'ar' ? 'اختبار وحفظ' : 'Test & Save'}</span>
                      </button>
                    </div>
                  </div>
                )}

                {/* Reconnect Loop Protection Card */}
                <div className="rounded-xl border border-[#6366F1]/25 bg-[#0B1020] p-4 space-y-2.5">
                  <div className="flex items-center justify-between gap-2 text-xs">
                    <span className="inline-flex items-center gap-1.5 font-semibold text-[#F1F5F9]">
                      <ShieldCheck className="h-4 w-4 text-[#22D3EE]" />
                      <span>
                        {lang === 'ar'
                          ? 'حماية من حلقات إعادة الاتصال اللانهائية'
                          : 'Reconnect Loop Protection'}
                      </span>
                    </span>
                    <span dir="ltr" className="font-mono text-[#22D3EE]">
                      {gateway.reconnectAttempts} / {gateway.maxReconnectAttempts}
                    </span>
                  </div>
                  <div className="grid grid-cols-4 gap-1.5">
                    {Array.from({length: gateway.maxReconnectAttempts}).map((_, i) => (
                      <div
                        key={i}
                        className={`h-1.5 rounded-full transition-colors ${
                          i < gateway.reconnectAttempts
                            ? 'bg-amber-400'
                            : 'bg-[#1B2547]'
                        }`}
                      />
                    ))}
                  </div>
                  <p className="text-[11px] leading-relaxed text-[#94A3B8]">
                    {lang === 'ar'
                      ? 'حد أقصى 4 محاولات بتباعد زمني (3ث ← 6ث ← 12ث ← 24ث)، وإيقاف فوري برسالة واضحة عند: فتح الجلسة من متصفح آخر (440)، تلف الجلسة (500)، أو عدم تطابق تاريخ النظام (certificate has expired).'
                      : 'Max 4 retries with backoff (3s -> 6s -> 12s -> 24s), and immediate stop on connectionReplaced (440), badSession (500), or certificate has expired.'}
                  </p>
                </div>

                <div className="flex flex-wrap gap-2.5">
                  {gateway.status !== 'connected' && gateway.hasSavedSession && (
                    <button
                      type="button"
                      disabled={gatewayBusy}
                      onClick={() => void handleConnect(false)}
                      className="inline-flex h-10 items-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
                    >
                      {gatewayBusy ? (
                        <Loader2 className="h-4 w-4 animate-spin" />
                      ) : (
                        <RefreshCw className="h-4 w-4" />
                      )}
                      <span>{lang === 'ar' ? 'إعادة الاتصال' : 'Reconnect'}</span>
                    </button>
                  )}

                  {gateway.status !== 'connected' && (
                    <button
                      type="button"
                      disabled={gatewayBusy}
                      onClick={() => void handleConnect(true)}
                      className={`inline-flex h-10 items-center gap-2 rounded-lg px-5 text-xs font-semibold disabled:opacity-60 cursor-pointer ${
                        gateway.hasSavedSession
                          ? 'border border-[#22D3EE]/45 bg-[#1B2547] text-[#22D3EE]'
                          : 'brand-gradient-bg text-[#F1F5F9]'
                      }`}
                    >
                      <QrCode className="h-4 w-4" />
                      <span>
                        {gateway.status === 'qr'
                          ? lang === 'ar'
                            ? 'تحديث الباركود'
                            : 'Refresh QR'
                          : lang === 'ar'
                            ? 'توليد باركود جديد'
                            : 'New QR Code'}
                      </span>
                    </button>
                  )}

                  <button
                    type="button"
                    disabled={gatewayBusy}
                    onClick={() => void refreshGateway()}
                    className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#1B2547] px-4 text-xs font-medium text-[#CBD5E1] hover:border-[#22D3EE] cursor-pointer"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'تحديث الحالة' : 'Refresh'}</span>
                  </button>

                  {(gateway.status === 'connected' ||
                    gateway.status === 'qr' ||
                    gateway.hasSavedSession) && (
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

                {/* Single Test Send (connected) or Instant wa.me Quick Send (fallback) */}
                {gateway.status === 'connected' ? (
                  <form
                    onSubmit={handleSendTest}
                    className="rounded-xl border border-[#6366F1]/20 bg-[#0B1020] p-4 space-y-2.5"
                  >
                    <p className="text-xs font-semibold text-[#F1F5F9]">
                      {lang === 'ar' ? 'اختبار إرسال فوري:' : 'Quick Test Send:'}
                    </p>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="tel"
                        dir="ltr"
                        value={testPhone}
                        onChange={(e) => setTestPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className={`${fieldClass} sm:max-w-[175px]`}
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
                        <span>{lang === 'ar' ? 'إرسال' : 'Send'}</span>
                      </button>
                    </div>
                  </form>
                ) : (
                  <div className="rounded-xl border border-[#25D366]/25 bg-[#0B1020] p-4 space-y-2.5">
                    <div className="flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
                      <WhatsAppIcon className="h-4 w-4 text-[#25D366]" />
                      <span>
                        {lang === 'ar'
                          ? 'إرسال سريع عبر واتساب (متاح فوراً بدون باركود):'
                          : 'Quick WhatsApp Send (works immediately without QR):'}
                      </span>
                    </div>
                    <div className="flex flex-col gap-2 sm:flex-row">
                      <input
                        type="tel"
                        dir="ltr"
                        value={testPhone}
                        onChange={(e) => setTestPhone(e.target.value)}
                        placeholder="01XXXXXXXXX"
                        className={`${fieldClass} sm:max-w-[175px]`}
                      />
                      <input
                        type="text"
                        value={testMessage}
                        onChange={(e) => setTestMessage(e.target.value)}
                        className={`${fieldClass} flex-1`}
                      />
                      {buildWhatsAppUrl(testPhone, testMessage) ? (
                        <a
                          href={buildWhatsAppUrl(testPhone, testMessage)}
                          target="_blank"
                          rel="noopener noreferrer"
                          className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white whitespace-nowrap"
                        >
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'فتح واتساب' : 'Open WhatsApp'}</span>
                        </a>
                      ) : (
                        <span className="inline-flex h-10 shrink-0 items-center justify-center gap-1.5 rounded-lg bg-[#25D366]/35 px-4 text-xs font-semibold text-[#052E16]/70 whitespace-nowrap">
                          <WhatsAppIcon className="h-3.5 w-3.5" />
                          <span>{lang === 'ar' ? 'فتح واتساب' : 'Open WhatsApp'}</span>
                        </span>
                      )}
                    </div>
                  </div>
                )}
              </div>
            </div>
      </div>
      ) : null}

      {/* 2. TEMPLATES EDITOR (directly visible, matching mohamed-rami.pages.dev/admin) */}
      <form onSubmit={handleSaveTemplates} className="space-y-5">
        <div className="theme-card rounded-2xl p-6 space-y-4">
          <div className="flex items-start gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#6366F1]/30 bg-[#6366F1]/10 text-[#818CF8]">
              <MessageSquare className="h-5 w-5" />
            </div>
            <div>
              <h3 className="text-base font-bold text-[#F1F5F9]">
                {lang === 'ar' ? 'قوالب رسائل واتساب الجاهزة' : 'Ready-to-Send WhatsApp Templates'}
              </h3>
              <p className="mt-0.5 text-xs text-[#94A3B8]">
                {lang === 'ar'
                  ? 'عدّل نصوص الرسائل التلقائية لتفعيل الباقة أو إلغاء التفعيل أو الرفض أو المتابعة.'
                  : 'Customize automatic messages for activation, completion, rejection, and follow-up.'}
              </p>
            </div>
          </div>

          <label className="flex items-center gap-3 rounded-xl border border-[#6366F1]/25 bg-[#0B1020] px-4 py-3 text-xs text-[#E2E8F0] cursor-pointer">
            <input
              type="checkbox"
              checked={templates.autoSendOnStatusChange}
              onChange={(e) =>
                setTemplates({...templates, autoSendOnStatusChange: e.target.checked})
              }
              className="h-4 w-4 shrink-0 accent-[#6366F1]"
            />
            <span>
              {lang === 'ar'
                ? 'إرسال الرسالة تلقائياً في الخلفية عند الضغط على «تأكيد وتفعيل» أو «إلغاء التفعيل» أو «رفض» (وعند عدم الاتصال تفتح نافذة الإرسال المباشر)'
                : 'Auto-send in background on Activate / Deactivate / Reject (falls back to direct composer if disconnected)'}
            </span>
          </label>

          <div className="flex flex-wrap items-center gap-2 text-[11px] text-[#94A3B8]">
            <span>{lang === 'ar' ? 'اضغط لنسخ أي متغير:' : 'Click to copy variable:'}</span>
            {TEMPLATE_VARIABLES.map((v) => (
              <button
                key={v}
                type="button"
                onClick={() => void handleCopyVar(v)}
                dir="ltr"
                className="inline-flex items-center gap-1 rounded-md border border-[#6366F1]/25 bg-[#0B1020] px-2 py-1 font-mono text-[#22D3EE] hover:border-[#22D3EE]/60 cursor-pointer"
              >
                <span>{v}</span>
                {copiedVar === v ? (
                  <Check className="h-3 w-3 text-emerald-400" />
                ) : (
                  <Copy className="h-3 w-3 opacity-60" />
                )}
              </button>
            ))}
          </div>
        </div>

        {loadingTemplates ? (
          <div className="flex justify-center py-10">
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
                      {lang === 'ar' ? 'معاينة:' : 'Preview:'}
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
            onClick={() =>
              setTemplates((prev) => ({
                systemPhone: prev.systemPhone || '',
                autoSendOnStatusChange: DEFAULT_WHATSAPP_SETTINGS.autoSendOnStatusChange,
                verifiedTemplate: DEFAULT_WHATSAPP_SETTINGS.verifiedTemplate,
                completedTemplate: DEFAULT_WHATSAPP_SETTINGS.completedTemplate,
                rejectedTemplate: DEFAULT_WHATSAPP_SETTINGS.rejectedTemplate,
                followUpTemplate: DEFAULT_WHATSAPP_SETTINGS.followUpTemplate,
              }))
            }
            className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 px-4 text-xs font-medium text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>{lang === 'ar' ? 'استعادة الافتراضي' : 'Reset Defaults'}</span>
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

      {/* 3. COLLAPSIBLE BULK MESSAGING (only shown when server is available) */}
      {gateway.status !== 'unavailable' && (
      <>
      <div className="theme-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => setShowBulkSection((prev) => !prev)}
          className="flex w-full items-center justify-between gap-3 px-6 py-4 text-start hover:bg-[#1B2547]/40 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <Users className="h-5 w-5 text-[#22D3EE]" />
            <div>
              <h3 className="text-sm font-bold text-[#F1F5F9]">
                {lang === 'ar' ? 'إرسال جماعي بقوالب جاهزة' : 'Bulk Messaging with Templates'}
              </h3>
              <p className="text-xs text-[#94A3B8]">
                {bulk.state === 'running'
                  ? lang === 'ar'
                    ? `حملة جارية الآن (${progressPct}%)`
                    : `Campaign running (${progressPct}%)`
                  : lang === 'ar'
                    ? 'إرسال منظم لمجموعة عملاء مع شريط تقدم وإيقاف مؤقت وإلغاء.'
                    : 'Send to multiple clients with progress bar, pause, resume, and cancel.'}
              </p>
            </div>
          </div>
          {showBulkSection || bulk.state === 'running' ? (
            <ChevronUp className="h-4 w-4 text-[#94A3B8]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
          )}
        </button>

        {(showBulkSection || bulk.state === 'running') && (
          <div className="border-t border-[#6366F1]/18 p-6 space-y-5">
            {/* Live Campaign Progress Bar */}
            {(bulk.state !== 'idle' || bulk.total > 0) && (
            <div className="theme-card rounded-2xl p-5 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div>
                  <h3 className="text-sm font-bold text-[#F1F5F9]">
                    {bulk.state === 'running'
                      ? lang === 'ar'
                        ? 'حملة الإرسال جارية الآن...'
                        : 'Bulk Campaign Running...'
                      : bulk.state === 'paused'
                        ? lang === 'ar'
                          ? 'الحملة متوقفة مؤقتاً'
                          : 'Campaign Paused'
                        : bulk.state === 'completed'
                          ? lang === 'ar'
                            ? 'اكتملت حملة الإرسال بنجاح'
                            : 'Campaign Completed'
                          : lang === 'ar'
                            ? 'تم إلغاء الحملة'
                            : 'Campaign Cancelled'}
                  </h3>
                  {bulk.currentPhone && bulk.state === 'running' && (
                    <p className="mt-0.5 text-xs text-[#22D3EE]" dir="ltr">
                      {bulk.currentName ? `${bulk.currentName} · ` : ''}+{bulk.currentPhone}
                    </p>
                  )}
                </div>

                <div className="flex flex-wrap gap-2">
                  {bulk.state === 'running' && (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handlePauseBulk()}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-amber-500/40 bg-amber-500/10 px-3 text-xs font-medium text-amber-300 cursor-pointer"
                    >
                      <Pause className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'إيقاف مؤقت' : 'Pause'}</span>
                    </button>
                  )}
                  {bulk.state === 'paused' && (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleResumeBulk()}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3 text-xs font-medium text-emerald-300 cursor-pointer"
                    >
                      <Play className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'استئناف' : 'Resume'}</span>
                    </button>
                  )}
                  {(bulk.state === 'running' || bulk.state === 'paused') && (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleCancelBulk()}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/40 bg-red-950/30 px-3 text-xs font-medium text-red-300 cursor-pointer"
                    >
                      <Square className="h-3 w-3" />
                      <span>{lang === 'ar' ? 'إلغاء' : 'Cancel'}</span>
                    </button>
                  )}
                  {logCounts.failed > 0 && bulk.state !== 'running' && (
                    <button
                      type="button"
                      disabled={bulkBusy}
                      onClick={() => void handleRetryFailed()}
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/10 px-3 text-xs font-medium text-[#22D3EE] cursor-pointer"
                    >
                      <RotateCcw className="h-3.5 w-3.5" />
                      <span>
                        {lang === 'ar'
                          ? `إعادة إرسال الفاشلة (${logCounts.failed})`
                          : `Retry Failed (${logCounts.failed})`}
                      </span>
                    </button>
                  )}
                </div>
              </div>

              <div className="space-y-1.5">
                <div className="h-3 w-full overflow-hidden rounded-full bg-[#0B1020] border border-[#6366F1]/20">
                  <div
                    className="h-full rounded-full brand-gradient-bg transition-all duration-300"
                    style={{width: `${progressPct}%`}}
                  />
                </div>
                <div className="flex flex-wrap items-center justify-between gap-2 text-xs tabular-nums">
                  <span className="font-bold text-[#22D3EE]">{progressPct}%</span>
                  <div className="flex flex-wrap gap-3 text-[#CBD5E1]">
                    <span className="text-emerald-400">
                      {lang === 'ar' ? `تم الإرسال: ${bulk.sent}` : `Sent: ${bulk.sent}`}
                    </span>
                    <span className="text-red-400">
                      {lang === 'ar' ? `فشل: ${bulk.failed}` : `Failed: ${bulk.failed}`}
                    </span>
                    <span className="text-[#94A3B8]">
                      {lang === 'ar' ? `ملغى: ${bulk.cancelled}` : `Cancelled: ${bulk.cancelled}`}
                    </span>
                    <span className="text-amber-300">
                      {lang === 'ar' ? `متبقي: ${bulk.pending}` : `Pending: ${bulk.pending}`}
                    </span>
                  </div>
                </div>
              </div>

              {bulk.lastError && (
                <p className="text-xs text-red-300">{bulk.lastError}</p>
              )}
            </div>
          )}

          {/* Campaign Builder */}
          <div className="theme-card rounded-2xl p-6 space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div>
                <h3 className="text-base font-bold text-[#F1F5F9]">
                  {lang === 'ar' ? 'إرسال جماعي بقوالب جاهزة' : 'Bulk Messaging with Templates'}
                </h3>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'استورد عملاءك بضغطة زر أو الصق الأرقام (رقم، اسم، باقة) وسيُرسل لهم بتباعد زمني آمن.'
                    : 'Import clients in one click or paste lines (phone, name, package) and send with safe delays.'}
                </p>
              </div>
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    {k: 'all', ar: 'كل العملاء', en: 'All Clients'},
                    {k: 'verified', ar: 'المفعّلون', en: 'Active'},
                    {k: 'pending', ar: 'قيد المراجعة', en: 'Pending'},
                    {k: 'completed', ar: 'المنتهيون', en: 'Completed'},
                  ] as const
                ).map((f) => (
                  <button
                    key={f.k}
                    type="button"
                    disabled={importingClients}
                    onClick={() => void handleImportClients(f.k)}
                    className="h-8 rounded-lg border border-[#6366F1]/30 bg-[#0B1020] px-2.5 text-[11px] font-medium text-[#CBD5E1] hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer disabled:opacity-50"
                  >
                    {f[lang]}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-1 gap-5 lg:grid-cols-2">
              <div className="space-y-2">
                <div className="flex items-center justify-between text-xs">
                  <label className="font-medium text-[#CBD5E1]">
                    {lang === 'ar'
                      ? 'المستلمون (سطر لكل عميل: رقم, اسم)'
                      : 'Recipients (one per line: phone, name)'}
                  </label>
                  <span className="text-[#22D3EE] font-semibold tabular-nums">
                    {parsedRecipients.length} {lang === 'ar' ? 'رقم صالح' : 'valid'}
                  </span>
                </div>
                <textarea
                  rows={8}
                  dir="ltr"
                  value={bulkRecipientsText}
                  onChange={(e) => setBulkRecipientsText(e.target.value)}
                  placeholder={lang === 'ar' ? 'رقم الهاتف، الاسم (سطر لكل عميل)' : 'Phone, Name (one per line)'}
                  className={`${fieldClass} font-mono text-xs`}
                />
              </div>

              <div className="space-y-3">
                <div className="flex flex-wrap items-center gap-1.5">
                  {(
                    [
                      {k: 'verified', ar: 'تفعيل', en: 'Activated'},
                      {k: 'completed', ar: 'تم التنفيذ', en: 'Completed'},
                      {k: 'rejected', ar: 'مراجعة', en: 'Rejected'},
                      {k: 'followUp', ar: 'متابعة', en: 'Follow-Up'},
                    ] as const
                  ).map((t) => (
                    <button
                      key={t.k}
                      type="button"
                      onClick={() => handleSelectBulkTemplate(t.k)}
                      className={`h-8 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                        bulkTemplateKey === t.k
                          ? 'border-[#22D3EE]/70 bg-[#1B2547] text-[#F1F5F9]'
                          : 'border-[#6366F1]/25 bg-[#0B1020] text-[#94A3B8]'
                      }`}
                    >
                      {t[lang]}
                    </button>
                  ))}
                </div>
                <textarea
                  rows={6}
                  maxLength={2000}
                  value={bulkMessage}
                  onChange={(e) => setBulkMessage(e.target.value)}
                  className={fieldClass}
                />
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <label className="flex items-center gap-2 text-xs text-[#CBD5E1]">
                    <span>
                      {lang === 'ar'
                        ? `الفاصل بين الرسائل: ${bulkDelaySec} ث`
                        : `Delay: ${bulkDelaySec}s`}
                    </span>
                    <input
                      type="range"
                      min={1.5}
                      max={15}
                      step={0.5}
                      value={bulkDelaySec}
                      onChange={(e) => setBulkDelaySec(Number(e.target.value))}
                      className="accent-[#6366F1]"
                    />
                  </label>
                  <button
                    type="button"
                    disabled={bulkBusy || bulk.state === 'running' || parsedRecipients.length === 0}
                    onClick={() => void handleStartBulk()}
                    className="inline-flex h-10 items-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] disabled:opacity-50 cursor-pointer"
                  >
                    {bulkBusy ? (
                      <Loader2 className="h-4 w-4 animate-spin" />
                    ) : (
                      <Send className="h-4 w-4" />
                    )}
                    <span>
                      {lang === 'ar' ? 'بدء الإرسال الجماعي' : 'Start Bulk Campaign'}
                    </span>
                  </button>
                </div>
              </div>
            </div>
          </div>
          </div>
        )}
      </div>

      {/* 4. COLLAPSIBLE MESSAGE LOGS */}
      <div className="theme-card rounded-2xl overflow-hidden">
        <button
          type="button"
          onClick={() => {
            const next = !showLogsSection;
            setShowLogsSection(next);
            if (next) void refreshLogs();
          }}
          className="flex w-full items-center justify-between gap-3 px-6 py-4 text-start hover:bg-[#1B2547]/40 transition-colors cursor-pointer"
        >
          <div className="flex items-center gap-3">
            <History className="h-5 w-5 text-[#818CF8]" />
            <div>
              <h3 className="text-sm font-bold text-[#F1F5F9]">
                {lang === 'ar'
                  ? `سجل الرسائل (${logCounts.total})`
                  : `Message Logs (${logCounts.total})`}
              </h3>
              <p className="text-xs text-[#94A3B8]">
                {lang === 'ar'
                  ? `تم الإرسال: ${logCounts.sent} · فشل: ${logCounts.failed} · ملغى: ${logCounts.cancelled}`
                  : `Sent: ${logCounts.sent} · Failed: ${logCounts.failed} · Cancelled: ${logCounts.cancelled}`}
              </p>
            </div>
          </div>
          {showLogsSection ? (
            <ChevronUp className="h-4 w-4 text-[#94A3B8]" />
          ) : (
            <ChevronDown className="h-4 w-4 text-[#94A3B8]" />
          )}
        </button>

        {showLogsSection && (
          <div className="border-t border-[#6366F1]/18 p-6 space-y-4">
          <div className="theme-card rounded-2xl p-5 flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap gap-1.5">
              {(
                [
                  {k: 'all', ar: `الكل (${logCounts.total})`, en: `All (${logCounts.total})`},
                  {k: 'sent', ar: `تم الإرسال (${logCounts.sent})`, en: `Sent (${logCounts.sent})`},
                  {k: 'failed', ar: `فشل (${logCounts.failed})`, en: `Failed (${logCounts.failed})`},
                  {
                    k: 'cancelled',
                    ar: `ملغى (${logCounts.cancelled})`,
                    en: `Cancelled (${logCounts.cancelled})`,
                  },
                ] as const
              ).map((f) => (
                <button
                  key={f.k}
                  type="button"
                  onClick={() => setLogFilter(f.k)}
                  className={`h-8 rounded-lg border px-3 text-xs font-medium cursor-pointer ${
                    logFilter === f.k
                      ? 'border-[#22D3EE]/70 bg-[#1B2547] text-[#F1F5F9]'
                      : 'border-[#6366F1]/25 bg-[#0B1020] text-[#94A3B8]'
                  }`}
                >
                  {f[lang]}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <div className="relative">
                <Search className="pointer-events-none absolute top-2.5 start-2.5 h-3.5 w-3.5 text-[#64748B]" />
                <input
                  type="text"
                  value={logSearch}
                  onChange={(e) => setLogSearch(e.target.value)}
                  placeholder={lang === 'ar' ? 'بحث بالرقم أو الاسم...' : 'Search phone or name...'}
                  className="h-8 rounded-lg border border-[#6366F1]/25 bg-[#0B1020] ps-8 pe-3 text-xs text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none"
                />
              </div>

              {logCounts.failed > 0 && (
                <button
                  type="button"
                  disabled={bulkBusy || bulk.state === 'running'}
                  onClick={() => void handleRetryFailed()}
                  className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#22D3EE]/45 bg-[#22D3EE]/10 px-3 text-xs font-medium text-[#22D3EE] cursor-pointer disabled:opacity-50"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'إعادة إرسال الفاشلة' : 'Retry All Failed'}</span>
                </button>
              )}

              <button
                type="button"
                onClick={() => void refreshLogs()}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-[#6366F1]/25 bg-[#0B1020] text-[#CBD5E1] cursor-pointer"
                aria-label={lang === 'ar' ? 'تحديث' : 'Refresh'}
              >
                <RefreshCw className={`h-3.5 w-3.5 ${loadingLogs ? 'animate-spin' : ''}`} />
              </button>

              {logs.length > 0 &&
                (confirmClearLogs ? (
                  <div className="flex items-center gap-1">
                    <button
                      type="button"
                      onClick={() => void handleClearLogs()}
                      className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white cursor-pointer"
                    >
                      {lang === 'ar' ? 'تأكيد' : 'Confirm'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmClearLogs(false)}
                      className="h-8 rounded-lg border border-[#6366F1]/25 px-2 text-xs text-[#94A3B8] cursor-pointer"
                    >
                      {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                    </button>
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={() => setConfirmClearLogs(true)}
                    className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 text-red-400 hover:bg-red-950/30 cursor-pointer"
                    aria-label={lang === 'ar' ? 'مسح السجل' : 'Clear Logs'}
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                  </button>
                ))}
            </div>
          </div>

          {filteredLogs.length === 0 ? (
            <div className="theme-card rounded-2xl p-10 text-center text-sm text-[#94A3B8]">
              {lang === 'ar' ? 'لا توجد رسائل مسجلة مطابقة للبحث.' : 'No matching message logs yet.'}
            </div>
          ) : (
            <div className="space-y-2.5">
              {filteredLogs.map((log) => (
                <div
                  key={log.id}
                  className="theme-card rounded-xl p-4 flex flex-col gap-3 sm:flex-row sm:items-start sm:justify-between"
                >
                  <div className="min-w-0 flex-1 space-y-1.5">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-semibold ${
                          log.status === 'sent'
                            ? 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300'
                            : log.status === 'failed'
                              ? 'border-red-500/40 bg-red-500/10 text-red-300'
                              : 'border-slate-500/40 bg-slate-500/10 text-slate-300'
                        }`}
                      >
                        {log.status === 'sent'
                          ? lang === 'ar'
                            ? 'تم الإرسال'
                            : 'Sent'
                          : log.status === 'failed'
                            ? lang === 'ar'
                              ? 'فشل'
                              : 'Failed'
                            : lang === 'ar'
                              ? 'ملغى'
                              : 'Cancelled'}
                      </span>
                      <span dir="ltr" className="font-mono font-semibold text-[#22D3EE]">
                        +{log.phone}
                      </span>
                      {log.name && <span className="text-[#F1F5F9] font-medium">{log.name}</span>}
                      <span className="text-[#64748B] tabular-nums">
                        {new Date(log.createdAt).toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')}
                      </span>
                    </div>
                    <p className="whitespace-pre-line text-xs text-[#CBD5E1] line-clamp-2">
                      {log.message}
                    </p>
                    {log.error && <p className="text-xs text-red-300">{log.error}</p>}
                  </div>

                  <div className="flex shrink-0 items-center gap-2">
                    {log.status === 'failed' && (
                      <button
                        type="button"
                        disabled={bulkBusy || bulk.state === 'running'}
                        onClick={() => void handleRetryFailed([log.id])}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/10 px-2.5 text-xs font-medium text-[#22D3EE] cursor-pointer disabled:opacity-50"
                      >
                        <RotateCcw className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'إعادة إرسال' : 'Retry'}</span>
                      </button>
                    )}
                    <a
                      href={buildWhatsAppUrl(log.phone, log.message)}
                      target="_blank"
                      rel="noopener noreferrer"
                      aria-label="WhatsApp"
                      className="inline-flex h-8 w-8 items-center justify-center rounded-lg bg-[#25D366] text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                    >
                      <WhatsAppIcon className="h-3.5 w-3.5" />
                    </a>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}
      </div>
      </>
      )}

      {/* Optional collapsed toggle for Node/Baileys QR when running on static hosting */}
      {gateway.status === 'unavailable' && (
        <div className="pt-1 text-center">
          <button
            type="button"
            onClick={() => setShowAdvancedQr((prev) => !prev)}
            className="text-xs font-medium text-[#64748B] hover:text-[#CBD5E1] underline-offset-4 hover:underline cursor-pointer"
          >
            {showAdvancedQr
              ? lang === 'ar'
                ? 'إخفاء إعداد الربط التلقائي بالباركود'
                : 'Hide Optional QR Gateway Setup'
              : lang === 'ar'
                ? 'إعداد متقدم: ربط تلقائي بالباركود (اختياري)'
                : 'Advanced: Optional QR Auto-Send Setup'}
          </button>
        </div>
      )}
    </div>
  );
};
