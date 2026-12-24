import React, {useCallback, useEffect, useState} from 'react';
import {
  AlertCircle,
  Check,
  CheckCircle2,
  Copy,
  ExternalLink,
  Image as ImageIcon,
  Loader2,
  Mail,
  MessageSquare,
  RefreshCw,
  Save,
  Send,
  Smartphone,
  Trash2,
  Wallet,
  X,
  XCircle,
  ZoomIn,
} from 'lucide-react';
import {collection, limit, onSnapshot, orderBy, query} from 'firebase/firestore';
import {db} from '../../lib/firebase';
import {useLanguage} from '../../context/LanguageContext';
import {
  deletePaymentRequestAdmin,
  fetchPaymentRequestsAdmin,
  savePaymentSettingsAdmin,
  updatePaymentDeliveryAdmin,
  updatePaymentProjectStageAdmin,
  updatePaymentRequestStatusAdmin,
  type PaymentMethod,
  type PaymentRequestDoc,
  type PaymentRequestStatus,
  type PaymentSettingsDoc,
  type ProjectStage,
} from '../../lib/paymentService';
import {deleteUserProfileAdmin} from '../../lib/userProfileService';
import {WhatsAppIcon} from '../SocialIcons';
import {
  DEFAULT_WHATSAPP_SETTINGS,
  buildWhatsAppUrl,
  fetchWhatsAppGatewayStatus,
  fetchWhatsAppSettingsAdmin,
  getTemplateByKey,
  renderWhatsAppTemplate,
  sendWhatsAppBackgroundMessage,
  type WhatsAppSettingsDoc,
  type WhatsAppTemplateKey,
} from '../../lib/whatsappService';
import {ROLE_META, logTeamAction, type TeamActor} from '../../lib/teamService';
import {sendClientNotification} from '../../lib/notificationsService';

interface PaymentAdminTabProps {
  initialSettings: PaymentSettingsDoc;
  onSettingsSaved: () => Promise<void>;
  teamActor?: TeamActor | null;
}

const METHOD_META: Record<PaymentMethod, {ar: string; en: string; color: string}> = {
  vodafone_cash: {ar: 'فودافون كاش', en: 'Vodafone Cash', color: 'text-red-400'},
  etisalat_cash: {ar: 'اتصالات كاش', en: 'Etisalat Cash', color: 'text-emerald-400'},
  instapay: {ar: 'إنستاباي', en: 'InstaPay', color: 'text-[#A78BFA]'},
};

const STATUS_META: Record<PaymentRequestStatus, {ar: string; en: string; classes: string}> = {
  pending: {
    ar: 'قيد المراجعة',
    en: 'Pending',
    classes: 'border-amber-500/40 bg-amber-500/10 text-amber-300',
  },
  verified: {
    ar: 'تم التأكيد',
    en: 'Verified',
    classes: 'border-emerald-500/40 bg-emerald-500/10 text-emerald-300',
  },
  rejected: {
    ar: 'مرفوض',
    en: 'Rejected',
    classes: 'border-red-500/40 bg-red-500/10 text-red-300',
  },
  completed: {
    ar: 'تم التنفيذ · غير مفعّلة',
    en: 'Completed · Inactive',
    classes: 'border-[#6366F1]/40 bg-[#6366F1]/12 text-[#A5B4FC]',
  },
};

const PROJECT_STAGE_OPTIONS: Array<{value: ProjectStage; ar: string; en: string}> = [
  {value: 'received', ar: 'تم الاستلام', en: 'Received'},
  {value: 'design', ar: 'جاري التصميم والتنفيذ', en: 'Design & Build'},
  {value: 'delivered', ar: 'تم التسليم', en: 'Delivered'},
];

