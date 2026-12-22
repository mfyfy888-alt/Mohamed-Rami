import React, {useEffect} from 'react';
import {Link} from 'react-router-dom';
import {AnimatePresence, motion} from 'framer-motion';
import {ArrowLeft, ArrowRight, CheckCircle2, ExternalLink, X} from 'lucide-react';
import {UI_TEXT} from '../data/portfolioData';
import type {FirestoreProject} from '../lib/portfolioService';
import {useLanguage} from '../context/LanguageContext';
import {trackAnalyticsEvent} from '../lib/analyticsService';
import {TechItemBadge} from './TechIcon';
import {SmartImage} from './SmartImage';

interface ProjectQuickPreviewModalProps {
  project: FirestoreProject | null;
  onClose: () => void;
}

export const ProjectQuickPreviewModal: React.FC<ProjectQuickPreviewModalProps> = ({
  project,
  onClose,
}) => {
  const {lang, isRTL} = useLanguage();
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  useEffect(() => {
    if (!project) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    document.addEventListener('keydown', onKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      document.removeEventListener('keydown', onKeyDown);
    };
  }, [project, onClose]);

  const features = project ? project.features[lang].slice(0, 4) : [];

  return (
    <AnimatePresence>
      {project && (
        <motion.div
          role="dialog"
          aria-modal="true"
          aria-labelledby="quick-preview-title"
          initial={{opacity: 0}}
          animate={{opacity: 1}}
          exit={{opacity: 0}}
          transition={{duration: 0.18}}
          onClick={onClose}
          className="no-print fixed inset-0 z-[70] flex items-end justify-center bg-black/78 p-0 backdrop-blur-sm sm:items-center sm:p-4"
        >
          <motion.div
            initial={{opacity: 0, y: 24, scale: 0.97}}
            animate={{opacity: 1, y: 0, scale: 1}}
            exit={{opacity: 0, y: 16, scale: 0.97}}
            transition={{duration: 0.22, ease: [0.16, 1, 0.3, 1]}}
            onClick={(e) => e.stopPropagation()}
            className="flex max-h-[90dvh] w-full max-w-2xl flex-col overflow-hidden rounded-t-3xl border border-[#6366F1]/35 bg-[#121A33] shadow-2xl shadow-black/65 sm:rounded-2xl"
          >
            {/* Preview Media */}
            <div className="relative aspect-[16/9] w-full shrink-0 overflow-hidden border-b border-[#6366F1]/18 bg-[#0B1020]">
              {project.demoVideoUrl ? (
                <video
                  src={project.demoVideoUrl}
                  poster={project.coverImage}
                  autoPlay
                  loop
                  muted
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <SmartImage
                  src={project.coverImage}
                  alt={project.coverAlt[lang] || project.name[lang]}
                  fallbackTitle={project.name[lang]}
                  className="h-full w-full object-cover"
                />
              )}
              <button
                type="button"
                onClick={onClose}
                aria-label={lang === 'ar' ? 'إغلاق المعاينة' : 'Close preview'}
                className="absolute top-3 end-3 inline-flex h-9 w-9 items-center justify-center rounded-full border border-white/15 bg-[#0B1020]/80 text-[#F1F5F9] backdrop-blur-md transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            {/* Body */}
            <div className="flex-1 overflow-y-auto p-5 sm:p-6">
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="font-semibold text-[#22D3EE]">
                  {UI_TEXT.projects.filters[project.category][lang]}
                </span>
                <span aria-hidden="true" className="text-[#6366F1]/50">·</span>
                <span className="tabular-nums text-[#94A3B8]">{project.year}</span>
                {project.role[lang] && (
                  <>
                    <span aria-hidden="true" className="text-[#6366F1]/50">·</span>
                    <span className="text-[#CBD5E1]">{project.role[lang]}</span>
                  </>
                )}
              </div>

              <h3
                id="quick-preview-title"
                className="font-display mt-2 text-xl font-bold text-[#F1F5F9] sm:text-2xl"
              >
                {project.name[lang]}
              </h3>

              <p className="mt-2.5 text-sm leading-relaxed text-[#CBD5E1]">
                {project.overview[lang] || project.shortDescription[lang]}
              </p>

              {features.length > 0 && (
                <div className="mt-4 rounded-xl border border-[#6366F1]/18 bg-[#0B1020]/55 p-4">
                  <p className="mb-2.5 text-xs font-semibold text-[#22D3EE]">
                    {lang === 'ar' ? 'أبرز ما تم تنفيذه' : 'Key Highlights'}
                  </p>
                  <ul className="grid grid-cols-1 gap-2 sm:grid-cols-2">
                    {features.map((feat, idx) => (
                      <li key={idx} className="flex items-start gap-2 text-xs text-[#E2E8F0]">
                        <CheckCircle2
                          className="mt-0.5 h-3.5 w-3.5 shrink-0 text-emerald-400"
                          aria-hidden="true"
                        />
                        <span>{feat}</span>
                      </li>
                    ))}
                  </ul>
                </div>
              )}

              <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-[#6366F1]/15 pt-4">
                {project.technologies.map((tech) => (
                  <TechItemBadge key={tech} tech={tech} />
                ))}
              </div>
            </div>

            {/* Footer CTAs */}
            <div className="flex flex-col gap-2.5 border-t border-[#6366F1]/18 bg-[#0B1020]/65 px-5 pb-[max(1rem,env(safe-area-inset-bottom))] pt-3.5 sm:flex-row sm:items-center sm:justify-end sm:px-6 sm:pb-4">
              {project.liveUrl && (
                <a
                  href={project.liveUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex h-11 items-center justify-center gap-2 rounded-xl brand-gradient-bg px-5 text-xs font-bold text-[#F1F5F9] shadow-md shadow-[#6366F1]/25 transition-opacity hover:opacity-95 sm:h-10 sm:rounded-lg"
                >
                  <span>{UI_TEXT.projects.liveDemo[lang]}</span>
                  <ExternalLink className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                </a>
              )}
              <Link
                to={`/projects/${project.slug}`}
                onClick={() => {
                  trackAnalyticsEvent(
                    'project_view',
                    project.slug,
                    project.name.ar || project.name.en,
                    true,
                  );
                  onClose();
                }}
                className="inline-flex h-11 items-center justify-center gap-2 rounded-xl border border-[#6366F1]/40 bg-[#1B2547]/80 px-5 text-xs font-semibold text-[#F1F5F9] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] sm:h-10 sm:rounded-lg"
              >
                <span>{lang === 'ar' ? 'عرض دراسة الحالة كاملة' : 'View Full Case Study'}</span>
                <ArrowIcon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
              </Link>
            </div>
          </motion.div>
        </motion.div>
      )}
    </AnimatePresence>
  );
};
