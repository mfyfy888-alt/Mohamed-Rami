import React, {useState} from 'react';
import {AlertCircle, CheckCircle2, Loader2, Plus, Save, Trash2} from 'lucide-react';
import type {FaqItem, PackageItem, ServiceItem} from '../../data/portfolioData';
import {
  saveSiteSettingsAdmin,
  type SiteSettingsDoc,
} from '../../lib/portfolioService';
import {useLanguage} from '../../context/LanguageContext';

interface SiteSettingsTabProps {
  initialSettings: SiteSettingsDoc;
  onSaved: () => Promise<void>;
}

export const SiteSettingsTab: React.FC<SiteSettingsTabProps> = ({
  initialSettings,
  onSaved,
}) => {
  const {lang} = useLanguage();
  const [section, setSection] = useState<'contact' | 'services' | 'packages' | 'faq'>('contact');
  const [contact, setContact] = useState(initialSettings.contact);
  const [services, setServices] = useState<ServiceItem[]>(initialSettings.services);
  const [packages, setPackages] = useState<PackageItem[]>(initialSettings.packages);
  const [faq, setFaq] = useState<FaqItem[]>(initialSettings.faq);
  const [saving, setSaving] = useState(false);
  const [feedback, setFeedback] = useState<{type: 'success' | 'error'; text: string} | null>(null);

  const handleSave = async () => {
    setSaving(true);
    setFeedback(null);
    try {
      await saveSiteSettingsAdmin({contact, services, packages, faq});
      await onSaved();
      setFeedback({
        type: 'success',
        text:
          lang === 'ar'
            ? 'تم حفظ إعدادات الموقع بنجاح.'
            : 'Site settings saved successfully.',
      });
    } catch (err) {
      console.error(err);
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر حفظ الإعدادات. تحقق من الحقول وصلاحيات الحساب.'
            : 'Failed to save settings. Please check the fields and admin permissions.',
      });
    } finally {
      setSaving(false);
    }
  };

  const fieldClass =
    'w-full rounded-lg border border-[#6366F1]/25 bg-[#0B1020] px-3.5 py-2.5 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none';

  const tabs: {id: 'contact' | 'services' | 'packages' | 'faq'; label: {ar: string; en: string}}[] = [
    {id: 'contact', label: {ar: 'روابط التواصل', en: 'Contact Links'}},
    {id: 'services', label: {ar: 'الخدمات', en: 'Services'}},
    {id: 'packages', label: {ar: 'الباقات', en: 'Packages'}},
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
                placeholder="201153925722"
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
                placeholder="01153925722"
                className={fieldClass}
              />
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

      {/* Packages */}
      {section === 'packages' && (
        <div className="space-y-4">
          {packages.map((pkg, idx) => (
            <div key={pkg.id} className="theme-card space-y-4 rounded-2xl p-5">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-4 text-xs text-[#94A3B8]">
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(pkg.recommended)}
                      onChange={(e) =>
                        setPackages((prev) =>
                          prev.map((p, i) => (i === idx ? {...p, recommended: e.target.checked} : p)),
                        )
                      }
                      className="accent-[#6366F1]"
                    />
                    <span>{lang === 'ar' ? 'الأكثر طلباً' : 'Most Requested'}</span>
                  </label>
                  <label className="inline-flex items-center gap-2 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={Boolean(pkg.showPrice)}
                      onChange={(e) =>
                        setPackages((prev) =>
                          prev.map((p, i) => (i === idx ? {...p, showPrice: e.target.checked} : p)),
                        )
                      }
                      className="accent-[#6366F1]"
                    />
                    <span>{lang === 'ar' ? 'إظهار السعر' : 'Show Price'}</span>
                  </label>
                </div>
                <button
                  type="button"
                  onClick={() => setPackages((prev) => prev.filter((_, i) => i !== idx))}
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
                  value={pkg.name.ar}
                  onChange={(e) =>
                    setPackages((prev) =>
                      prev.map((p, i) => (i === idx ? {...p, name: {...p.name, ar: e.target.value}} : p)),
                    )
                  }
                  placeholder="اسم الباقة (عربي)"
                  className={fieldClass}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={pkg.name.en}
                  onChange={(e) =>
                    setPackages((prev) =>
                      prev.map((p, i) => (i === idx ? {...p, name: {...p.name, en: e.target.value}} : p)),
                    )
                  }
                  placeholder="Package Name (English)"
                  className={fieldClass}
                />
                <input
                  type="text"
                  dir="rtl"
                  value={pkg.summary.ar}
                  onChange={(e) =>
                    setPackages((prev) =>
                      prev.map((p, i) =>
                        i === idx ? {...p, summary: {...p.summary, ar: e.target.value}} : p,
                      ),
                    )
                  }
                  placeholder="الوصف (عربي)"
                  className={fieldClass}
                />
                <input
                  type="text"
                  dir="ltr"
                  value={pkg.summary.en}
                  onChange={(e) =>
                    setPackages((prev) =>
                      prev.map((p, i) =>
                        i === idx ? {...p, summary: {...p.summary, en: e.target.value}} : p,
                      ),
                    )
                  }
                  placeholder="Summary (English)"
                  className={fieldClass}
                />
                {pkg.showPrice && (
                  <>
                    <input
                      type="text"
                      dir="rtl"
                      value={pkg.price?.ar || ''}
                      onChange={(e) =>
                        setPackages((prev) =>
                          prev.map((p, i) =>
                            i === idx
                              ? {...p, price: {ar: e.target.value, en: p.price?.en || ''}}
                              : p,
                          ),
                        )
                      }
                      placeholder="السعر (عربي)"
                      className={fieldClass}
                    />
                    <input
                      type="text"
                      dir="ltr"
                      value={pkg.price?.en || ''}
                      onChange={(e) =>
                        setPackages((prev) =>
                          prev.map((p, i) =>
                            i === idx
                              ? {...p, price: {ar: p.price?.ar || '', en: e.target.value}}
                              : p,
                          ),
                        )
                      }
                      placeholder="Price (English)"
                      className={fieldClass}
                    />
                  </>
                )}
                <textarea
                  rows={4}
                  dir="rtl"
                  value={pkg.features.ar.join('\n')}
                  onChange={(e) =>
                    setPackages((prev) =>
                      prev.map((p, i) =>
                        i === idx
                          ? {...p, features: {...p.features, ar: e.target.value.split('\n')}}
                          : p,
                      ),
                    )
                  }
                  placeholder="المميزات (ميزة في كل سطر)"
                  className={fieldClass}
                />
                <textarea
                  rows={4}
                  dir="ltr"
                  value={pkg.features.en.join('\n')}
                  onChange={(e) =>
                    setPackages((prev) =>
                      prev.map((p, i) =>
                        i === idx
                          ? {...p, features: {...p.features, en: e.target.value.split('\n')}}
                          : p,
                      ),
                    )
                  }
                  placeholder="Features (one per line)"
                  className={fieldClass}
                />
              </div>
            </div>
          ))}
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
