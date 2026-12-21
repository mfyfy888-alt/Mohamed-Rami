import React, {useEffect, useState} from 'react';
import {Link, useParams} from 'react-router-dom';
import {
  ArrowLeft,
  ArrowRight,
  Check,
  ExternalLink,
  Monitor,
  Smartphone,
  X,
} from 'lucide-react';
import {
  SITE_CONFIG,
  UI_TEXT,
  type ProjectGalleryItem,
} from '../data/portfolioData';
import {fetchPublishedProjectBySlug, type FirestoreProject} from '../lib/portfolioService';
import {trackAnalyticsEvent} from '../lib/analyticsService';
import {useLanguage} from '../context/LanguageContext';
import {useSiteData} from '../context/SiteDataContext';
import {useSEO} from '../hooks/useSEO';
import {SmartImage} from '../components/SmartImage';
import {TechItemBadge} from '../components/TechIcon';
import {WhatsAppIcon} from '../components/SocialIcons';
import {Reveal} from '../components/Reveal';

export const ProjectDetailsPage: React.FC = () => {
  const {slug} = useParams<{slug: string}>();
  const {lang, isRTL} = useLanguage();
  const {buildDynamicWhatsAppUrl} = useSiteData();
  const [project, setProject] = useState<FirestoreProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [previewMode, setPreviewMode] = useState<'desktop' | 'mobile'>('desktop');
  const [lightboxItem, setLightboxItem] = useState<ProjectGalleryItem | null>(null);
  const BackArrow = isRTL ? ArrowRight : ArrowLeft;

  useEffect(() => {
    let active = true;
    if (!slug) {
      setLoading(false);
      return;
    }

    setLoading(true);
    fetchPublishedProjectBySlug(slug)
      .then((found) => {
        if (active) {
          setProject(found);
          if (found) {
            trackAnalyticsEvent('project_view', found.slug, found.name.ar || found.name.en, true);
          }
        }
      })
      .catch(() => {
        if (active) setProject(null);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, [slug]);

  const projectJsonLd = project
    ? {
        '@context': 'https://schema.org',
        '@type': 'CreativeWork',
        name: project.name[lang],
        description: project.shortDescription[lang],
        url: project.liveUrl || `${SITE_CONFIG.siteUrl}/projects/${project.slug}`,
        image: project.coverImage || `${SITE_CONFIG.siteUrl}${SITE_CONFIG.seo.ogImage}`,
        datePublished: String(project.year),
        inLanguage: lang === 'ar' ? 'ar-EG' : 'en-US',
        keywords: project.technologies.join(', '),
        creator: {
          '@type': 'Person',
          name: 'Mohamed Rami',
          alternateName: 'محمد رامي',
          url: SITE_CONFIG.siteUrl,
        },
      }
    : undefined;

  useSEO({
    title: project
      ? `${project.name[lang]} | ${SITE_CONFIG.name[lang]}`
      : `${UI_TEXT.caseStudy.notFoundTitle[lang]} | ${SITE_CONFIG.name[lang]}`,
    description: project
      ? project.shortDescription[lang]
      : SITE_CONFIG.seo.homeDescription[lang],
    lang,
    path: project ? `/projects/${project.slug}` : '/projects',
    ogImage: project?.coverImage,
    ogType: 'article',
    jsonLd: projectJsonLd,
  });

  useEffect(() => {
    if (!lightboxItem) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setLightboxItem(null);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [lightboxItem]);

  if (loading) {
    return (
      <div className="flex min-h-[65svh] items-center justify-center bg-[#0B1020]">
        <div
          className="h-8 w-8 animate-spin rounded-full border-2 border-[#6366F1]/25 border-t-[#6366F1]"
          role="status"
          aria-label="Loading"
        />
      </div>
    );
  }

  if (!project) {
    return (
      <section className="flex min-h-[70svh] items-center justify-center px-4 py-20">
        <div className="theme-card max-w-md rounded-2xl p-8 text-center">
          <h1 className="font-display text-2xl font-bold text-[#F1F5F9]">
            {UI_TEXT.caseStudy.notFoundTitle[lang]}
          </h1>
          <p className="mt-3 text-sm text-[#94A3B8]">
            {UI_TEXT.caseStudy.notFoundDesc[lang]}
          </p>
          <Link
            to="/"
            className="mt-6 inline-flex h-11 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9]"
          >
            <BackArrow className="h-4 w-4" aria-hidden="true" />
            <span>{UI_TEXT.nav.backHome[lang]}</span>
          </Link>
        </div>
      </section>
    );
  }

  const similarMsg = UI_TEXT.caseStudy.similarWhatsappMsg[lang].replace(
    '{name}',
    project.name[lang],
  );
  const similarWhatsappUrl = buildDynamicWhatsAppUrl(similarMsg);

  return (
    <article className="bg-[#0B1020] pb-24 pt-10 lg:pt-14">
      <div className="mx-auto max-w-5xl px-4 sm:px-6 lg:px-8">
        <Link
          to="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-[#6366F1] transition-colors hover:text-[#818CF8]"
        >
          <BackArrow className="h-4 w-4" aria-hidden="true" />
          <span>{UI_TEXT.caseStudy.backToProjects[lang]}</span>
        </Link>

        {/* Case study header */}
        <header className="mt-6">
          <div className="flex flex-wrap items-center gap-2 text-xs text-[#6366F1]">
            <span>{UI_TEXT.projects.filters[project.category][lang]}</span>
            <span aria-hidden="true" className="text-[#6366F1]/40">
              ·
            </span>
            <span className="tabular-nums text-[#94A3B8]">{project.year}</span>
          </div>

          <h1 className="font-display mt-3 text-3xl font-bold tracking-tight text-[#F1F5F9] sm:text-5xl">
            {project.name[lang]}
          </h1>

          <p className="mt-4 max-w-3xl text-base leading-relaxed text-[#94A3B8] sm:text-lg">
            {project.shortDescription[lang]}
          </p>

          <div className="mt-7 flex flex-wrap items-center gap-4">
            {project.liveUrl && (
              <a
                href={project.liveUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg brand-gradient-bg px-6 text-sm font-semibold text-[#F1F5F9] transition-opacity hover:opacity-90 whitespace-nowrap"
              >
                <span>{UI_TEXT.caseStudy.liveDemo[lang]}</span>
                <ExternalLink className="h-4 w-4 shrink-0" aria-hidden="true" />
              </a>
            )}

            <a
              href={similarWhatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-6 text-sm font-semibold text-[#0B1020] transition-colors hover:bg-[#1DA851] whitespace-nowrap"
            >
              <WhatsAppIcon className="h-4 w-4 shrink-0" />
              <span>{UI_TEXT.caseStudy.startSimilar[lang]}</span>
            </a>
          </div>
        </header>

        {/* Hero Preview — Interactive Device Mockup Toggle */}
        <Reveal className="mt-10">
          <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
            <p className="text-xs font-medium text-[#94A3B8]">
              {lang === 'ar'
                ? 'معاينة شكل المشروع على الأجهزة:'
                : 'Interactive device preview:'}
            </p>
            <div className="inline-flex rounded-xl border border-[#6366F1]/25 bg-[#121A33] p-1">
              <button
                type="button"
                onClick={() => setPreviewMode('desktop')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  previewMode === 'desktop'
                    ? 'brand-gradient-bg text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <Monitor className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'كمبيوتر' : 'Desktop'}</span>
              </button>
              <button
                type="button"
                onClick={() => setPreviewMode('mobile')}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-semibold transition-colors cursor-pointer ${
                  previewMode === 'mobile'
                    ? 'brand-gradient-bg text-[#F1F5F9]'
                    : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                }`}
              >
                <Smartphone className="h-3.5 w-3.5" aria-hidden="true" />
                <span>{lang === 'ar' ? 'موبايل' : 'Mobile'}</span>
              </button>
            </div>
          </div>

          {previewMode === 'desktop' ? (
            <div className="overflow-hidden rounded-2xl border border-[#6366F1]/30 bg-[#121A33] shadow-[0_24px_60px_-20px_rgba(0,0,0,0.65)]">
              <div className="flex items-center gap-3 border-b border-[#6366F1]/20 bg-[#0E152B] px-4 py-2.5">
                <div className="flex items-center gap-1.5" aria-hidden="true">
                  <span className="h-2.5 w-2.5 rounded-full bg-rose-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-400/80" />
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-400/80" />
                </div>
                <div
                  dir="ltr"
                  className="mx-auto flex max-w-md flex-1 items-center justify-center truncate rounded-md border border-[#6366F1]/20 bg-[#0B1020] px-3 py-1 font-mono text-[11px] text-[#94A3B8]"
                >
                  {project.liveUrl || `https://mohamed-rami.pages.dev/projects/${project.slug}`}
                </div>
                <span className="hidden w-12 sm:block" aria-hidden="true" />
              </div>
              <SmartImage
                src={project.coverImage}
                alt={project.coverAlt[lang] || project.name[lang]}
                fallbackTitle={project.name[lang]}
                priority
                wrapperClassName="aspect-[16/9] w-full"
                className="h-full w-full object-cover"
              />
            </div>
          ) : (
            <div className="flex justify-center rounded-2xl border border-[#6366F1]/20 bg-gradient-to-b from-[#0E152B] to-[#121A33] px-4 py-8 sm:py-10">
              <div className="relative w-full max-w-[300px] overflow-hidden rounded-[2.25rem] border-[6px] border-[#1E293B] bg-[#0B1020] shadow-[0_24px_60px_-15px_rgba(34,211,238,0.22)] ring-1 ring-[#6366F1]/40">
                <div
                  aria-hidden="true"
                  className="mx-auto my-2 flex h-4 w-24 items-center justify-center rounded-full bg-[#1E293B]"
                >
                  <span className="h-1.5 w-8 rounded-full bg-[#0B1020]" />
                </div>
                <SmartImage
                  src={project.coverImage}
                  alt={project.coverAlt[lang] || project.name[lang]}
                  fallbackTitle={project.name[lang]}
                  priority
                  wrapperClassName="aspect-[9/19] w-full"
                  className="h-full w-full object-cover"
                />
                <div
                  aria-hidden="true"
                  className="mx-auto my-2 h-1 w-24 rounded-full bg-[#334155]"
                />
              </div>
            </div>
          )}

          {project.isCoverPlaceholder && (
            <p className="mt-2.5 text-xs text-[#94A3B8]">
              {UI_TEXT.projects.placeholderNotice[lang]}
            </p>
          )}
        </Reveal>

        {/* Metadata bar */}
        <Reveal className="mt-10">
          <div className="grid grid-cols-1 gap-6 rounded-2xl border border-[#6366F1]/18 bg-[#121A33] p-6 sm:grid-cols-3">
            <div>
              <p className="text-xs text-[#94A3B8]">{UI_TEXT.caseStudy.roleLabel[lang]}</p>
              <p className="mt-1 text-sm font-medium text-[#F1F5F9]">{project.role[lang]}</p>
            </div>
            <div>
              <p className="text-xs text-[#94A3B8]">{UI_TEXT.caseStudy.categoryLabel[lang]}</p>
              <p className="mt-1 text-sm font-medium text-[#F1F5F9]">
                {UI_TEXT.projects.filters[project.category][lang]}
              </p>
            </div>
            <div>
              <p className="text-xs text-[#94A3B8]">{UI_TEXT.caseStudy.yearLabel[lang]}</p>
              <p className="mt-1 text-sm font-medium tabular-nums text-[#F1F5F9]">
                {project.year}
              </p>
            </div>
          </div>
        </Reveal>

        {/* Overview / Problem / Solution */}
        <Reveal className="mt-14 space-y-10">
          {project.overview[lang] && (
            <section>
              <h2 className="font-display text-2xl font-bold text-[#818CF8]">
                {UI_TEXT.caseStudy.overview[lang]}
              </h2>
              <p className="mt-3 text-base leading-relaxed text-[#CBD5E1]">
                {project.overview[lang]}
              </p>
            </section>
          )}

          <div className="grid grid-cols-1 gap-8 md:grid-cols-2">
            {project.problem[lang] && (
              <section className="rounded-2xl border border-[#6366F1]/18 bg-[#121A33] p-6 sm:p-7">
                <h2 className="text-lg font-semibold text-[#F1F5F9]">
                  {UI_TEXT.caseStudy.problem[lang]}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                  {project.problem[lang]}
                </p>
              </section>
            )}

            {project.solution[lang] && (
              <section className="rounded-2xl border border-[#6366F1]/25 bg-[#151E3B] p-6 sm:p-7">
                <h2 className="text-lg font-semibold text-[#818CF8]">
                  {UI_TEXT.caseStudy.solution[lang]}
                </h2>
                <p className="mt-3 text-sm leading-relaxed text-[#E2E8F0] sm:text-base">
                  {project.solution[lang]}
                </p>
              </section>
            )}
          </div>
        </Reveal>

        {/* Features & Technologies */}
        <Reveal className="mt-14 grid grid-cols-1 gap-10 lg:grid-cols-12">
          {project.features[lang].length > 0 && (
            <section className="lg:col-span-7">
              <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
                {UI_TEXT.caseStudy.features[lang]}
              </h2>
              <ul className="mt-5 space-y-3">
                {project.features[lang].map((feature, idx) => (
                  <li key={idx} className="flex items-start gap-3 text-sm text-[#CBD5E1] sm:text-base">
                    <Check
                      className="mt-1 h-4 w-4 shrink-0 text-[#6366F1]"
                      aria-hidden="true"
                    />
                    <span>{feature}</span>
                  </li>
                ))}
              </ul>
            </section>
          )}

          {project.technologies.length > 0 && (
            <section className="lg:col-span-5">
              <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
                {UI_TEXT.caseStudy.technologies[lang]}
              </h2>
              <div className="mt-5 flex flex-wrap gap-x-5 gap-y-4 rounded-2xl border border-[#6366F1]/18 bg-[#121A33] p-6">
                {project.technologies.map((tech) => (
                  <TechItemBadge key={tech} tech={tech} />
                ))}
              </div>
            </section>
          )}
        </Reveal>

        {/* Optional Demo Video */}
        {project.demoVideoUrl && (
          <Reveal className="mt-14">
            <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
              {UI_TEXT.caseStudy.videoTitle[lang]}
            </h2>
            <div className="mt-5 overflow-hidden rounded-2xl border border-[#6366F1]/25 bg-[#121A33]">
              <video
                src={project.demoVideoUrl}
                controls
                preload="metadata"
                className="aspect-video w-full"
              />
            </div>
          </Reveal>
        )}

        {/* Screenshot Gallery */}
        {project.gallery.length > 0 && (
          <Reveal className="mt-14">
            <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
              {UI_TEXT.caseStudy.gallery[lang]}
            </h2>
            <div className="mt-6 grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {project.gallery.map((item, idx) => (
                <figure key={idx} className="flex flex-col">
                  <button
                    type="button"
                    onClick={() => setLightboxItem(item)}
                    aria-label={item.alt[lang] || project.name[lang]}
                    className="group overflow-hidden rounded-xl border border-[#6366F1]/20 bg-[#121A33] text-start transition-colors hover:border-[#6366F1]/50 cursor-pointer"
                  >
                    <SmartImage
                      src={item.src}
                      alt={item.alt[lang] || project.name[lang]}
                      fallbackTitle={project.name[lang]}
                      wrapperClassName="aspect-[4/3] w-full"
                      className="h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.03]"
                    />
                  </button>
                  {item.caption?.[lang] && (
                    <figcaption className="mt-2.5 text-xs text-[#94A3B8]">
                      {item.caption[lang]}
                    </figcaption>
                  )}
                </figure>
              ))}
            </div>
          </Reveal>
        )}

        {/* Bottom Call to Action */}
        <Reveal className="mt-16">
          <div className="flex flex-col items-start justify-between gap-6 rounded-2xl border border-[#6366F1]/30 bg-[#151E3B] p-8 sm:flex-row sm:items-center">
            <div>
              <h2 className="font-display text-2xl font-bold text-[#F1F5F9]">
                {UI_TEXT.caseStudy.startSimilar[lang]}
              </h2>
              <p className="mt-2 text-sm text-[#94A3B8]">
                {lang === 'ar'
                  ? 'تواصل معي الآن عبر واتساب لمناقشة مشروعك القادم.'
                  : 'Message me on WhatsApp now to discuss building a similar project.'}
              </p>
            </div>
            <div className="flex flex-wrap gap-3">
              <a
                href={similarWhatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex h-12 items-center justify-center gap-2 rounded-lg bg-[#25D366] px-6 text-sm font-semibold text-[#0B1020] transition-colors hover:bg-[#1DA851] whitespace-nowrap"
              >
                <WhatsAppIcon className="h-4 w-4 shrink-0" />
                <span>{UI_TEXT.caseStudy.startSimilar[lang]}</span>
              </a>
            </div>
          </div>
        </Reveal>
      </div>

      {/* Lightbox Modal */}
      {lightboxItem && (
        <div
          role="dialog"
          aria-modal="true"
          onClick={() => setLightboxItem(null)}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/90 p-4 backdrop-blur-sm"
        >
          <button
            type="button"
            onClick={() => setLightboxItem(null)}
            aria-label={UI_TEXT.pwa.close[lang]}
            className="fixed top-5 end-5 inline-flex h-11 w-11 items-center justify-center rounded-full border border-[#6366F1]/40 bg-[#121A33] text-[#F1F5F9] hover:border-[#6366F1] cursor-pointer"
          >
            <X className="h-5 w-5" />
          </button>
          <div
            className="max-h-[88vh] max-w-5xl overflow-hidden rounded-2xl border border-[#6366F1]/30 bg-[#121A33]"
            onClick={(e) => e.stopPropagation()}
          >
            <img
              src={lightboxItem.src}
              alt={lightboxItem.alt[lang] || project.name[lang]}
              referrerPolicy="no-referrer"
              className="max-h-[80vh] w-auto object-contain"
            />
            {lightboxItem.caption?.[lang] && (
              <p className="border-t border-[#6366F1]/15 px-5 py-3 text-xs text-[#94A3B8]">
                {lightboxItem.caption[lang]}
              </p>
            )}
          </div>
        </div>
      )}
    </article>
  );
};

export default ProjectDetailsPage;
