import React, {useEffect, useState} from 'react';
import {AlertCircle, CheckCircle2, Loader2, Percent, Plus, Save, Tag, Trash2, X} from 'lucide-react';
import type {FaqItem, PackageItem, ServiceItem} from '../../data/portfolioData';
import {
  saveSiteSettingsAdmin,
  type SiteSettingsDoc,
} from '../../lib/portfolioService';
import {
  applyPercentDiscount,
  computeDiscountPercent,
  formatPackagePrice,
} from '../../lib/priceFormatter';
import {useLanguage} from '../../context/LanguageContext';

interface SiteSettingsTabProps {
  initialSettings: SiteSettingsDoc;
  initialSection?: 'contact' | 'services' | 'packages' | 'faq';
  onSaved: () => Promise<void>;
}

export const SiteSettingsTab: React.FC<SiteSettingsTabProps> = ({
  initialSettings,
  initialSection = 'contact',
  onSaved,
}) => {
  const {lang} = useLanguage();
  const [section, setSection] = useState<'contact' | 'services' | 'packages' | 'faq'>(
    initialSection,
  );
  const [contact, setContact] = useState(initialSettings.contact);
  const [services, setServices] = useState<ServiceItem[]>(initialSettings.services);
  const [packages, setPackages] = useState<PackageItem[]>(initialSettings.packages);
  const [faq, setFaq] = useState<FaqItem[]>(initialSettings.faq);
  const [bulkDiscountPct, setBulkDiscountPct] = useState<number>(20);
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

  const persistAllSettings = async (
    nextPackages: PackageItem[],
    successMsgAr: string,
    successMsgEn: string,
  ) => {
    // Validate required localized fields matching firestore.rules
    const invalidPkg = nextPackages.find(
      (p) =>
        !p.name.ar.trim() ||
        !p.name.en.trim() ||
        !p.summary.ar.trim() ||
        !p.summary.en.trim(),
    );
    if (invalidPkg) {
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'يرجى تعبئة اسم الباقة والوصف بالعربي والإنجليزي أولاً قبل الحفظ.'
            : 'Please fill in package name and summary in both Arabic and English before saving.',
      });
      return false;
    }

    setSaving(true);
    setFeedback(null);
    try {
      await saveSiteSettingsAdmin({contact, services, packages: nextPackages, faq});
      setDirty(false);
      await onSaved();
      setFeedback({
        type: 'success',
        text: lang === 'ar' ? successMsgAr : successMsgEn,
      });
      return true;
    } catch (err) {
      console.error(err);
      setFeedback({
        type: 'error',
        text:
          lang === 'ar'
            ? 'تعذر حفظ الإعدادات. تأكد من صلاحيات المسؤول واتصال الإنترنت وحاول مجدداً.'
            : 'Failed to save settings. Check admin permissions and connection, then try again.',
      });
      return false;
    } finally {
      setSaving(false);
    }
  };

  const handleApplyDiscountToAll = (pct: number) => {
    const safePct = Math.min(95, Math.max(1, Math.round(pct)));
    const nextPackages = packages.map((p) => {
      const computed = applyPercentDiscount(p.price, safePct);
      return {
        ...p,
        showPrice: true,
        discountEnabled: true,
        discountPrice: {
          ar: computed.ar || p.discountPrice?.ar || '',
          en: computed.en || p.discountPrice?.en || '',
        },
        discountLabel: {
          ar: `خصم ${safePct}%`,
          en: `${safePct}% OFF`,
        },
      };
    });
    setPackages(nextPackages);
    void persistAllSettings(
      nextPackages,
      `تم تطبيق وحفظ خصم ${safePct}% على كل الباقات وظهوره فوراً في الموقع!`,
      `Applied and saved ${safePct}% discount to all packages — live on the site now!`,
    );
  };

  const handleClearAllDiscounts = () => {
    const nextPackages = packages.map((p) => ({...p, discountEnabled: false}));
    setPackages(nextPackages);
    void persistAllSettings(
      nextPackages,
      'تم إلغاء وحفظ إزالة الخصم من كل الباقات وتحديث الموقع فوراً!',
      'Removed and saved discounts from all packages — live on the site now!',
    );
  };

  const handleTogglePackageDiscount = (idx: number, enable: boolean) => {
    const nextPackages = packages.map((p, i) => {
      if (i !== idx) return p;
      if (!enable) return {...p, discountEnabled: false};
      const safePct = Math.min(95, Math.max(1, Math.round(bulkDiscountPct || 20)));
      const computed = applyPercentDiscount(p.price, safePct);
      return {
        ...p,
        discountEnabled: true,
        showPrice: true,
        discountPrice: {
          ar: p.discountPrice?.ar?.trim() || computed.ar,
          en: p.discountPrice?.en?.trim() || computed.en,
        },
      };
    });
    setPackages(nextPackages);
    void persistAllSettings(
      nextPackages,
      enable
        ? 'تم تفعيل وحفظ الخصم على الباقة وظهوره فوراً في الموقع!'
        : 'تم إلغاء وحفظ إزالة الخصم عن الباقة وتحديث الموقع فوراً!',
      enable
        ? 'Discount enabled and saved — live on the site now!'
        : 'Discount removed and saved — live on the site now!',
    );
  };

  const handleSave = async () => {
    await persistAllSettings(
      packages,
      'تم حفظ وتطبيق إعدادات الباقات والخصومات فوراً على الموقع!',
      'Settings and package discounts saved and applied live!',
    );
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

      {/* Packages */}
      {section === 'packages' && (
        <div className="space-y-5">
          {/* Quick Apply Discount to ALL Packages */}
          <div className="theme-card rounded-2xl border border-[#22D3EE]/35 bg-[#121A33] p-5 space-y-4">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex items-center gap-3">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-[#22D3EE]/40 bg-[#22D3EE]/10 text-[#22D3EE]">
                  <Tag className="h-5 w-5" />
                </div>
                <div>
                  <h3 className="text-sm font-bold text-[#F1F5F9]">
                    {lang === 'ar'
                      ? 'تطبيق خصم سريع على كل الباقات'
                      : 'Quick Discount for All Packages'}
                  </h3>
                  <p className="text-xs text-[#94A3B8]">
                    {lang === 'ar'
                      ? 'اختر نسبة الخصم لتطبيقها على كل الباقات بضغطة واحدة، أو استخدم زر «تطبيق خصم» على أي باقة بالأسفل.'
                      : 'Pick a percentage to discount every package at once, or click "Apply Discount" on any card below.'}
                  </p>
                </div>
              </div>

              <div className="flex flex-wrap items-center gap-2">
                <div className="flex items-center gap-1.5 rounded-lg border border-[#6366F1]/30 bg-[#0B1020] px-2.5 h-10">
                  <input
                    type="number"
                    min={1}
                    max={95}
                    value={bulkDiscountPct}
                    onChange={(e) => setBulkDiscountPct(Number(e.target.value) || 0)}
                    aria-label={lang === 'ar' ? 'نسبة الخصم' : 'Discount percentage'}
                    className="w-14 bg-transparent text-center text-sm font-bold text-[#F1F5F9] focus:outline-none tabular-nums"
                  />
                  <span className="text-xs font-bold text-[#22D3EE]">%</span>
                </div>
                <button
                  type="button"
                  onClick={() => handleApplyDiscountToAll(bulkDiscountPct)}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg brand-gradient-bg px-4 text-xs font-semibold text-[#F1F5F9] hover:opacity-95 cursor-pointer"
                >
                  <Percent className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'تطبيق على كل الباقات' : 'Apply to All'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleClearAllDiscounts}
                  className="inline-flex h-10 items-center gap-1.5 rounded-lg border border-rose-500/35 bg-rose-500/10 px-3.5 text-xs font-semibold text-rose-300 hover:bg-rose-500/20 cursor-pointer"
                >
                  <X className="h-3.5 w-3.5" />
                  <span>{lang === 'ar' ? 'إلغاء كل الخصومات' : 'Clear All'}</span>
                </button>
              </div>
            </div>

            <div className="flex flex-wrap items-center gap-2 pt-1">
              <span className="text-[11px] text-[#94A3B8]">
                {lang === 'ar' ? 'نسب جاهزة:' : 'Presets:'}
              </span>
              {[10, 15, 20, 25, 30, 50].map((pct) => (
                <button
                  key={pct}
                  type="button"
                  onClick={() => {
                    setBulkDiscountPct(pct);
                    handleApplyDiscountToAll(pct);
                  }}
                  className={`h-7 rounded-md border px-2.5 text-[11px] font-bold tabular-nums transition cursor-pointer ${
                    bulkDiscountPct === pct
                      ? 'border-[#22D3EE] bg-[#22D3EE]/20 text-[#22D3EE]'
                      : 'border-[#6366F1]/25 bg-[#0B1020] text-[#CBD5E1] hover:border-[#22D3EE]/60 hover:text-[#22D3EE]'
                  }`}
                >
                  {lang === 'ar' ? `خصم ${pct}%` : `${pct}% OFF`}
                </button>
              ))}
            </div>
          </div>

          {packages.map((pkg, idx) => (
            <div
              key={pkg.id}
              className={`theme-card space-y-4 rounded-2xl p-5 transition ${
                pkg.discountEnabled ? 'ring-1 ring-[#22D3EE]/40' : ''
              }`}
            >
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex flex-wrap items-center gap-3 text-xs text-[#94A3B8]">
                  <span className="font-bold text-[#F1F5F9]">
                    {pkg.name[lang] || (lang === 'ar' ? `باقة #${idx + 1}` : `Package #${idx + 1}`)}
                  </span>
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

                <div className="flex flex-wrap items-center gap-2">
                  {pkg.discountEnabled ? (
                    <>
                      <span className="inline-flex h-8 items-center gap-1 rounded-md border border-[#22D3EE]/40 bg-[#22D3EE]/15 px-2.5 text-[11px] font-bold text-[#22D3EE]">
                        <Percent className="h-3 w-3" />
                        <span>{lang === 'ar' ? 'خصم مفعّل' : 'Discount Active'}</span>
                      </span>
                      <button
                        type="button"
                        disabled={saving}
                        onClick={() => handleTogglePackageDiscount(idx, false)}
                        className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-rose-500/40 bg-rose-500/15 px-3 text-xs font-semibold text-rose-200 hover:bg-rose-500/25 disabled:opacity-60 cursor-pointer"
                      >
                        <X className="h-3.5 w-3.5" />
                        <span>{lang === 'ar' ? 'إلغاء الخصم' : 'Remove Discount'}</span>
                      </button>
                    </>
                  ) : (
                    <button
                      type="button"
                      disabled={saving}
                      onClick={() => handleTogglePackageDiscount(idx, true)}
                      className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-[#22D3EE]/60 bg-[#22D3EE]/15 px-3.5 text-xs font-bold text-[#22D3EE] transition hover:bg-[#22D3EE]/25 disabled:opacity-60 cursor-pointer"
                    >
                      <Percent className="h-3.5 w-3.5" />
                      <span>{lang === 'ar' ? 'تطبيق خصم' : 'Apply Discount'}</span>
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => setPackages((prev) => prev.filter((_, i) => i !== idx))}
                    className="inline-flex h-8 items-center gap-1 rounded-lg px-2 text-xs text-red-400 hover:bg-red-950/30 hover:text-red-300 cursor-pointer"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{lang === 'ar' ? 'حذف' : 'Remove'}</span>
                  </button>
                </div>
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
                {(pkg.showPrice || pkg.discountEnabled) && (
                  <div className="sm:col-span-2 space-y-2">
                    <p className="text-[11px] text-[#94A3B8]">
                      {lang === 'ar'
                        ? 'السعر في النسخة العربية يُعرض بالجنيه المصري (ج.م)، وفي الإنجليزية بالدولار ($). لو أدخلت عملة واحدة أو كتبت $ في العربي سيتم التحويل تلقائياً (تقريباً 1$ = 54 ج.م).'
                        : 'Arabic displays EGP (ج.م) and English displays USD ($). If you fill only one side or put $ in Arabic, it auto-converts (~1 USD = 54 EGP).'}
                    </p>
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                        placeholder="السعر الأصلي بالجنيه (مثال: 5,000 ج.م)"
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
                        placeholder="Original Price USD (e.g. $100)"
                        className={fieldClass}
                      />
                    </div>

                    {/* Discount controls */}
                    {pkg.discountEnabled && (() => {
                      const previewOrig = formatPackagePrice(pkg.price, lang);
                      const previewDisc = formatPackagePrice(pkg.discountPrice, lang);
                      const previewPct =
                        previewOrig && previewDisc
                          ? computeDiscountPercent(previewOrig, previewDisc)
                          : null;
                      const customBadge = pkg.discountLabel?.[lang]?.trim();
                      const badgeText =
                        customBadge ||
                        (previewPct
                          ? lang === 'ar'
                            ? `خصم ${previewPct}%`
                            : `${previewPct}% OFF`
                          : lang === 'ar'
                            ? 'خصم خاص'
                            : 'Special Offer');

                      return (
                        <div className="mt-3 rounded-xl border border-[#22D3EE]/30 bg-[#0B1020]/70 p-4 space-y-3">
                          <div className="flex flex-wrap items-center justify-between gap-2">
                            <div className="inline-flex items-center gap-2 text-xs font-semibold text-[#F1F5F9]">
                              <Percent className="h-3.5 w-3.5 text-[#22D3EE]" />
                              <span>
                                {lang === 'ar'
                                  ? 'إعدادات الخصم (السعر بعد الخصم والشارة)'
                                  : 'Discount Settings (New Price & Badge)'}
                              </span>
                            </div>
                            <button
                              type="button"
                              onClick={() =>
                                setPackages((prev) =>
                                  prev.map((p, i) =>
                                    i === idx ? {...p, discountEnabled: false} : p,
                                  ),
                                )
                              }
                              className="text-[11px] font-medium text-rose-300 hover:text-rose-200 cursor-pointer"
                            >
                              {lang === 'ar' ? 'إلغاء الخصم' : 'Disable Discount'}
                            </button>
                          </div>

                          {!pkg.showPrice && (
                            <p className="text-[11px] text-amber-300">
                              {lang === 'ar'
                                ? 'ملاحظة: فعّل «إظهار السعر» بالأعلى ليظهر السعر والخصم للزوار.'
                                : 'Note: Check "Show Price" above so the price and discount appear to visitors.'}
                            </p>
                          )}

                          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
                            <input
                              type="text"
                              dir="rtl"
                              value={pkg.discountPrice?.ar || ''}
                              onChange={(e) =>
                                setPackages((prev) =>
                                  prev.map((p, i) =>
                                    i === idx
                                      ? {
                                          ...p,
                                          discountPrice: {
                                            ar: e.target.value,
                                            en: p.discountPrice?.en || '',
                                          },
                                        }
                                      : p,
                                  ),
                                )
                              }
                              placeholder="السعر بعد الخصم (مثال: 3,500 ج.م)"
                              className={fieldClass}
                            />
                            <input
                              type="text"
                              dir="ltr"
                              value={pkg.discountPrice?.en || ''}
                              onChange={(e) =>
                                setPackages((prev) =>
                                  prev.map((p, i) =>
                                    i === idx
                                      ? {
                                          ...p,
                                          discountPrice: {
                                            ar: p.discountPrice?.ar || '',
                                            en: e.target.value,
                                          },
                                        }
                                      : p,
                                  ),
                                )
                              }
                              placeholder="Discounted Price USD (e.g. $65)"
                              className={fieldClass}
                            />
                            <input
                              type="text"
                              dir="rtl"
                              maxLength={40}
                              value={pkg.discountLabel?.ar || ''}
                              onChange={(e) =>
                                setPackages((prev) =>
                                  prev.map((p, i) =>
                                    i === idx
                                      ? {
                                          ...p,
                                          discountLabel: {
                                            ar: e.target.value,
                                            en: p.discountLabel?.en || '',
                                          },
                                        }
                                      : p,
                                  ),
                                )
                              }
                              placeholder="شارة الخصم عربي (اختياري — مثال: عرض لفترة محدودة)"
                              className={fieldClass}
                            />
                            <input
                              type="text"
                              dir="ltr"
                              maxLength={40}
                              value={pkg.discountLabel?.en || ''}
                              onChange={(e) =>
                                setPackages((prev) =>
                                  prev.map((p, i) =>
                                    i === idx
                                      ? {
                                          ...p,
                                          discountLabel: {
                                            ar: p.discountLabel?.ar || '',
                                            en: e.target.value,
                                          },
                                        }
                                      : p,
                                  ),
                                )
                              }
                              placeholder="Discount badge EN (optional — e.g. Limited Offer)"
                              className={fieldClass}
                            />
                          </div>

                          {previewOrig && previewDisc && (
                            <div className="flex flex-wrap items-center gap-3 rounded-lg border border-[#6366F1]/25 bg-[#121A33] px-3.5 py-2.5">
                              <span className="text-[11px] text-[#94A3B8]">
                                {lang === 'ar' ? 'معاينة على الموقع:' : 'Live preview:'}
                              </span>
                              <div className="flex flex-col">
                                <div className="flex items-center gap-2">
                                  <span className="text-xs text-[#94A3B8] line-through tabular-nums">
                                    {previewOrig}
                                  </span>
                                  <span className="rounded-md border border-rose-500/35 bg-rose-500/15 px-2 py-0.5 text-[10px] font-bold text-rose-300">
                                    {badgeText}
                                  </span>
                                </div>
                                <span className="text-base font-bold brand-gradient-text tabular-nums">
                                  {previewDisc}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>
                      );
                    })()}
                  </div>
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