export const PaymentAdminTab: React.FC<PaymentAdminTabProps> = ({
  initialSettings,
  onSettingsSaved,
  teamActor,
}) => {
  const {lang} = useLanguage();
  const perms = teamActor ? ROLE_META[teamActor.role] : ROLE_META.owner;
  const canManageConfig = perms.canManagePaymentConfig;
  const canVerify = perms.canVerifyPayments;
  const canDeliver = perms.canUpdateDelivery;
  const canDelete = true;
  const [subTab, setSubTab] = useState<'requests' | 'config'>(
    canManageConfig ? 'config' : 'requests',
  );

  // Config state
  const [config, setConfig] = useState<Omit<PaymentSettingsDoc, 'updatedAt'>>({
    vodafoneEnabled: initialSettings.vodafoneEnabled,
    vodafoneNumber: initialSettings.vodafoneNumber,
    vodafoneHolder: initialSettings.vodafoneHolder,
    etisalatEnabled: initialSettings.etisalatEnabled,
    etisalatNumber: initialSettings.etisalatNumber,
    etisalatHolder: initialSettings.etisalatHolder,
    instapayEnabled: initialSettings.instapayEnabled,
    instapayHandle: initialSettings.instapayHandle,
    instapayLink: initialSettings.instapayLink,
    instapayHolder: initialSettings.instapayHolder,
  });
  const [savingConfig, setSavingConfig] = useState(false);

  // Requests state
  const [requests, setRequests] = useState<PaymentRequestDoc[]>([]);
  const [loadingRequests, setLoadingRequests] = useState(false);
  const [busyId, setBusyId] = useState<string | null>(null);
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [previewReceipt, setPreviewReceipt] = useState<{
    url: string;
    title: string;
    subtitle: string;
  } | null>(null);
  const [waSettings, setWaSettings] = useState<WhatsAppSettingsDoc>(DEFAULT_WHATSAPP_SETTINGS);
  const [waConnected, setWaConnected] = useState(false);
  const [composer, setComposer] = useState<{
    req: PaymentRequestDoc;
    templateKey: WhatsAppTemplateKey;
    message: string;
  } | null>(null);
  const [sendingTemplate, setSendingTemplate] = useState(false);
  const [copiedMessage, setCopiedMessage] = useState(false);
  const [deliveryModal, setDeliveryModal] = useState<{
    req: PaymentRequestDoc;
    deliveryUrl: string;
    deliveryNotes: string;
  } | null>(null);
  const [savingDelivery, setSavingDelivery] = useState(false);

  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  useEffect(() => {
    if (!previewReceipt && !composer && !deliveryModal) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setPreviewReceipt(null);
        setComposer(null);
        setDeliveryModal(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [previewReceipt, composer, deliveryModal]);

  useEffect(() => {
    let active = true;
    const loadWa = async () => {
      try {
        const [tpl, gw] = await Promise.all([
          canManageConfig
            ? fetchWhatsAppSettingsAdmin().catch(() => DEFAULT_WHATSAPP_SETTINGS)
            : Promise.resolve(DEFAULT_WHATSAPP_SETTINGS),
          fetchWhatsAppGatewayStatus(),
        ]);
        if (!active) return;
        setWaSettings(tpl);
        setWaConnected(gw.status === 'connected');
      } catch {
        // Keep defaults
      }
    };
    void loadWa();
    return () => {
      active = false;
    };
  }, [canManageConfig]);

  const loadRequests = useCallback(async () => {
    setLoadingRequests(true);
    try {
      const list = await fetchPaymentRequestsAdmin();
      setRequests(list);
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تحميل طلبات الدفع من Firestore.'
            : 'Could not load payment requests from Firestore.',
      });
    } finally {
      setLoadingRequests(false);
    }
  }, [lang]);

  useEffect(() => {
    setConfig({
      vodafoneEnabled: initialSettings.vodafoneEnabled,
      vodafoneNumber: initialSettings.vodafoneNumber,
      vodafoneHolder: initialSettings.vodafoneHolder,
      etisalatEnabled: initialSettings.etisalatEnabled,
      etisalatNumber: initialSettings.etisalatNumber,
      etisalatHolder: initialSettings.etisalatHolder,
      instapayEnabled: initialSettings.instapayEnabled,
      instapayHandle: initialSettings.instapayHandle,
      instapayLink: initialSettings.instapayLink,
      instapayHolder: initialSettings.instapayHolder,
    });
  }, [initialSettings]);

  useEffect(() => {
    setLoadingRequests(true);
    const unsub = onSnapshot(
      query(collection(db, 'paymentRequests'), orderBy('createdAt', 'desc'), limit(100)),
      (snap) => {
        setRequests(
          snap.docs.map((d) => ({
            id: d.id,
            ...(d.data() as Omit<PaymentRequestDoc, 'id'>),
          })),
        );
        setLoadingRequests(false);
      },
      () => {
        setLoadingRequests(false);
      },
    );
    return unsub;
  }, []);

  const handleSaveConfig = async (e: React.FormEvent) => {
    e.preventDefault();
    setSavingConfig(true);
    setFeedback(null);
    try {
      await savePaymentSettingsAdmin(config);
      await onSettingsSaved();
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم حفظ إعدادات بوابات الدفع في Firestore بنجاح.'
            : 'Payment gateway settings saved to Firestore.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر حفظ إعدادات الدفع. تأكد من الروابط وصلاحيات الحساب.'
            : 'Failed to save payment settings. Check the URLs and admin permissions.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const handleTogglePaymentMethod = async (
    field: 'vodafoneEnabled' | 'etisalatEnabled' | 'instapayEnabled',
    enabled: boolean,
  ) => {
    const nextConfig = {...config, [field]: enabled};
    setConfig(nextConfig);
    setSavingConfig(true);
    setFeedback(null);
    try {
      await savePaymentSettingsAdmin(nextConfig);
      await onSettingsSaved();
      const methodLabel =
        field === 'vodafoneEnabled'
          ? lang === 'ar'
            ? 'فودافون كاش'
            : 'Vodafone Cash'
          : field === 'etisalatEnabled'
            ? lang === 'ar'
              ? 'اتصالات كاش'
              : 'Etisalat Cash'
            : lang === 'ar'
              ? 'إنستاباي'
              : 'InstaPay';
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? `تم ${enabled ? 'تفعيل' : 'إلغاء تفعيل'} ${methodLabel} وتحديث الموقع فوراً بدون ريفرش.`
            : `${methodLabel} ${enabled ? 'enabled' : 'disabled'} live on the site.`,
      });
    } catch {
      setConfig(config);
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تحديث حالة طريقة الدفع.'
            : 'Could not update payment method state.',
      });
    } finally {
      setSavingConfig(false);
    }
  };

  const openTemplateComposer = (req: PaymentRequestDoc, key: WhatsAppTemplateKey) => {
    const raw = getTemplateByKey(waSettings, key)[lang];
    setCopiedMessage(false);
    setComposer({
      req,
      templateKey: key,
      message: renderWhatsAppTemplate(raw, req, lang),
    });
  };

  const handleCopyComposerMessage = async () => {
    if (!composer?.message.trim()) return;
    try {
      await navigator.clipboard.writeText(composer.message);
      setCopiedMessage(true);
      window.setTimeout(() => setCopiedMessage(false), 1800);
    } catch {
      // Ignore clipboard permission errors
    }
  };

  const handleSendComposerBackground = async () => {
    if (!composer?.message.trim()) return;
    setSendingTemplate(true);
    setFeedback(null);
    const res = await sendWhatsAppBackgroundMessage(
      composer.req.clientPhone,
      composer.message,
      {name: composer.req.clientName, source: 'single'},
    );
    setSendingTemplate(false);
    if (res.ok) {
      setWaConnected(true);
      setComposer(null);
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم إرسال الرسالة للعميل تلقائياً وتسجيلها في سجل الرسائل!'
            : 'Message sent in the background and saved to logs!',
      });
    } else {
      setWaConnected(false);
      setFeedback({
        type: 'error',
        text:
          res.error ||
          (lang === 'ar'
            ? 'تعذر الإرسال التلقائي. تأكد من ربط الباركود أو اضغط «واتساب».'
            : 'Auto-send failed. Check QR pairing or click WhatsApp.'),
      });
    }
  };

  const handleStatusChange = async (req: PaymentRequestDoc, status: PaymentRequestStatus) => {
    setBusyId(req.id);
    setFeedback(null);
    try {
      await updatePaymentRequestStatusAdmin(req, status);
      const updatedReq: PaymentRequestDoc = {...req, status};
      setRequests((prev) => prev.map((r) => (r.id === req.id ? updatedReq : r)));
      void logTeamAction(
        teamActor,
        `تحديث حالة طلب → ${STATUS_META[status].ar}`,
        req.clientName,
      );
      if (req.clientUid && (status === 'verified' || status === 'rejected' || status === 'completed')) {
        void sendClientNotification({
          clientUid: req.clientUid,
          type:
            status === 'verified'
              ? 'payment_verified'
              : status === 'rejected'
                ? 'payment_rejected'
                : 'project_delivered',
          title: {
            ar:
              status === 'verified'
                ? `تم تأكيد الدفع: ${req.packageName.ar.slice(0, 60)}`
                : status === 'rejected'
                  ? `يرجى مراجعة طلب الدفع: ${req.packageName.ar.slice(0, 60)}`
                  : `تم إكمال المشروع: ${req.packageName.ar.slice(0, 60)}`,
            en:
              status === 'verified'
                ? `Payment Verified: ${req.packageName.en.slice(0, 60)}`
                : status === 'rejected'
                  ? `Payment Needs Review: ${req.packageName.en.slice(0, 60)}`
                  : `Project Completed: ${req.packageName.en.slice(0, 60)}`,
          },
          body: {
            ar:
              status === 'verified'
                ? 'تم تفعيل مشروعك وبدأ التنفيذ — تابع المراحل مباشرة من بوابة العميل.'
                : status === 'rejected'
                  ? 'تعذر تأكيد التحويل الحالي. تواصل معنا أو أعد إرسال صورة واضحة من بوابتك.'
                  : 'تم إنهاء المشروع بنجاح! يمكنك استلام الرابط وإضافة تقييمك أو طلب صيانة.',
            en:
              status === 'verified'
                ? 'Your payment is verified and work has started. Track progress in your portal.'
                : status === 'rejected'
                  ? 'We could not verify this transfer. Please contact us or re-submit a clear receipt.'
                  : 'Your project is complete! Check your portal for delivery details and review.',
          },
          linkPath: '/portal',
          refId: req.id,
        });
      }

      let waNote = '';
      let shouldOpenComposer = false;
      if (
        waSettings.autoSendOnStatusChange &&
        (status === 'verified' || status === 'completed' || status === 'rejected')
      ) {
        if (waConnected) {
          const rendered = renderWhatsAppTemplate(
            getTemplateByKey(waSettings, status)[lang],
            updatedReq,
            lang,
          );
          const sendRes = await sendWhatsAppBackgroundMessage(updatedReq.clientPhone, rendered, {
            name: updatedReq.clientName,
            source: 'auto',
          });
          if (sendRes.ok) {
            waNote =
              lang === 'ar'
                ? ' — وتم إرسال رسالة واتساب تلقائياً في الخلفية ✓'
                : ' — WhatsApp message sent automatically in the background!';
          } else {
            setWaConnected(false);
            shouldOpenComposer = true;
            waNote =
              lang === 'ar'
                ? ' — اضغط «إرسال عبر واتساب» لإبلاغ العميل فوراً.'
                : ' — Click Open WhatsApp to notify the client right away.';
          }
        } else {
          shouldOpenComposer = true;
          waNote =
            lang === 'ar'
              ? ' — اضغط «إرسال عبر واتساب» لإبلاغ العميل فوراً.'
              : ' — Click Open WhatsApp to notify the client right away.';
        }
      }

      if (status === 'completed' && req.clientUid) {
        await deleteUserProfileAdmin(req.clientUid).catch(() => {});
      }

      setFeedback({
        type: 'success',
        text:
          (status === 'verified'
            ? lang === 'ar'
              ? 'تم تأكيد الدفع وتفعيل الباقة فوراً للعميل!'
              : 'Payment verified and package activated live!'
            : status === 'completed'
              ? lang === 'ar'
                ? 'تم إنهاء المشروع وحذف العميل من قائمة العملاء المسجلين تلقائياً!'
                : 'Project completed and client removed from registered clients automatically!'
              : lang === 'ar'
                ? 'تم تحديث حالة الطلب بنجاح.'
                : 'Payment request status updated.') + waNote,
      });

      if (shouldOpenComposer && (status === 'verified' || status === 'completed' || status === 'rejected')) {
        openTemplateComposer(updatedReq, status);
      }
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر تحديث حالة الطلب.' : 'Failed to update status.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const openDeliveryModal = (req: PaymentRequestDoc) => {
    setDeliveryModal({
      req,
      deliveryUrl: req.deliveryUrl || '',
      deliveryNotes: req.deliveryNotes || '',
    });
  };

  const handleSaveDelivery = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!deliveryModal) return;
    const trimmedUrl = deliveryModal.deliveryUrl.trim();
    if (trimmedUrl && !trimmedUrl.startsWith('https://') && !trimmedUrl.startsWith('http://')) {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'يرجى إدخال رابط يبدأ بـ https:// أو http:// (أو تركه فارغاً).'
            : 'Please enter a URL starting with https:// or http:// (or leave blank).',
      });
      return;
    }

    const {req} = deliveryModal;
    setSavingDelivery(true);
    setBusyId(req.id);
    setFeedback(null);
    try {
      const saved = await updatePaymentDeliveryAdmin(
        req,
        {
          deliveryUrl: trimmedUrl,
          deliveryNotes: deliveryModal.deliveryNotes,
        },
        {preserveStatus: !canVerify},
      );
      const updatedReq: PaymentRequestDoc = {
        ...req,
        status: canVerify ? 'completed' : req.status,
        projectStage: 'delivered',
        deliveryUrl: saved.deliveryUrl,
        deliveryNotes: saved.deliveryNotes,
      };
      setRequests((prev) => prev.map((r) => (r.id === req.id ? updatedReq : r)));
      setDeliveryModal(null);
      void logTeamAction(
        teamActor,
        canVerify ? 'تسليم المشروع وإغلاق الطلب' : 'رفع بيانات تسليم المشروع',
        req.clientName,
      );
      if (req.clientUid) {
        void sendClientNotification({
          clientUid: req.clientUid,
          type: 'project_delivered',
          title: {
            ar: `تم تسليم مشروعك: ${req.packageName.ar.slice(0, 60)}`,
            en: `Project Delivered: ${req.packageName.en.slice(0, 60)}`,
          },
          body: {
            ar: 'ملفات ورابط التسليم النهائي جاهزة الآن داخل بوابة العميل.',
            en: 'Your final delivery link and handoff notes are now available in your portal.',
          },
          linkPath: '/portal',
          refId: req.id,
        });
      }

      let waNote = '';
      let shouldOpenComposer = false;
      if (waSettings.autoSendOnStatusChange && req.status !== 'completed') {
        if (waConnected) {
          const baseMsg = renderWhatsAppTemplate(
            getTemplateByKey(waSettings, 'completed')[lang],
            updatedReq,
            lang,
          );
          const extra = saved.deliveryUrl
            ? lang === 'ar'
              ? `\nرابط الموقع النهائي: ${saved.deliveryUrl}`
              : `\nFinal website URL: ${saved.deliveryUrl}`
            : '';
          const sendRes = await sendWhatsAppBackgroundMessage(
            updatedReq.clientPhone,
            `${baseMsg}${extra}`,
            {name: updatedReq.clientName, source: 'auto'},
          );
          if (sendRes.ok) {
            waNote =
              lang === 'ar'
                ? ' — وتم إرسال رسالة التسليم تلقائياً عبر واتساب ✓'
                : ' — Delivery notice auto-sent on WhatsApp ✓';
          } else {
            setWaConnected(false);
            shouldOpenComposer = true;
          }
        } else {
          shouldOpenComposer = true;
        }
      }

      if (canVerify && req.clientUid) {
        await deleteUserProfileAdmin(req.clientUid).catch(() => {});
      }

      setFeedback({
        type: 'success',
        text:
          (lang === 'ar'
            ? 'تم تسليم المشروع وإرسال إشعار فوري للعميل على الموقع وحفظ بيانات التسليم في بوابته وحذف ملفه تلقائياً من قائمة العملاء!'
            : 'Project delivered! A live alert was sent to the client on the website, delivery details are in their portal, and the client profile was auto-removed.') +
          waNote,
      });

      if (shouldOpenComposer) {
        openTemplateComposer(updatedReq, 'completed');
      }
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر حفظ بيانات تسليم المشروع.'
            : 'Failed to save project delivery details.',
      });
    } finally {
      setSavingDelivery(false);
      setBusyId(null);
    }
  };

  const handleStageChange = async (req: PaymentRequestDoc, stage: ProjectStage) => {
    if (stage === 'delivered') {
      openDeliveryModal(req);
      return;
    }
    setBusyId(req.id);
    setFeedback(null);
    try {
      await updatePaymentProjectStageAdmin(req, stage);
      setRequests((prev) =>
        prev.map((r) => (r.id === req.id ? {...r, projectStage: stage} : r)),
      );
      const label = PROJECT_STAGE_OPTIONS.find((s) => s.value === stage)?.[lang] || stage;
      void logTeamAction(teamActor, `تحديث مرحلة المشروع → ${label}`, req.clientName);
      if (req.clientUid) {
        const stageOpt = PROJECT_STAGE_OPTIONS.find((s) => s.value === stage);
        void sendClientNotification({
          clientUid: req.clientUid,
          type: 'stage_changed',
          title: {
            ar: `تحديث مرحلة المشروع: ${stageOpt?.ar || stage}`,
            en: `Project Stage: ${stageOpt?.en || stage}`,
          },
          body: {
            ar: `انتقل مشروعك "${req.packageName.ar}" الآن إلى مرحلة «${stageOpt?.ar || stage}».`,
            en: `Your project "${req.packageName.en}" moved to "${stageOpt?.en || stage}".`,
          },
          linkPath: '/portal',
          refId: req.id,
        });
      }
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? `تم تحديث مرحلة المشروع إلى "${label}" وتظهر الآن للعميل.`
            : `Project stage updated to "${label}" live for the client.`,
      });
    } catch {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر تحديث مرحلة المشروع.'
            : 'Failed to update project stage.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const handleDelete = async (id: string) => {
    setBusyId(id);
    setFeedback(null);
    try {
      await deletePaymentRequestAdmin(id);
      setRequests((prev) => prev.filter((r) => r.id !== id));
      setConfirmDeleteId(null);
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? 'تم حذف طلب الدفع.' : 'Payment request deleted.',
      });
    } catch {
      setFeedback({
        type: 'error',
        text: lang === 'ar' ? 'تعذر حذف طلب الدفع.' : 'Failed to delete request.',
      });
    } finally {
      setBusyId(null);
    }
  };

  const fieldClass =
    'w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none';

  const pendingCount = requests.filter((r) => r.status === 'pending').length;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex gap-1 rounded-lg border border-[#6366F1]/18 bg-[#121A33] p-1">
          {canManageConfig && (
            <button
              type="button"
              onClick={() => {
                setSubTab('config');
                setFeedback(null);
              }}
              className={`h-9 rounded-md px-4 text-xs font-medium transition-colors cursor-pointer ${
                subTab === 'config'
                  ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#818CF8]'
              }`}
            >
              {lang === 'ar' ? 'إعدادات الدفع' : 'Payment Settings'}
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setSubTab('requests');
              setFeedback(null);
            }}
            className={`h-9 rounded-md px-4 text-xs font-medium transition-colors cursor-pointer ${
              subTab === 'requests'
                ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                : 'text-[#94A3B8] hover:text-[#818CF8]'
            }`}
          >
            {lang === 'ar'
              ? `طلبات الدفع (${requests.length}${pendingCount > 0 ? ` · ${pendingCount} جديد` : ''})`
              : `Requests (${requests.length}${pendingCount > 0 ? ` · ${pendingCount} new` : ''})`}
          </button>
        </div>

        {subTab === 'requests' && (
          <button
            type="button"
            onClick={() => void loadRequests()}
            disabled={loadingRequests}
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-3.5 text-xs font-medium text-[#818CF8] hover:border-[#6366F1] cursor-pointer disabled:opacity-60"
          >
            <RefreshCw className={`h-3.5 w-3.5 ${loadingRequests ? 'animate-spin' : ''}`} />
            <span>{lang === 'ar' ? 'تحديث' : 'Refresh'}</span>
          </button>
        )}
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-emerald-500/40 bg-emerald-500/10 text-[#E2E8F0]'
              : 'border-red-500/40 bg-red-950/30 text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {subTab === 'config' ? (
        <form onSubmit={handleSaveConfig} className="space-y-5">
          {/* Vodafone Cash */}
          <div className="theme-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-red-400" />
                <h3 className="text-base font-bold text-[#F1F5F9]">
                  {lang === 'ar' ? 'فودافون كاش (Vodafone Cash)' : 'Vodafone Cash'}
                </h3>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#E2E8F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.vodafoneEnabled}
                  disabled={savingConfig}
                  onChange={(e) => void handleTogglePaymentMethod('vodafoneEnabled', e.target.checked)}
                  className="h-4 w-4 accent-[#6366F1]"
                />
                <span>{lang === 'ar' ? 'مفعّل' : 'Enabled'}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {lang === 'ar' ? 'رقم محفظة فودافون كاش' : 'Wallet Number'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={20}
                  value={config.vodafoneNumber}
                  onChange={(e) =>
                    setConfig({...config, vodafoneNumber: e.target.value.replace(/[^0-9+]/g, '')})
                  }
                  placeholder="010XXXXXXXX"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {lang === 'ar' ? 'اسم صاحب المحفظة' : 'Account Holder Name'}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={config.vodafoneHolder}
                  onChange={(e) => setConfig({...config, vodafoneHolder: e.target.value})}
                  placeholder="Mohamed Rami"
                  className={fieldClass}
                />
              </div>
            </div>
          </div>

          {/* Etisalat Cash */}
          <div className="theme-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Smartphone className="h-5 w-5 text-emerald-400" />
                <h3 className="text-base font-bold text-[#F1F5F9]">
                  {lang === 'ar' ? 'اتصالات كاش (Etisalat Cash)' : 'Etisalat Cash'}
                </h3>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#E2E8F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.etisalatEnabled}
                  disabled={savingConfig}
                  onChange={(e) => void handleTogglePaymentMethod('etisalatEnabled', e.target.checked)}
                  className="h-4 w-4 accent-[#6366F1]"
                />
                <span>{lang === 'ar' ? 'مفعّل' : 'Enabled'}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {lang === 'ar' ? 'رقم محفظة اتصالات كاش' : 'Wallet Number'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={20}
                  value={config.etisalatNumber}
                  onChange={(e) =>
                    setConfig({...config, etisalatNumber: e.target.value.replace(/[^0-9+]/g, '')})
                  }
                  placeholder="011XXXXXXXX"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {lang === 'ar' ? 'اسم صاحب المحفظة' : 'Account Holder Name'}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={config.etisalatHolder}
                  onChange={(e) => setConfig({...config, etisalatHolder: e.target.value})}
                  placeholder="Mohamed Rami"
                  className={fieldClass}
                />
              </div>
            </div>
          </div>

          {/* InstaPay */}
          <div className="theme-card rounded-2xl p-6 space-y-4">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Wallet className="h-5 w-5 text-[#A78BFA]" />
                <h3 className="text-base font-bold text-[#F1F5F9]">
                  {lang === 'ar' ? 'إنستاباي (InstaPay)' : 'InstaPay'}
                </h3>
              </div>
              <label className="inline-flex items-center gap-2 text-xs text-[#E2E8F0] cursor-pointer">
                <input
                  type="checkbox"
                  checked={config.instapayEnabled}
                  disabled={savingConfig}
                  onChange={(e) => void handleTogglePaymentMethod('instapayEnabled', e.target.checked)}
                  className="h-4 w-4 accent-[#6366F1]"
                />
                <span>{lang === 'ar' ? 'مفعّل' : 'Enabled'}</span>
              </label>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {lang === 'ar' ? 'عنوان الدفع (IPA) أو الرقم' : 'InstaPay Address (IPA) / Phone'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  maxLength={120}
                  value={config.instapayHandle}
                  onChange={(e) => setConfig({...config, instapayHandle: e.target.value})}
                  placeholder="username@instapay"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {lang === 'ar' ? 'اسم صاحب الحساب' : 'Account Holder Name'}
                </label>
                <input
                  type="text"
                  maxLength={100}
                  value={config.instapayHolder}
                  onChange={(e) => setConfig({...config, instapayHolder: e.target.value})}
                  placeholder="Mohamed Rami"
                  className={fieldClass}
                />
              </div>
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                {lang === 'ar'
                  ? 'رابط InstaPay المباشر (اختياري — مثال https://ipn.eg/...)'
                  : 'Direct InstaPay Link (optional — e.g. https://ipn.eg/...)'}
              </label>
              <input
                type="url"
                dir="ltr"
                maxLength={300}
                value={config.instapayLink}
                onChange={(e) => setConfig({...config, instapayLink: e.target.value})}
                placeholder="https://ipn.eg/S/..."
                className={fieldClass}
              />
            </div>
          </div>

          <div className="flex justify-end">
            <button
              type="submit"
              disabled={savingConfig}
              className="inline-flex h-11 items-center gap-2 rounded-lg brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
            >
              {savingConfig ? (
                <Loader2 className="h-4 w-4 animate-spin" />
              ) : (
                <Save className="h-4 w-4" />
              )}
              <span>{lang === 'ar' ? 'حفظ إعدادات الدفع' : 'Save Payment Settings'}</span>
            </button>
          </div>
        </form>
      ) : loadingRequests ? (
        <div className="flex justify-center py-20">
          <Loader2 className="h-7 w-7 animate-spin text-[#6366F1]" />
        </div>
      ) : requests.length === 0 ? (
        <div className="theme-card rounded-2xl p-10 text-center space-y-2">
          <p className="text-base font-semibold text-[#F1F5F9]">
            {lang === 'ar' ? 'لا توجد طلبات دفع بعد' : 'No payment requests yet'}
          </p>
          <p className="text-sm text-[#94A3B8]">
            {lang === 'ar'
              ? 'ستظهر هنا أي تأكيدات دفع يرسلها العملاء من قسم الباقات.'
              : 'Client payment confirmations submitted from the Packages section will appear here.'}
          </p>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const statusMeta = STATUS_META[req.status];
            const methodMeta = METHOD_META[req.method];
            const isBusy = busyId === req.id;
            const cleanDigits = req.clientPhone.replace(/[^\d]/g, '');
            const waPhone = cleanDigits.startsWith('01') ? `2${cleanDigits}` : cleanDigits;
            const createdDate = req.createdAt?.toDate
              ? req.createdAt.toDate().toLocaleString(lang === 'ar' ? 'ar-EG' : 'en-US')
              : '';

            return (
              <div key={req.id} className="theme-card rounded-2xl p-5 space-y-3">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2 text-xs">
                      <span
                        className={`rounded-md border px-2 py-0.5 font-semibold ${statusMeta.classes}`}
                      >
                        {statusMeta[lang]}
                      </span>
                      <span className={`font-semibold ${methodMeta.color}`}>
                        {methodMeta[lang]}
                      </span>
                      {req.amount && (
                        <span className="font-semibold text-[#22D3EE] tabular-nums">
                          {req.amount}
                        </span>
                      )}
                      {createdDate && (
                        <span className="text-[#64748B] tabular-nums">{createdDate}</span>
                      )}
                    </div>
                    <h4 className="text-base font-bold text-[#F1F5F9]">
                      {req.clientName} — {req.packageName[lang]}
                    </h4>
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    <button
                      type="button"
                      onClick={() =>
                        openTemplateComposer(
                          req,
                          req.status === 'verified'
                            ? 'verified'
                            : req.status === 'completed'
                              ? 'completed'
                              : req.status === 'rejected'
                                ? 'rejected'
                                : 'followUp',
                        )
                      }
                      className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#22D3EE]/40 bg-[#22D3EE]/10 px-2.5 text-xs font-medium text-[#22D3EE] hover:bg-[#22D3EE]/20 cursor-pointer"
                    >
                      <MessageSquare className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'قالب جاهز' : 'Template'}</span>
                    </button>
                    {canDeliver && req.status === 'verified' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => openDeliveryModal(req)}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/45 bg-emerald-500/12 px-2.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/25 hover:text-[#F1F5F9] disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {lang === 'ar' ? 'تم تسليم المشروع بنجاح' : 'Mark Project Delivered'}
                        </span>
                      </button>
                    )}
                    {canVerify && req.status !== 'verified' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(req, 'verified')}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-300 hover:bg-emerald-500/20 disabled:opacity-50 cursor-pointer"
                      >
                        <CheckCircle2 className="h-3.5 w-3.5" />
                        <span>
                          {req.status === 'completed'
                            ? lang === 'ar'
                              ? 'إعادة التفعيل'
                              : 'Reactivate'
                            : lang === 'ar'
                              ? 'تأكيد وتفعيل'
                              : 'Verify & Activate'}
                        </span>
                      </button>
                    )}
                    {canVerify && req.status !== 'rejected' && req.status !== 'completed' && (
                      <button
                        type="button"
                        disabled={isBusy}
                        onClick={() => void handleStatusChange(req, 'rejected')}
                        className="inline-flex h-8 items-center gap-1 rounded-lg border border-red-500/35 bg-red-950/30 px-2.5 text-xs font-medium text-red-300 hover:bg-red-950/50 disabled:opacity-50 cursor-pointer"
                      >
                        <XCircle className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'رفض' : 'Reject'}</span>
                      </button>
                    )}
                    {canDelete && (confirmDeleteId === req.id ? (
                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          disabled={isBusy}
                          onClick={() => void handleDelete(req.id)}
                          className="h-8 rounded-lg bg-red-600 px-2.5 text-xs font-semibold text-white cursor-pointer"
                        >
                          {lang === 'ar' ? 'تأكيد الحذف' : 'Confirm'}
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteId(null)}
                          className="h-8 rounded-lg border border-[#6366F1]/25 px-2 text-xs text-[#94A3B8] cursor-pointer"
                        >
                          {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                        </button>
                      </div>
                    ) : (
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteId(req.id)}
                        aria-label={lang === 'ar' ? 'حذف' : 'Delete'}
                        className="inline-flex h-8 w-8 items-center justify-center rounded-lg border border-red-500/30 text-red-400 hover:bg-red-950/30 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    ))}
                  </div>
                </div>

                <div className="grid grid-cols-1 gap-2 rounded-xl border border-[#6366F1]/15 bg-[#0B1020] p-3 text-xs sm:grid-cols-2">
                  <div className="flex items-center gap-2">
                    <span className="text-[#94A3B8]">
                      {lang === 'ar' ? 'الهاتف:' : 'Phone:'}
                    </span>
                    <a
                      href={`tel:${req.clientPhone}`}
                      dir="ltr"
                      className="font-semibold text-[#F1F5F9] hover:text-[#22D3EE]"
                    >
                      {req.clientPhone}
                    </a>
                    {waPhone && (
                      <a
                        href={`https://wa.me/${waPhone}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        aria-label="WhatsApp"
                        className="text-[#25D366] hover:opacity-80"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                      </a>
                    )}
                  </div>
                  <div className="flex items-center gap-2 min-w-0">
                    <span className="text-[#94A3B8] shrink-0">
                      {lang === 'ar' ? 'المرجع / المحوّل:' : 'Ref / Sender:'}
                    </span>
                    <span dir="ltr" className="truncate font-mono text-[#22D3EE]">
                      {req.senderOrRef}
                    </span>
                  </div>
                  {req.clientEmail && (
                    <div className="sm:col-span-2 flex items-center gap-2 min-w-0">
                      <Mail className="h-3.5 w-3.5 shrink-0 text-[#22D3EE]" />
                      <span className="text-[#94A3B8] shrink-0">
                        {lang === 'ar' ? 'حساب Gmail:' : 'Gmail:'}
                      </span>
                      <span dir="ltr" className="truncate font-mono text-[#E2E8F0]">
                        {req.clientEmail}
                      </span>
                    </div>
                  )}
                  {req.notes && (
                    <div className="sm:col-span-2 text-[#CBD5E1]">
                      <span className="text-[#94A3B8]">
                        {lang === 'ar' ? 'ملاحظات: ' : 'Notes: '}
                      </span>
                      {req.notes}
                    </div>
                  )}
                </div>

                {(req.status === 'verified' || req.status === 'completed') && (
                  <div className="space-y-2.5 rounded-xl border border-[#22D3EE]/25 bg-[#0E1832] px-3.5 py-2.5">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="text-xs font-medium text-[#CBD5E1]">
                        {lang === 'ar'
                          ? 'مرحلة تنفيذ المشروع (تظهر مباشرة للعميل):'
                          : 'Live project stage (visible to client):'}
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        <select
                          disabled={isBusy || !canDeliver}
                          value={
                            req.projectStage ||
                            (req.status === 'completed' ? 'delivered' : 'received')
                          }
                          onChange={(e) =>
                            void handleStageChange(req, e.target.value as ProjectStage)
                          }
                          className="h-8 rounded-lg border border-[#22D3EE]/40 bg-[#0B1020] px-2.5 text-xs font-semibold text-[#22D3EE] focus:border-[#22D3EE] focus:outline-none disabled:opacity-50"
                        >
                          {PROJECT_STAGE_OPTIONS.map((opt) => (
                            <option key={opt.value} value={opt.value} className="bg-[#0B1020] text-[#F1F5F9]">
                              {opt[lang]}
                            </option>
                          ))}
                        </select>
                        {canDeliver && (
                          <button
                            type="button"
                            onClick={() => openDeliveryModal(req)}
                            className="inline-flex h-8 items-center gap-1 rounded-lg border border-emerald-500/40 bg-emerald-500/12 px-2.5 text-[11px] font-semibold text-emerald-300 hover:bg-emerald-500/20 cursor-pointer"
                          >
                            <ExternalLink className="h-3 w-3" />
                            <span>{lang === 'ar' ? 'بيانات التسليم' : 'Delivery Link'}</span>
                          </button>
                        )}
                      </div>
                    </div>

                    {(req.deliveryUrl || req.deliveryNotes) && (
                      <div className="space-y-1 border-t border-white/10 pt-2 text-xs">
                        {req.deliveryUrl && (
                          <div className="flex flex-wrap items-center gap-1.5">
                            <span className="text-[#94A3B8]">
                              {lang === 'ar' ? 'الرابط النهائي:' : 'Live URL:'}
                            </span>
                            <a
                              href={req.deliveryUrl}
                              target="_blank"
                              rel="noopener noreferrer"
                              dir="ltr"
                              className="inline-flex items-center gap-1 truncate font-mono text-[#22D3EE] hover:underline"
                            >
                              <span>{req.deliveryUrl}</span>
                              <ExternalLink className="h-3 w-3 shrink-0" />
                            </a>
                          </div>
                        )}
                        {req.deliveryNotes && (
                          <p className="whitespace-pre-line text-[#CBD5E1]">{req.deliveryNotes}</p>
                        )}
                      </div>
                    )}
                  </div>
                )}

                {req.receiptImage ? (
                  <div className="flex flex-wrap items-center gap-3 rounded-xl border border-[#6366F1]/20 bg-[#0B1020] p-3">
                    <button
                      type="button"
                      onClick={() =>
                        setPreviewReceipt({
                          url: req.receiptImage!,
                          title: `${req.clientName} — ${req.packageName[lang]}`,
                          subtitle: `${methodMeta[lang]}${req.amount ? ` · ${req.amount}` : ''}`,
                        })
                      }
                      className="group relative h-20 w-20 shrink-0 overflow-hidden rounded-lg border border-[#6366F1]/30 bg-[#121A33] cursor-pointer"
                      aria-label={
                        lang === 'ar'
                          ? 'عرض صورة إثبات التحويل بالحجم الكامل'
                          : 'View transfer receipt full size'
                      }
                    >
                      <img
                        src={req.receiptImage}
                        alt={
                          lang === 'ar'
                            ? 'صورة إثبات التحويل'
                            : 'Transfer receipt screenshot'
                        }
                        className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                      />
                      <span className="absolute inset-0 flex items-center justify-center bg-[#050814]/55 opacity-0 transition-opacity group-hover:opacity-100">
                        <ZoomIn className="h-5 w-5 text-white" />
                      </span>
                    </button>
                    <div className="min-w-0 flex-1 space-y-1">
                      <p className="flex items-center gap-1.5 text-xs font-semibold text-[#F1F5F9]">
                        <ImageIcon className="h-3.5 w-3.5 text-[#22D3EE]" />
                        <span>
                          {lang === 'ar'
                            ? 'صورة إثبات التحويل (اسكرين شوت)'
                            : 'Transfer Receipt Screenshot'}
                        </span>
                      </p>
                      <p className="text-[11px] text-[#94A3B8]">
                        {lang === 'ar'
                          ? 'اضغط لعرض الصورة بالحجم الكامل ومراجعة بيانات التحويل.'
                          : 'Click to inspect the screenshot full size.'}
                      </p>
                      <button
                        type="button"
                        onClick={() =>
                          setPreviewReceipt({
                            url: req.receiptImage!,
                            title: `${req.clientName} — ${req.packageName[lang]}`,
                            subtitle: `${methodMeta[lang]}${req.amount ? ` · ${req.amount}` : ''}`,
                          })
                        }
                        className="inline-flex h-7 items-center gap-1 rounded-md border border-[#6366F1]/35 bg-[#1B2547] px-2.5 text-[11px] font-medium text-[#F1F5F9] hover:border-[#22D3EE] cursor-pointer"
                      >
                        <ZoomIn className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'تكبير الصورة' : 'View Full Size'}</span>
                      </button>
                    </div>
                  </div>
                ) : (
                  <p className="rounded-lg border border-[#6366F1]/12 bg-[#0B1020]/60 px-3 py-2 text-[11px] text-[#64748B]">
                    {lang === 'ar'
                      ? 'طلب قديم بدون مرفق (قبل تفعيل إلزامية اسكرين التحويل).'
                      : 'Legacy order (no screenshot attached before it became required).'}
                  </p>
                )}
              </div>
            );
          })}
        </div>
      )}

      {previewReceipt && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label={previewReceipt.title}
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/90 p-3 sm:p-6 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setPreviewReceipt(null);
          }}
        >
          <div className="flex max-h-[92vh] w-full max-w-3xl flex-col overflow-hidden rounded-2xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/70">
            <div className="flex items-start justify-between gap-4 border-b border-[#6366F1]/20 px-5 py-3.5">
              <div className="min-w-0">
                <h3 className="truncate text-sm font-bold text-[#F1F5F9]">
                  {previewReceipt.title}
                </h3>
                <p className="mt-0.5 text-xs text-[#94A3B8]">{previewReceipt.subtitle}</p>
              </div>
              <button
                type="button"
                onClick={() => setPreviewReceipt(null)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
            <div className="flex-1 overflow-auto bg-[#0B1020] p-4 flex items-center justify-center">
              <img
                src={previewReceipt.url}
                alt={previewReceipt.title}
                className="max-h-[75vh] w-auto max-w-full rounded-lg object-contain"
              />
            </div>
          </div>
        </div>
      )}
      {composer && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/88 p-3 sm:p-6 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget) setComposer(null);
          }}
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/70 overflow-hidden">
            <div className="flex items-start justify-between gap-4 border-b border-[#6366F1]/20 px-5 py-4">
              <div>
                <h3 className="text-sm font-bold text-[#F1F5F9]">
                  {lang === 'ar'
                    ? `إرسال رسالة جاهزة إلى ${composer.req.clientName}`
                    : `Send Template to ${composer.req.clientName}`}
                </h3>
                <p dir="ltr" className="mt-0.5 text-xs text-[#94A3B8] font-mono">
                  {composer.req.clientPhone}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setComposer(null)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex flex-wrap gap-1.5">
                {(
                  [
                    {key: 'verified', ar: 'تفعيل الباقة', en: 'Activated'},
                    {key: 'completed', ar: 'تم التنفيذ', en: 'Completed'},
                    {key: 'rejected', ar: 'رفض / مراجعة', en: 'Rejected'},
                    {key: 'followUp', ar: 'متابعة', en: 'Follow-Up'},
                  ] as Array<{key: WhatsAppTemplateKey; ar: string; en: string}>
                ).map((t) => (
                  <button
                    key={t.key}
                    type="button"
                    onClick={() => openTemplateComposer(composer.req, t.key)}
                    className={`h-8 rounded-lg border px-3 text-xs font-medium cursor-pointer transition-colors ${
                      composer.templateKey === t.key
                        ? 'border-[#22D3EE]/70 bg-[#1B2547] text-[#F1F5F9]'
                        : 'border-[#6366F1]/25 bg-[#0B1020] text-[#94A3B8] hover:text-[#F1F5F9]'
                    }`}
                  >
                    {t[lang]}
                  </button>
                ))}
              </div>

              <textarea
                rows={6}
                maxLength={2000}
                value={composer.message}
                onChange={(e) => setComposer({...composer, message: e.target.value})}
                className={fieldClass}
              />

              <div className="flex flex-wrap gap-2.5">
                {waConnected && (
                  <button
                    type="button"
                    disabled={sendingTemplate || !composer.message.trim()}
                    onClick={() => void handleSendComposerBackground()}
                    className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg brand-gradient-bg px-4 text-xs font-semibold text-[#F1F5F9] disabled:opacity-50 cursor-pointer"
                  >
                    {sendingTemplate ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin" />
                    ) : (
                      <Send className="h-3.5 w-3.5" />
                    )}
                    <span>{lang === 'ar' ? 'إرسال تلقائي الآن' : 'Auto-Send Now'}</span>
                  </button>
                )}
                <a
                  href={buildWhatsAppUrl(composer.req.clientPhone, composer.message)}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-10 flex-1 items-center justify-center gap-1.5 rounded-lg bg-[#25D366] px-4 text-xs font-semibold text-[#052E16] hover:bg-[#1DA851] hover:text-white transition-colors"
                >
                  <WhatsAppIcon className="h-4 w-4" />
                  <span>{lang === 'ar' ? 'إرسال عبر واتساب' : 'Send on WhatsApp'}</span>
                </a>
                <button
                  type="button"
                  disabled={!composer.message.trim()}
                  onClick={() => void handleCopyComposerMessage()}
                  className="inline-flex h-10 items-center justify-center gap-1.5 rounded-lg border border-[#6366F1]/35 bg-[#1B2547] px-4 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] disabled:opacity-50 cursor-pointer"
                >
                  {copiedMessage ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-400" />
                      <span>{lang === 'ar' ? 'تم النسخ' : 'Copied'}</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'نسخ' : 'Copy'}</span>
                    </>
                  )}
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
      {deliveryModal && (
        <div
          role="dialog"
          aria-modal="true"
          className="fixed inset-0 z-50 flex items-center justify-center bg-[#050814]/88 p-3 sm:p-6 backdrop-blur-sm"
          onClick={(e) => {
            if (e.target === e.currentTarget && !savingDelivery) setDeliveryModal(null);
          }}
        >
          <form
            onSubmit={handleSaveDelivery}
            className="w-full max-w-lg overflow-hidden rounded-2xl border border-emerald-500/40 bg-[#121A33] shadow-2xl shadow-black/70"
          >
            <div className="flex items-start justify-between gap-4 border-b border-[#6366F1]/20 px-5 py-4">
              <div>
                <h3 className="text-base font-bold text-[#F1F5F9]">
                  {lang === 'ar'
                    ? `تسليم مشروع ${deliveryModal.req.clientName}`
                    : `Deliver Project for ${deliveryModal.req.clientName}`}
                </h3>
                <p className="mt-0.5 text-xs text-[#94A3B8]">
                  {lang === 'ar'
                    ? 'أضف رابط الموقع النهائي وملاحظات التسليم لتظهر مباشرة للعميل داخل بوابته.'
                    : 'Share the live site URL and handoff notes directly in the client portal.'}
                </p>
              </div>
              <button
                type="button"
                disabled={savingDelivery}
                onClick={() => setDeliveryModal(null)}
                aria-label={lang === 'ar' ? 'إغلاق' : 'Close'}
                className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
              >
                <X className="h-4 w-4" />
              </button>
            </div>

            <div className="space-y-4 p-5">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {lang === 'ar' ? 'رابط الموقع النهائي (اختياري)' : 'Final Website URL (optional)'}
                </label>
                <input
                  type="url"
                  dir="ltr"
                  maxLength={500}
                  value={deliveryModal.deliveryUrl}
                  onChange={(e) =>
                    setDeliveryModal({...deliveryModal, deliveryUrl: e.target.value})
                  }
                  placeholder="https://example.com"
                  className={fieldClass}
                />
              </div>

              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#CBD5E1]">
                  {lang === 'ar'
                    ? 'روابط إضافية أو ملاحظات التسليم (اختياري)'
                    : 'Handoff Links or Notes (optional)'}
                </label>
                <textarea
                  rows={4}
                  maxLength={1000}
                  value={deliveryModal.deliveryNotes}
                  onChange={(e) =>
                    setDeliveryModal({...deliveryModal, deliveryNotes: e.target.value})
                  }
                  placeholder={
                    lang === 'ar'
                      ? 'مثال: رابط لوحة التحكم، بيانات الدخول، أو رابط الملفات على Google Drive...'
                      : 'Example: admin panel link, handoff notes, or Drive folder link...'
                  }
                  className={fieldClass}
                />
              </div>

              <div className="flex flex-wrap gap-2.5 pt-1">
                <button
                  type="submit"
                  disabled={savingDelivery}
                  className="inline-flex h-10 flex-1 items-center justify-center gap-2 rounded-xl bg-emerald-500 px-4 text-xs font-bold text-[#052E16] hover:bg-emerald-400 disabled:opacity-60 cursor-pointer"
                >
                  {savingDelivery ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <CheckCircle2 className="h-4 w-4" />
                  )}
                  <span>
                    {lang === 'ar' ? 'تأكيد التسليم وحفظ البيانات' : 'Confirm Delivery & Save'}
                  </span>
                </button>
                <button
                  type="button"
                  disabled={savingDelivery}
                  onClick={() => setDeliveryModal(null)}
                  className="h-10 rounded-xl border border-[#6366F1]/30 px-4 text-xs text-[#94A3B8] hover:text-[#F1F5F9] cursor-pointer"
                >
                  {lang === 'ar' ? 'إلغاء' : 'Cancel'}
                </button>
              </div>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
