import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ArrowRight, ExternalLink, Globe, Mail, Phone, Printer} from 'lucide-react';
import {SITE_CONFIG} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {useSEO} from '../hooks/useSEO';
import {fetchPublishedProjects, type FirestoreProject} from '../lib/portfolioService';
import {formatPackagePrice} from '../lib/priceFormatter';

export const PortfolioPdfPage: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const {settings} = useSiteData();
  const [projects, setProjects] = useState<FirestoreProject[]>([]);
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  useSEO({
    title:
      lang === 'ar'
        ? `الملف التعريفي PDF | ${SITE_CONFIG.name.ar}`
        : `Portfolio Profile PDF | ${SITE_CONFIG.name.en}`,
    description: SITE_CONFIG.seo.homeDescription[lang],
    lang,
    path: '/resume',
  });

  useEffect(() => {
    fetchPublishedProjects()
      .then((list) => setProjects(list))
      .catch(() => {});
  }, []);

  const skills = [
    'React & TypeScript',
    'Tailwind CSS',
    'Firebase (Firestore / Auth)',
    'Vite & Modern Frontend',
    'Responsive UI / UX',
    'Bilingual AR / EN (RTL/LTR)',
    'WhatsApp Integration',
    'SEO & Performance',
  ];

  return (
    <section className="min-h-screen bg-[#0B1020] py-10 sm:py-14">
      <div className="mx-auto max-w-4xl px-4 sm:px-6">
        {/* Action Bar (hidden when printing) */}
        <div className="no-print mb-6 flex flex-wrap items-center justify-between gap-3">
          <Link
            to="/"
            className="inline-flex items-center gap-2 text-sm font-medium text-[#818CF8] hover:text-[#22D3EE]"
          >
            <BackArrow className="h-4 w-4" />
            <span>{lang === 'ar' ? 'العودة للموقع' : 'Back to Site'}</span>
          </Link>
          <button
            type="button"
            onClick={() => window.print()}
            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-6 text-sm font-bold text-[#F1F5F9] shadow-lg shadow-[#6366F1]/25 cursor-pointer sm:w-auto"
          >
            <Printer className="h-4 w-4" />
            <span>
              {lang === 'ar' ? 'تحميل الملف التعريفي (PDF)' : 'Download Profile (PDF)'}
            </span>
          </button>
        </div>

        {/* Printable Profile Sheet */}
        <div className="print-sheet overflow-hidden rounded-2xl border border-[#6366F1]/25 bg-white text-slate-900 shadow-2xl">
          {/* Header Banner */}
          <div className="pdf-dark-banner bg-[#0B1020] px-5 py-6 text-white print:bg-slate-900 sm:px-8 sm:py-8">
            <div className="flex flex-col gap-5 sm:flex-row sm:items-center sm:justify-between">
              <div className="flex items-center gap-4">
                <img
                  src="/assets/aistudio/image_5cc226d6.png"
                  alt={SITE_CONFIG.name[lang]}
                  className="h-16 w-16 rounded-2xl object-cover ring-2 ring-[#22D3EE]/60"
                />
                <div>
                  <h1 className="text-2xl font-extrabold sm:text-3xl">
                    {SITE_CONFIG.name[lang]}
                  </h1>
                  <p className="mt-0.5 text-sm font-medium text-[#22D3EE]">
                    {lang === 'ar'
                      ? 'مطوّر مواقع وتطبيقات ويب'
                      : 'Full-Stack Web Developer'}
                  </p>
                </div>
              </div>
              <div className="space-y-1 text-xs text-slate-300" dir="ltr">
                <p className="flex items-center gap-2">
                  <Phone className="h-3.5 w-3.5 text-[#22D3EE]" />
                  <span>{settings.contact.phoneDisplay}</span>
                </p>
                <p className="flex items-center gap-2">
                  <Globe className="h-3.5 w-3.5 text-[#22D3EE]" />
                  <span>mohamed-rami.pages.dev</span>
                </p>
                <p className="flex items-center gap-2">
                  <Mail className="h-3.5 w-3.5 text-[#22D3EE]" />
                  <span>wa.me/{settings.contact.whatsappNumberIntl}</span>
                </p>
              </div>
            </div>
          </div>

          <div className="space-y-6 p-5 sm:space-y-8 sm:p-8">
            {/* Summary */}
            <div>
              <h2 className="border-b border-indigo-200 pb-2 text-base font-bold text-indigo-800">
                {lang === 'ar' ? 'نبذة تعريفية' : 'Executive Summary'}
              </h2>
              <p className="mt-3 text-sm leading-relaxed text-slate-700">
                {lang === 'ar'
                  ? 'مطوّر مواقع وتطبيقات ويب متخصص في بناء مواقع سريعة وعصرية للمطاعم والشركات مع لوحات تحكم سهلة الإدارة، دعم كامل للغتين العربية والإنجليزية، وربط مباشر مع واتساب وبوابات الدفع المحلية.'
                  : 'Web developer focused on building fast, bilingual (AR/EN) websites, restaurant ordering menus, and custom management dashboards with seamless WhatsApp integration and modern UI craft.'}
              </p>
            </div>

            {/* Skills */}
            <div>
              <h2 className="border-b border-indigo-200 pb-2 text-base font-bold text-indigo-800">
                {lang === 'ar' ? 'الخبرات والتقنيات' : 'Core Technologies'}
              </h2>
              <div className="mt-3 flex flex-wrap gap-2">
                {skills.map((skill) => (
                  <span
                    key={skill}
                    className="rounded-lg border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-900"
                  >
                    {skill}
                  </span>
                ))}
              </div>
            </div>

            {/* Services */}
            {settings.services.length > 0 && (
              <div>
                <h2 className="border-b border-indigo-200 pb-2 text-base font-bold text-indigo-800">
                  {lang === 'ar' ? 'الخدمات' : 'Services'}
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-2">
                  {settings.services.map((srv) => (
                    <div
                      key={srv.id}
                      className="rounded-xl border border-slate-200 bg-slate-50 p-3.5"
                    >
                      <h3 className="text-sm font-bold text-slate-900">{srv.title[lang]}</h3>
                      <p className="mt-1 text-xs text-slate-600">{srv.description[lang]}</p>
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Published Projects */}
            {projects.length > 0 && (
              <div>
                <h2 className="border-b border-indigo-200 pb-2 text-base font-bold text-indigo-800">
                  {lang === 'ar' ? 'أبرز الأعمال المنفّذة' : 'Selected Projects'}
                </h2>
                <div className="mt-3 space-y-3">
                  {projects.map((proj) => (
                    <div
                      key={proj.id}
                      className="flex flex-wrap items-start justify-between gap-2 rounded-xl border border-slate-200 p-4"
                    >
                      <div className="max-w-xl">
                        <h3 className="text-sm font-bold text-slate-900">
                          {proj.name[lang]}{' '}
                          <span className="font-normal text-slate-500">({proj.year})</span>
                        </h3>
                        <p className="mt-1 text-xs text-slate-600">
                          {proj.shortDescription[lang]}
                        </p>
                      </div>
                      {proj.liveUrl && (
                        <a
                          href={proj.liveUrl}
                          dir="ltr"
                          className="inline-flex items-center gap-1 text-xs font-semibold text-indigo-700"
                        >
                          <span>Live Demo</span>
                          <ExternalLink className="h-3 w-3" />
                        </a>
                      )}
                    </div>
                  ))}
                </div>
              </div>
            )}

            {/* Packages Overview */}
            {settings.packages.length > 0 && (
              <div>
                <h2 className="border-b border-indigo-200 pb-2 text-base font-bold text-indigo-800">
                  {lang === 'ar' ? 'الباقات والأسعار' : 'Packages & Pricing'}
                </h2>
                <div className="mt-3 grid grid-cols-1 gap-3 sm:grid-cols-3">
                  {settings.packages.map((pkg) => {
                    const price = pkg.showPrice
                      ? formatPackagePrice(
                          pkg.discountEnabled && pkg.discountPrice?.ar ? pkg.discountPrice : pkg.price,
                          lang,
                        )
                      : lang === 'ar'
                        ? 'حسب الاتفاق'
                        : 'Custom';
                    return (
                      <div
                        key={pkg.id}
                        className="rounded-xl border border-indigo-100 bg-indigo-50/40 p-3.5"
                      >
                        <p className="text-sm font-bold text-slate-900">{pkg.name[lang]}</p>
                        <p className="mt-1 text-base font-extrabold text-indigo-700 tabular-nums">
                          {price}
                        </p>
                        <p className="mt-1 text-[11px] text-slate-600">{pkg.summary[lang]}</p>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <p className="pt-2 text-center text-[11px] text-slate-500">
              {lang === 'ar'
                ? 'لبدء مشروعك أو طلب عرض سعر مخصص، تواصل عبر واتساب: '
                : 'To start a project or request a custom quote, message on WhatsApp: '}
              <span dir="ltr" className="font-semibold text-slate-700">
                {settings.contact.phoneDisplay}
              </span>
            </p>
          </div>
        </div>
      </div>
    </section>
  );
};

export default PortfolioPdfPage;
