import React, {useState} from 'react';
import {Link} from 'react-router-dom';
import {AlertCircle, Calendar, CheckCircle2, Lock, Phone} from 'lucide-react';
import {SITE_CONFIG, UI_TEXT} from '../../data/portfolioData';
import {useLanguage} from '../../context/LanguageContext';
import {useSiteData} from '../../context/SiteDataContext';
import {useClientAuth} from '../../context/ClientAuthContext';
import {trackAnalyticsEvent} from '../../lib/analyticsService';
import {triggerBookingModal} from '../../lib/bookingEvents';
import {FacebookIcon, WhatsAppIcon} from '../SocialIcons';
import {Reveal} from '../Reveal';

const RATE_LIMIT_KEY = 'mohamed_rami_last_submit_ts';
const RATE_LIMIT_MS = 15000;

export const ContactSection: React.FC = () => {
  const {lang} = useLanguage();
  const {settings, buildDynamicWhatsAppUrl} = useSiteData();
  const {user, openAuthModal} = useClientAuth();
  const [name, setName] = useState(user?.displayName || '');
  const [phone, setPhone] = useState('');
  const [message, setMessage] = useState('');
  // Hidden honeypot field for basic spam protection
  const [website, setWebsite] = useState('');
  const [errors, setErrors] = useState<{name?: string; phone?: string; message?: string; form?: string}>({});
  const [preparedUrl, setPreparedUrl] = useState<string | null>(null);

  const directWhatsappUrl = buildDynamicWhatsAppUrl(
    settings.contact.defaultWhatsappMessage[lang],
  );
  const phoneHref = `tel:${settings.contact.phoneDisplay.replace(/[^\d+]/g, '')}`;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    setPreparedUrl(null);

    if (!user) {
      openAuthModal(
        lang === 'ar'
          ? 'سجّل الدخول بحساب Gmail أولاً لإرسال طلب مشروعك أو التواصل عبر النموذج.'
          : 'Sign in with Gmail first to submit your project inquiry.',
      );
      return;
    }

    // Silent drop if honeypot is populated by a bot
    if (website.trim().length > 0) {
      return;
    }

    // Client-side rate limiting
    try {
      const lastTs = Number(window.sessionStorage.getItem(RATE_LIMIT_KEY) || '0');
      const diff = Date.now() - lastTs;
      if (lastTs > 0 && diff < RATE_LIMIT_MS) {
        const remaining = Math.ceil((RATE_LIMIT_MS - diff) / 1000);
        setErrors({
          form: UI_TEXT.contact.errors.rateLimit[lang].replace('{seconds}', String(remaining)),
        });
        return;
      }
    } catch {
      // Ignore storage access errors
    }

    const nextErrors: {name?: string; phone?: string; message?: string} = {};
    const cleanName = name.trim();
    const cleanPhone = phone.trim();
    const cleanMessage = message.trim();

    if (cleanName.length < 2) {
      nextErrors.name = UI_TEXT.contact.errors.nameRequired[lang];
    }
    const digitsOnly = cleanPhone.replace(/[^\d]/g, '');
    if (digitsOnly.length < 8 || digitsOnly.length > 15) {
      nextErrors.phone = UI_TEXT.contact.errors.phoneRequired[lang];
    }
    if (cleanMessage.length < 10) {
      nextErrors.message = UI_TEXT.contact.errors.messageRequired[lang];
    }

    if (Object.keys(nextErrors).length > 0) {
      setErrors(nextErrors);
      return;
    }

    setErrors({});

    const composed = UI_TEXT.contact.composedMsg[lang]
      .replace('{name}', cleanName)
      .replace('{phone}', cleanPhone)
      .replace('{message}', cleanMessage);
    const whatsappHref = buildDynamicWhatsAppUrl(composed);

    try {
      window.sessionStorage.setItem(RATE_LIMIT_KEY, String(Date.now()));
    } catch {
      // Ignore storage errors
    }

    setPreparedUrl(whatsappHref);

    // Open via anchor click in a new tab (safe with popup policies and iframe environments)
    const link = document.createElement('a');
    link.href = whatsappHref;
    link.target = '_blank';
    link.rel = 'noopener noreferrer';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <section id="contact" className="scroll-mt-20 border-t border-[#6366F1]/12 bg-[#0B1020] py-14 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <div className="grid grid-cols-1 gap-8 sm:gap-10 lg:grid-cols-12 lg:gap-12">
          {/* Direct contact links */}
          <Reveal className="flex flex-col justify-between lg:col-span-5">
            <div>
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {UI_TEXT.contact.sectionTitle[lang]}
              </h2>
              <p className="mt-4 text-base leading-relaxed text-[#94A3B8]">
                {UI_TEXT.contact.sectionSubtitle[lang]}
              </p>

              <div className="mt-8 flex flex-col gap-3.5">
                <a
                  href={directWhatsappUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  onClick={() => trackAnalyticsEvent('whatsapp_click', 'contact_section', 'تواصل واتساب (القسم الرئيسي)')}
                  className="inline-flex h-13 items-center justify-between rounded-xl bg-[#25D366] px-5 text-sm font-semibold text-[#0B1020] transition-colors hover:bg-[#1DA851]"
                >
                  <span className="inline-flex items-center gap-3">
                    <WhatsAppIcon className="h-5 w-5 shrink-0" />
                    <span>{UI_TEXT.contact.whatsappBtn[lang]}</span>
                  </span>
                  <span dir="ltr" className="tabular-nums text-xs font-bold">
                    {settings.contact.phoneDisplay}
                  </span>
                </a>

                <button
                  type="button"
                  onClick={() => triggerBookingModal()}
                  className="inline-flex h-13 items-center justify-between rounded-xl border border-[#22D3EE]/45 bg-[#121A33] px-5 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
                >
                  <span className="inline-flex items-center gap-3">
                    <Calendar className="h-4 w-4 shrink-0 text-[#22D3EE]" aria-hidden="true" />
                    <span>
                      {lang === 'ar'
                        ? 'احجز مكالمة استشارية مجانية (15 دقيقة)'
                        : 'Book a Free 15-Min Call'}
                    </span>
                  </span>
                  <span className="text-xs font-medium text-[#22D3EE]">
                    {lang === 'ar' ? 'اختر الموعد' : 'Schedule'}
                  </span>
                </button>

                <a
                  href={settings.contact.facebookUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-13 items-center justify-between rounded-xl border border-[#6366F1]/30 bg-[#121A33] px-5 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-[#6366F1] hover:text-[#818CF8]"
                >
                  <span className="inline-flex items-center gap-3">
                    <FacebookIcon className="h-5 w-5 shrink-0 text-[#6366F1]" />
                    <span>{UI_TEXT.contact.facebookBtn[lang]}</span>
                  </span>
                  <span className="text-xs text-[#94A3B8]">{SITE_CONFIG.name[lang]}</span>
                </a>

                <a
                  href={phoneHref}
                  className="inline-flex h-13 items-center justify-between rounded-xl border border-[#6366F1]/30 bg-[#121A33] px-5 text-sm font-semibold text-[#F1F5F9] transition-colors hover:border-[#6366F1] hover:text-[#818CF8]"
                >
                  <span className="inline-flex items-center gap-3">
                    <Phone className="h-4 w-4 shrink-0 text-[#6366F1]" aria-hidden="true" />
                    <span>{UI_TEXT.contact.callBtn[lang]}</span>
                  </span>
                  <span dir="ltr" className="tabular-nums text-xs text-[#6366F1]">
                    {settings.contact.phoneDisplay}
                  </span>
                </a>
              </div>
            </div>
          </Reveal>

          {/* Validated WhatsApp Contact Form */}
          <Reveal delay={0.08} className="lg:col-span-7">
            <form
              onSubmit={handleSubmit}
              noValidate
              className="theme-card rounded-2xl p-6 sm:p-8"
            >
              <h3 className="text-xl font-semibold text-[#F1F5F9]">
                {UI_TEXT.contact.formTitle[lang]}
              </h3>

              {/* Hidden honeypot field */}
              <div className="sr-only" aria-hidden="true">
                <label htmlFor="contact-website">Website</label>
                <input
                  id="contact-website"
                  type="text"
                  name="website"
                  tabIndex={-1}
                  autoComplete="off"
                  value={website}
                  onChange={(e) => setWebsite(e.target.value)}
                />
              </div>

              <div className="mt-6 grid grid-cols-1 gap-5 sm:grid-cols-2">
                <div>
                  <label
                    htmlFor="contact-name"
                    className="mb-2 block text-sm font-medium text-[#E2E8F0]"
                  >
                    {UI_TEXT.contact.nameLabel[lang]}
                  </label>
                  <input
                    id="contact-name"
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder={UI_TEXT.contact.namePlaceholder[lang]}
                    aria-invalid={!!errors.name}
                    className={`h-11 w-full rounded-lg border bg-[#0B1020] px-4 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none ${
                      errors.name ? 'border-red-500/80' : 'border-[#6366F1]/25'
                    }`}
                  />
                  {errors.name && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-400">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.name}</span>
                    </p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="contact-phone"
                    className="mb-2 block text-sm font-medium text-[#E2E8F0]"
                  >
                    {UI_TEXT.contact.phoneLabel[lang]}
                  </label>
                  <input
                    id="contact-phone"
                    type="tel"
                    dir="ltr"
                    required
                    value={phone}
                    onChange={(e) => setPhone(e.target.value)}
                    placeholder={UI_TEXT.contact.phonePlaceholder[lang]}
                    aria-invalid={!!errors.phone}
                    className={`h-11 w-full rounded-lg border bg-[#0B1020] px-4 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none ${
                      errors.phone ? 'border-red-500/80' : 'border-[#6366F1]/25'
                    } ${lang === 'ar' ? 'text-right' : 'text-left'}`}
                  />
                  {errors.phone && (
                    <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-400">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                      <span>{errors.phone}</span>
                    </p>
                  )}
                </div>
              </div>

              <div className="mt-5">
                <label
                  htmlFor="contact-message"
                  className="mb-2 block text-sm font-medium text-[#E2E8F0]"
                >
                  {UI_TEXT.contact.messageLabel[lang]}
                </label>
                <textarea
                  id="contact-message"
                  rows={4}
                  required
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={UI_TEXT.contact.messagePlaceholder[lang]}
                  aria-invalid={!!errors.message}
                  className={`w-full resize-y rounded-lg border bg-[#0B1020] p-4 text-sm text-[#F1F5F9] placeholder:text-[#64748B] focus:border-[#6366F1] focus:outline-none ${
                    errors.message ? 'border-red-500/80' : 'border-[#6366F1]/25'
                  }`}
                />
                {errors.message && (
                  <p className="mt-1.5 flex items-center gap-1.5 text-xs text-red-400">
                    <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                    <span>{errors.message}</span>
                  </p>
                )}
              </div>

              {errors.form && (
                <div
                  role="alert"
                  className="mt-4 flex items-center gap-2 rounded-lg border border-red-500/40 bg-red-950/30 px-4 py-3 text-xs text-red-300"
                >
                  <AlertCircle className="h-4 w-4 shrink-0" aria-hidden="true" />
                  <span>{errors.form}</span>
                </div>
              )}

              {preparedUrl && (
                <div
                  role="status"
                  className="mt-4 rounded-lg border border-[#25D366]/40 bg-[#25D366]/10 p-4 text-xs text-[#E2E8F0]"
                >
                  <div className="flex items-start gap-2">
                    <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-[#25D366]" aria-hidden="true" />
                    <div>
                      <p>{UI_TEXT.contact.successNotice[lang]}</p>
                      <a
                        href={preparedUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="mt-2 inline-flex items-center gap-1.5 font-semibold text-[#25D366] underline underline-offset-4 hover:text-[#3ee37b]"
                      >
                        <WhatsAppIcon className="h-3.5 w-3.5" />
                        <span>{UI_TEXT.contact.openWhatsappLink[lang]}</span>
                      </a>
                    </div>
                  </div>
                </div>
              )}

              <button
                type="submit"
                className="mt-6 inline-flex h-12 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9] transition-opacity hover:opacity-90 cursor-pointer sm:rounded-lg"
              >
                {user ? (
                  <WhatsAppIcon className="h-4 w-4 shrink-0" />
                ) : (
                  <Lock className="h-4 w-4 shrink-0" />
                )}
                <span>
                  {user
                    ? UI_TEXT.contact.submitBtn[lang]
                    : lang === 'ar'
                      ? 'سجّل الدخول لإرسال الرسالة'
                      : 'Sign in to Send Message'}
                </span>
              </button>

              <p className="mt-4 text-xs leading-relaxed text-[#94A3B8]">
                {UI_TEXT.contact.privacyNotice[lang]}{' '}
                <Link
                  to="/privacy"
                  className="text-[#6366F1] underline underline-offset-4 hover:text-[#818CF8]"
                >
                  {UI_TEXT.nav.privacy[lang]}
                </Link>
              </p>
            </form>
          </Reveal>
        </div>
      </div>
    </section>
  );
};
