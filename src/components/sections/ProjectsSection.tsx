import React, {useEffect, useState} from 'react';
import {Link} from 'react-router-dom';
import {ArrowLeft, ArrowRight, Box, ExternalLink, Eye, LayoutGrid} from 'lucide-react';
import {UI_TEXT, type ProjectCategory} from '../../data/portfolioData';
import {fetchPublishedProjects, type FirestoreProject} from '../../lib/portfolioService';
import {trackAnalyticsEvent} from '../../lib/analyticsService';
import {useLanguage} from '../../context/LanguageContext';
import {TechItemBadge} from '../TechIcon';
import {Reveal} from '../Reveal';
import {TiltCard} from '../motion/TiltCard';
import {SpotlightCard} from '../motion/SpotlightCard';
import {DevicePreviewFrame} from '../motion/DevicePreviewFrame';
import {LottieOrbitBadge} from '../motion/LottieVisual';
import {ProjectsCoverflow} from './ProjectsCoverflow';
import {ProjectQuickPreviewModal} from '../ProjectQuickPreviewModal';

const CATEGORIES: ProjectCategory[] = ['all', 'restaurants', 'business', 'dashboards'];

export const ProjectsSection: React.FC = () => {
  const {lang, isRTL} = useLanguage();
  const [activeCategory, setActiveCategory] = useState<ProjectCategory>('all');
  const [viewMode, setViewMode] = useState<'grid' | '3d'>('grid');
  const [projects, setProjects] = useState<FirestoreProject[]>([]);
  const [previewProject, setPreviewProject] = useState<FirestoreProject | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(false);

    fetchPublishedProjects()
      .then((data) => {
        if (active) setProjects(data);
      })
      .catch(() => {
        if (active) setError(true);
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
    };
  }, []);

  const filtered =
    activeCategory === 'all'
      ? projects
      : projects.filter((project) => project.category === activeCategory);

  return (
    <section id="projects" className="scroll-mt-20 bg-[#0B1020] py-14 sm:py-16 lg:py-20">
      <div className="mx-auto max-w-6xl px-4 sm:px-6 lg:px-8">
        <Reveal>
          <div className="flex flex-col gap-5 md:flex-row md:items-end md:justify-between md:gap-6">
            <div className="max-w-xl">
              <h2 className="font-display text-2xl font-bold tracking-tight text-[#F1F5F9] sm:text-4xl">
                {UI_TEXT.projects.sectionTitle[lang]}
              </h2>
              <p className="mt-2.5 text-sm leading-relaxed text-[#94A3B8] sm:mt-3 sm:text-base">
                {UI_TEXT.projects.sectionSubtitle[lang]}
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-2.5">
              {/* Interactive filter controls: single-line scrollable strip on mobile */}
              <div
                role="tablist"
                aria-label={lang === 'ar' ? 'تصفية المشاريع' : 'Filter projects'}
                className="flex max-w-full items-center gap-1 overflow-x-auto rounded-xl border border-[#6366F1]/25 bg-[#121A33]/90 p-1 backdrop-blur-sm sm:flex-wrap sm:overflow-visible sm:rounded-lg"
              >
                {CATEGORIES.map((category) => {
                  const isActive = activeCategory === category;
                  const count =
                    category === 'all'
                      ? projects.length
                      : projects.filter((p) => p.category === category).length;
                  return (
                    <button
                      key={category}
                      type="button"
                      role="tab"
                      aria-selected={isActive}
                      onClick={() => setActiveCategory(category)}
                      className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3.5 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                        isActive
                          ? 'brand-gradient-bg text-[#F1F5F9] font-semibold shadow-sm shadow-[#6366F1]/30'
                          : 'text-[#94A3B8] hover:text-[#22D3EE]'
                      }`}
                    >
                      <span>{UI_TEXT.projects.filters[category][lang]}</span>
                      {!loading && count > 0 && (
                        <span
                          className={`text-[10px] tabular-nums ${
                            isActive ? 'text-white/85' : 'text-[#64748B]'
                          }`}
                        >
                          ({count})
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>

              {/* Grid vs 3D Coverflow View Toggle */}
              <div className="inline-flex items-center gap-1 rounded-xl border border-[#6366F1]/25 bg-[#121A33]/90 p-1 sm:rounded-lg">
                <button
                  type="button"
                  onClick={() => setViewMode('grid')}
                  aria-pressed={viewMode === 'grid'}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                    viewMode === 'grid'
                      ? 'bg-[#1B2547] text-[#22D3EE]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  <LayoutGrid className="h-3.5 w-3.5" aria-hidden="true" />
                  <span className="hidden sm:inline">{lang === 'ar' ? 'شبكة' : 'Grid'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setViewMode('3d')}
                  aria-pressed={viewMode === '3d'}
                  className={`inline-flex h-9 items-center gap-1.5 rounded-md px-3 text-xs font-medium transition-colors cursor-pointer ${
                    viewMode === '3d'
                      ? 'bg-[#1B2547] text-[#22D3EE]'
                      : 'text-[#94A3B8] hover:text-[#F1F5F9]'
                  }`}
                >
                  <Box className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>3D</span>
                </button>
              </div>
            </div>
          </div>
        </Reveal>

        <div className="theme-divider my-10" />

        {loading ? (
          <div className="theme-card flex flex-col items-center justify-center rounded-2xl p-12 text-center">
            <LottieOrbitBadge className="h-16 w-16" />
            <p className="mt-4 text-sm text-[#94A3B8]">
              {lang === 'ar' ? 'جاري تحميل المشاريع...' : 'Loading projects...'}
            </p>
          </div>
        ) : error ? (
          <Reveal>
            <div className="theme-card flex flex-col items-center rounded-2xl p-10 text-center">
              <LottieOrbitBadge className="h-14 w-14 opacity-70" />
              <p className="mt-4 text-base text-[#94A3B8]">
                {lang === 'ar'
                  ? 'تعذر تحميل المشاريع حالياً. يرجى تحديث الصفحة والمحاولة مرة أخرى.'
                  : 'Unable to load projects right now. Please refresh and try again.'}
              </p>
            </div>
          </Reveal>
        ) : filtered.length === 0 ? (
          <Reveal>
            <div className="theme-card flex flex-col items-center rounded-2xl p-10 text-center">
              <LottieOrbitBadge className="h-16 w-16" />
              <p className="mt-4 text-base text-[#94A3B8]">
                {projects.length === 0
                  ? lang === 'ar'
                    ? 'سيتم نشر المشاريع قريباً. تواصل معي لمناقشة مشروعك القادم.'
                    : 'Projects will be published soon. Reach out to discuss your next project.'
                  : UI_TEXT.projects.emptyState[lang]}
              </p>
            </div>
          </Reveal>
        ) : viewMode === '3d' ? (
          <ProjectsCoverflow projects={filtered} />
        ) : (
          <div
            className={`grid gap-8 ${
              filtered.length === 1 ? 'grid-cols-1' : 'grid-cols-1 lg:grid-cols-2'
            }`}
          >
            {filtered.map((project, index) => (
              <Reveal key={project.id} delay={index * 0.09}>
                <TiltCard>
                  <SpotlightCard className="h-full">
                    <article
                      className={`theme-card group h-full overflow-hidden rounded-2xl ${
                        filtered.length === 1
                          ? 'grid grid-cols-1 items-stretch lg:grid-cols-12'
                          : 'flex flex-col'
                      }`}
                    >
                    {/* Laptop & Phone Device Preview Frame with optional looping video */}
                    <div
                      className={`relative overflow-hidden ${
                        filtered.length === 1 ? 'lg:col-span-7' : ''
                      }`}
                    >
                      <Link
                        to={`/projects/${project.slug}`}
                        className="block h-full w-full"
                        aria-label={project.name[lang]}
                      >
                        <DevicePreviewFrame
                          src={project.coverImage}
                          alt={project.coverAlt[lang] || project.name[lang]}
                          videoUrl={project.demoVideoUrl}
                          fallbackTitle={project.name[lang]}
                          isRTL={isRTL}
                        />
                      </Link>
                    </div>

                    {/* Project Info */}
                    <div
                      className={`flex flex-1 flex-col justify-between p-5 sm:p-8 ${
                        filtered.length === 1 ? 'lg:col-span-5' : ''
                      }`}
                    >
                      <div>
                        <div className="flex items-center gap-2 text-xs text-[#22D3EE]">
                          <span>{UI_TEXT.projects.filters[project.category][lang]}</span>
                          <span aria-hidden="true" className="text-[#6366F1]/50">
                            ·
                          </span>
                          <span className="tabular-nums text-[#94A3B8]">{project.year}</span>
                        </div>

                        <h3 className="font-display mt-2 text-2xl font-bold text-[#F1F5F9]">
                          <Link
                            to={`/projects/${project.slug}`}
                            className="transition-colors hover:text-[#22D3EE]"
                          >
                            {project.name[lang]}
                          </Link>
                        </h3>

                        <p className="mt-3 text-sm leading-relaxed text-[#94A3B8] sm:text-base">
                          {project.shortDescription[lang]}
                        </p>

                        {/* Unboxed technology list with icons */}
                        <div className="mt-5 flex flex-wrap items-center gap-x-4 gap-y-2.5 border-t border-[#6366F1]/18 pt-5">
                          {project.technologies.map((tech) => (
                            <TechItemBadge key={tech} tech={tech} />
                          ))}
                        </div>
                      </div>

                      <div className="mt-6 flex flex-col gap-2.5 sm:mt-7 sm:flex-row sm:flex-wrap sm:items-center sm:gap-3">
                        {project.liveUrl && (
                          <a
                            href={project.liveUrl}
                            target="_blank"
                            rel="noopener noreferrer"
                            className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-xs font-semibold text-[#F1F5F9] shadow-md shadow-[#6366F1]/25 transition-opacity hover:opacity-92 whitespace-nowrap sm:w-auto sm:rounded-lg"
                          >
                            <span>{UI_TEXT.projects.liveDemo[lang]}</span>
                            <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          </a>
                        )}

                        <button
                          type="button"
                          onClick={() => setPreviewProject(project)}
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#22D3EE]/35 bg-[#121A33] px-4 text-xs font-semibold text-[#22D3EE] transition-colors hover:border-[#22D3EE] hover:bg-[#1B2547] whitespace-nowrap cursor-pointer sm:w-auto sm:rounded-lg"
                        >
                          <Eye className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                          <span>{lang === 'ar' ? 'معاينة سريعة' : 'Quick Preview'}</span>
                        </button>

                        <Link
                          to={`/projects/${project.slug}`}
                          onClick={() =>
                            trackAnalyticsEvent(
                              'project_view',
                              project.slug,
                              project.name.ar || project.name.en,
                              true,
                            )
                          }
                          className="inline-flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-[#6366F1]/40 bg-[#1B2547]/70 px-5 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] whitespace-nowrap sm:w-auto sm:rounded-lg"
                        >
                          <span>{UI_TEXT.projects.viewDetails[lang]}</span>
                          <ArrowIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                        </Link>
                      </div>
                    </div>
                    </article>
                  </SpotlightCard>
                </TiltCard>
              </Reveal>
            ))}
          </div>
        )}
      </div>

      <ProjectQuickPreviewModal
        project={previewProject}
        onClose={() => setPreviewProject(null)}
      />
    </section>
  );
};
