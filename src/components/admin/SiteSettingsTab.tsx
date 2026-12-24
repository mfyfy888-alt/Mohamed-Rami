import React, {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2, Loader2, Plus, Save, Trash2} from 'lucide-react';
import type {FaqItem, PackageItem, ServiceItem} from '../../data/portfolioData';
import {
  saveSiteSettingsAdmin,
  type SiteSettingsDoc,
} from '../../lib/portfolioService';
import {useLanguage} from '../../context/LanguageContext';

interface SiteSettingsTabProps {
  initialSettings: SiteSettingsDoc;
  initialSection?: 'contact' | 'services' | 'faq';
  onSaved: () => Promise<void>;
}

export const SiteSettingsTab: React.FC<SiteSettingsTabProps> = ({
  initialSettings,
  initialSection = 'contact',
  onSaved,
}) => {
  const {lang} = useLanguage();
  const [section, setSection] = useState<'contact' | 'services' | 'faq'>(
    initialSection,
  );
  const [contact, setContact] = useState(initialSettings.contact);
  const [services, setServices] = useState<ServiceItem[]>(initialSettings.services);
  const [packages, setPackages] = useState<PackageItem[]>(initialSettings.packages);
  const [faq, setFaq] = useState<FaqItem[]>(initialSettings.faq);
  const [saving, setSaving] = useState(false);
  const [dirty, setDirty] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  useEffect(() => {
    if (dirty) return;
    setContact(initialSettings.contact);
    setServices(initialSettings.services);
    setPackages(initialSettings.packages);
    setFaq(initialSettings.faq);
  }, [initialSettings, dirty]);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await saveSiteSettingsAdmin({contact, services, packages, faq});
      setDirty(false);
      await onSaved();
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم حفظ الإعدادات وتطبيقها فوراً على الموقع!'
            : 'Settings saved and applied live!',
      });
    } catch (err) {
      console.error(err);
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر حفظ الإعدادات. تأكد من صلاحيات المسؤول واتصال الإنترنت وحاول مجدداً.'
            : 'Failed to save settings. Check admin permissions and connection, then try again.',
      });
    } finally {
      setSaving(false);
    }
  };

  const fieldClass =
    'w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none';

  const tabs: {id: 'contact' | 'services' | 'faq'; label: {ar: string; en: string}}[] = [
    {id: 'contact', label: {ar: 'روابط التواصل', en: 'Contact Links'}},
    {id: 'services', label: {ar: 'الخدمات', en: 'Services'}},
    {id: 'faq', label: {ar: 'الأسئلة الشائعة', en: 'FAQ'}},
  ];

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-1 rounded-lg border border-[#6366F1]/18 bg-[#121A33] p-1">
          {tabs.map((tab) => (
            <button
              key={tab.id}
              type="button"
              onClick={() => setSection(tab.id)}
              className={`h-9 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                section === tab.id
                  ? 'brand-gradient-bg text-[#F1F5F9] font-semibold'
                  : 'text-[#94A3B8] hover:text-[#818CF8]'
              }`}
            >
              {tab.label[lang]}
            </button>
          ))}
        </div>

        <button
          type="button"
          disabled={saving}
          onClick={handleSave}
          className="inline-flex h-10 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] disabled:opacity-60 cursor-pointer"
        >
          {saving ? (
            <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
          ) : (
            <Save className="h-4 w-4" aria-hidden="true" />
          )}
          <span>{lang === 'ar' ? 'حفظ التغييرات' : 'Save Changes'}</span>
        </button>
      </div>

      {feedback && (
        <div
          role={feedback.type === 'error' ? 'alert' : 'status'}
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm ${
            feedback.type === 'success'
              ? 'border-[#25D366]/40 bg-[#25D366]/10 text-[#E2E8F0]'
              : 'border-red-500/40 bg-red-950/30 text-red-300'
          }`}
        >
          {feedback.type === 'success' ? (
            <CheckCircle2 className="h-4 w-4 shrink-0 text-[#25D366]" />
          ) : (
            <AlertCircle className="h-4 w-4 shrink-0" />
          )}
          <span>{feedback.text}</span>
        </div>
      )}

      {/* Contact Links */}
      {section === 'contact' && (
        <div className="theme-card space-y-5 rounded-2xl p-6">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar'
                  ? 'رقم واتساب الدولي (بدون +)'
                  : 'WhatsApp International Number (no +)'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={contact.whatsappNumberIntl}
                onChange={(e) =>
                  setContact({...contact, whatsappNumberIntl: e.target.value.replace(/[^\d]/g, '')})
                }
                placeholder="201556473465"
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'رقم الهاتف المعروض' : 'Display Phone Number'}
              </label>
              <input
                type="text"
                dir="ltr"
                value={contact.phoneDisplay}
                onChange={(e) => setContact({...contact, phoneDisplay: e.target.value})}
                placeholder="01556473465"
                className={fieldClass}
              />
            </div>
          </div>

          <div className="rounded-xl border border-[#25D366]/25 bg-[#25D366]/5 p-4 space-y-3">
            <div>
              <h3 className="text-xs font-bold text-[#25D366]">
                {lang === 'ar'
                  ? 'رقم واتساب بيزنس الخاص بالدعم الفني (اختياري)'
                  : 'Dedicated Support WhatsApp Business Number (optional)'}
              </h3>
              <p className="mt-0.5 text-[11px] text-[#94A3B8]">
                {lang === 'ar'
                  ? 'أي عميل يضغط على واتساب داخل زر الدعم الفني أو تجديد دعم الباقة هيتوجّه مباشرة للرقم ده فوراً بدون ريفرش. لو سبته فاضي هيستخدم رقم التواصل الأساسي تلقائياً.'
                  : 'Clients clicking WhatsApp inside Support or support-renewal buttons go straight to this number live with no refresh. Leave empty to use the main number.'}
              </p>
            </div>
            <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                  {lang === 'ar'
                    ? 'رقم واتساب بيزنس للدعم (دولي بدون +)'
                    : 'Support WhatsApp Business (intl, no +)'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={contact.supportWhatsappNumberIntl || ''}
                  onChange={(e) => {
                    setDirty(true);
                    setContact({
                      ...contact,
                      supportWhatsappNumberIntl: e.target.value.replace(/[^\d]/g, ''),
                    });
                  }}
                  placeholder="201xxxxxxxxx"
                  className={fieldClass}
                />
              </div>
              <div>
                <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                  {lang === 'ar'
                    ? 'رقم الدعم المعروض للعميل'
                    : 'Support Display Phone'}
                </label>
                <input
                  type="text"
                  dir="ltr"
                  value={contact.supportPhoneDisplay || ''}
                  onChange={(e) => {
                    setDirty(true);
                    setContact({...contact, supportPhoneDisplay: e.target.value});
                  }}
                  placeholder="01xxxxxxxxx"
                  className={fieldClass}
                />
              </div>
            </div>
          </div>

          <div>
            <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
              {lang === 'ar' ? 'رابط صفحة فيسبوك' : 'Facebook URL'}
            </label>
            <input
              type="url"
              dir="ltr"
              value={contact.facebookUrl}
              onChange={(e) => setContact({...contact, facebookUrl: e.target.value})}
              className={fieldClass}
            />
          </div>

          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'رسالة واتساب الافتراضية (عربي)' : 'Default WhatsApp Greeting (Arabic)'}
              </label>
              <textarea
                rows={2}
                dir="rtl"
                value={contact.defaultWhatsappMessage.ar}
                onChange={(e) =>
                  setContact({
                    ...contact,
                    defaultWhatsappMessage: {...contact.defaultWhatsappMessage, ar: e.target.value},
                  })
                }
                className={fieldClass}
              />
            </div>
            <div>
              <label className="mb-1.5 block text-xs font-medium text-[#E2E8F0]">
                {lang === 'ar' ? 'رسالة واتساب الافتراضية (إنجليزي)' : 'Default WhatsApp Greeting (English)'}
              </label>
              <textarea
                rows={2}
                dir="ltr"
                value={contact.defaultWhatsappMessage.en}
                onChange={(e) =>
                  setContact({
                    ...contact,
                    defaultWhatsappMessage: {...contact.defaultWhatsappMessage, en: e.target.value},
                  })
                }
                className={fieldClass}
              />
            </div>
          </div>
        </div>
      )}

      {/* Services */}
      {section === 'services' && (
        <div className="space-y-4">
          {services.map((service, idx) => (
            <div key={service.id} className="theme-card space-y-3 rounded-2xl p-5">
              <div className="flex items-center justify-between gap-4">
                <select
                  value={service.icon}
                  onChange={(e) =>
                    setServices((prev) =>
                      prev.map((s, i) =>
                        i === idx ? {...s, icon: e.target.value as ServiceItem['icon']} : s,
                      ),
                    )
                  }
                  className="rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3 py-1.5 text-xs text-[#818CF8]"
                >
                  <option value="utensils">Restaurant / Menu</option>
                  <option value="globe">Website / Globe</option>
                  <option value="layout">Dashboard / Layout</option>
                  <option value="languages">Bilingual / Languages</option>
                  <option value="message">WhatsApp / Message</option>
                </select>
                <button
                  type="button"
                  onClick={() => setServices((prev) => prev.filter((_, i) => i !== idx))}
                  className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'حذف' : 'Remove'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  dir="rtl"
                  value={service.title.ar}
                  onChange={(e) =>
                    setServices((prev) =>
                      prev.map((s, i) => (i === idx ? {...s, title: {...s.title, ar: e.target.value}} : s)),
                    )
                  }
                  placeholder="العنوان (عربي)"
                  className={fieldClass}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={service.title.en}
                  onChange={(e) =>
                    setServices((prev) =>
                      prev.map((s, i) => (i === idx ? {...s, title: {...s.title, en: e.target.value}} : s)),
                    )
                  }
                  placeholder="Title (English)"
                  className={fieldClass}
                />
                <textarea
                  rows={2}
                  dir="rtl"
                  value={service.description.ar}
                  onChange={(e) =>
                    setServices((prev) =>
                      prev.map((s, i) =>
                        i === idx ? {...s, description: {...s.description, ar: e.target.value}} : s,
                      ),
                    )
                  }
                  placeholder="الوصف (عربي)"
                  className={fieldClass}
                />
                <textarea
                  rows={2}
                  dir="ltr"
                  value={service.description.en}
                  onChange={(e) =>
                    setServices((prev) =>
                      prev.map((s, i) =>
                        i === idx ? {...s, description: {...s.description, en: e.target.value}} : s,
                      ),
                    )
                  }
                  placeholder="Description (English)"
                  className={fieldClass}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setServices((prev) => [
                ...prev,
                {
                  id: `service-${Date.now()}`,
                  icon: 'globe',
                  title: {ar: '', en: ''},
                  description: {ar: '', en: ''},
                },
              ])
            }
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#6366F1]/35 bg-[#121A33] px-4 text-xs font-semibold text-[#818CF8] hover:border-[#6366F1] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'ar' ? 'إضافة خدمة' : 'Add Service'}</span>
          </button>
        </div>
      )}

      {/* FAQ */}
      {section === 'faq' && (
        <div className="space-y-4">
          {faq.map((item, idx) => (
            <div key={item.id} className="theme-card space-y-3 rounded-2xl p-5">
              <div className="flex items-center justify-between">
                <span className="text-xs font-semibold text-[#6366F1] tabular-nums">
                  #{idx + 1}
                </span>
                <button
                  type="button"
                  onClick={() => setFaq((prev) => prev.filter((_, i) => i !== idx))}
                  className="inline-flex items-center gap-1 text-xs text-red-400 hover:text-red-300 cursor-pointer"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'حذف' : 'Remove'}</span>
                </button>
              </div>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                <input
                  type="text"
                  dir="rtl"
                  value={item.question.ar}
                  onChange={(e) =>
                    setFaq((prev) =>
                      prev.map((f, i) =>
                        i === idx ? {...f, question: {...f.question, ar: e.target.value}} : f,
                      ),
                    )
                  }
                  placeholder="السؤال (عربي)"
                  className={fieldClass}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={item.question.en}
                  onChange={(e) =>
                    setFaq((prev) =>
                      prev.map((f, i) =>
                        i === idx ? {...f, question: {...f.question, en: e.target.value}} : f,
                      ),
                    )
                  }
                  placeholder="Question (English)"
                  className={fieldClass}
                />
                <textarea
                  rows={3}
                  dir="rtl"
                  value={item.answer.ar}
                  onChange={(e) =>
                    setFaq((prev) =>
                      prev.map((f, i) =>
                        i === idx ? {...f, answer: {...f.answer, ar: e.target.value}} : f,
                      ),
                    )
                  }
                  placeholder="الإجابة (عربي)"
                  className={fieldClass}
                />
                <textarea
                  rows={3}
                  dir="ltr"
                  value={item.answer.en}
                  onChange={(e) =>
                    setFaq((prev) =>
                      prev.map((f, i) =>
                        i === idx ? {...f, answer: {...f.answer, en: e.target.value}} : f,
                      ),
                    )
                  }
                  placeholder="Answer (English)"
                  className={fieldClass}
                />
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() =>
              setFaq((prev) => [
                ...prev,
                {
                  id: `faq-${Date.now()}`,
                  question: {ar: '', en: ''},
                  answer: {ar: '', en: ''},
                },
              ])
            }
            className="inline-flex h-10 items-center gap-2 rounded-lg border border-[#6366F1]/35 bg-[#121A33] px-4 text-xs font-semibold text-[#818CF8] hover:border-[#6366F1] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{lang === 'ar' ? 'إضافة سؤال' : 'Add Question'}</span>
          </button>
        </div>
      )}
    </div>
  );
};
