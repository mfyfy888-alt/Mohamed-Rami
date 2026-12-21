import React, {useRef, useState} from 'react';
import {Link} from 'react-router-dom';
import {motion} from 'framer-motion';
import {
  ArrowLeft,
  ArrowRight,
  ChevronLeft,
  ChevronRight,
  ExternalLink,
} from 'lucide-react';
import {UI_TEXT} from '../../data/portfolioData';
import type {FirestoreProject} from '../../lib/portfolioService';
import {trackAnalyticsEvent} from '../../lib/analyticsService';
import {useLanguage} from '../../context/LanguageContext';
import {DevicePreviewFrame} from '../motion/DevicePreviewFrame';
import {TechItemBadge} from '../TechIcon';

interface ProjectsCoverflowProps {
  projects: FirestoreProject[];
}

export const ProjectsCoverflow: React.FC<ProjectsCoverflowProps> = ({projects}) => {
  const {lang, isRTL} = useLanguage();
  const [activeIndex, setActiveIndex] = useState(0);
  const pointerStartX = useRef<number | null>(null);

  const count = projects.length;
  const safeIdx = count > 0 ? ((activeIndex % count) + count) % count : 0;
  const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

  if (count === 0) return null;

  const prev = () => setActiveIndex((i) => (i - 1 + count) % count);
  const next = () => setActiveIndex((i) => (i + 1) % count);

  const getOffset = (idx: number): number => {
    let diff = idx - safeIdx;
    if (count > 2) {
      if (diff > count / 2) diff -= count;
      if (diff < -count / 2) diff += count;
    }
    return diff;
  };

  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    pointerStartX.current = e.clientX;
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    if (pointerStartX.current === null || count < 2) return;
    const dx = e.clientX - pointerStartX.current;
    pointerStartX.current = null;
    if (Math.abs(dx) < 42) return;
    if (dx < 0) {
      if (isRTL) prev();
      else next();
    } else {
      if (isRTL) next();
      else prev();
    }
  };

  return (
    <div className="relative overflow-x-clip select-none py-3 sm:py-4">
      <div
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerCancel={() => {
          pointerStartX.current = null;
        }}
        className="relative mx-auto flex min-h-[410px] max-w-5xl items-center justify-center touch-pan-y sm:min-h-[480px]"
        style={{perspective: '1300px'}}
      >
        {projects.map((project, idx) => {
          const rawOffset = getOffset(idx);
          const dirOffset = isRTL ? -rawOffset : rawOffset;
          const abs = Math.abs(rawOffset);
          const isActive = rawOffset === 0;
          const hidden = abs > 2;

          return (
            <motion.article
              key={project.id}
              onClick={() => {
                if (!isActive) setActiveIndex(idx);
              }}
              initial={false}
              animate={{
                x: hidden ? 0 : `${dirOffset * 48}%`,
                z: isActive ? 80 : -abs * 150,
                scale: isActive ? 1 : Math.max(0.68, 1 - abs * 0.2),
                rotateY: isActive ? 0 : dirOffset > 0 ? -22 : 22,
                opacity: hidden ? 0 : isActive ? 1 : Math.max(0.24, 0.68 - abs * 0.22),
              }}
              transition={{type: 'spring', stiffness: 260, damping: 28}}
              style={{
                zIndex: 20 - abs,
                transformStyle: 'preserve-3d',
                pointerEvents: hidden ? 'none' : 'auto',
              }}
              className={`theme-card absolute w-[88%] max-w-[540px] overflow-hidden rounded-2xl shadow-2xl sm:w-[92%] ${
                isActive
                  ? 'border-[#22D3EE]/50 shadow-[0_24px_70px_-20px_rgba(34,211,238,0.28)]'
                  : 'cursor-pointer opacity-80'
              }`}
            >
              <Link
                to={`/projects/${project.slug}`}
                onClick={(e) => {
                  if (!isActive) {
                    e.preventDefault();
                    setActiveIndex(idx);
                    return;
                  }
                  trackAnalyticsEvent(
                    'project_view',
                    project.slug,
                    project.name.ar || project.name.en,
                    true,
                  );
                }}
                className="block"
              >
                <DevicePreviewFrame
                  src={project.coverImage}
                  alt={project.coverAlt[lang] || project.name[lang]}
                  videoUrl={isActive ? project.demoVideoUrl : ''}
                  fallbackTitle={project.name[lang]}
                  isRTL={isRTL}
                />
              </Link>

              <div className="p-4 sm:p-6">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="font-medium text-[#22D3EE]">
                    {UI_TEXT.projects.filters[project.category][lang]}
                  </span>
                  <span className="tabular-nums text-[#94A3B8]">{project.year}</span>
                </div>
                <h3 className="font-display mt-1.5 text-lg font-bold text-[#F1F5F9] sm:text-2xl">
                  {project.name[lang]}
                </h3>
                <p className="mt-1 line-clamp-2 text-xs leading-relaxed text-[#94A3B8] sm:mt-1.5 sm:text-sm">
                  {project.shortDescription[lang]}
                </p>

                {project.technologies.length > 0 && (
                  <div className="mt-3 flex flex-wrap gap-x-3 gap-y-2 border-t border-[#6366F1]/18 pt-3 sm:mt-4 sm:pt-3.5">
                    {project.technologies.slice(0, 4).map((tech) => (
                      <TechItemBadge key={tech} tech={tech} />
                    ))}
                  </div>
                )}

                {isActive && (
                  <div className="mt-4 flex flex-col gap-2 sm:mt-5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
                    {project.liveUrl && (
                      <a
                        href={project.liveUrl}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl brand-gradient-bg px-4 text-xs font-semibold text-[#F1F5F9] hover:opacity-92 sm:w-auto"
                      >
                        <span>{UI_TEXT.projects.liveDemo[lang]}</span>
                        <ExternalLink className="h-3.5 w-3.5" />
                      </a>
                    )}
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
                      className="inline-flex h-10 w-full items-center justify-center gap-1.5 rounded-xl border border-[#6366F1]/40 bg-[#1B2547] px-4 text-xs font-semibold text-[#F1F5F9] hover:border-[#22D3EE] hover:text-[#22D3EE] sm:w-auto"
                    >
                      <span>{UI_TEXT.projects.viewDetails[lang]}</span>
                      <ArrowIcon className="h-3.5 w-3.5" />
                    </Link>
                  </div>
                )}
              </div>
            </motion.article>
          );
        })}
      </div>

      {count > 1 && (
        <div className="mt-4 flex flex-col items-center gap-2 sm:mt-6">
          <p className="text-[11px] text-[#94A3B8] md:hidden">
            {lang === 'ar' ? 'اسحب يميناً أو يساراً للتبديل بين المشاريع' : 'Swipe left or right to browse'}
          </p>
          <div className="flex items-center justify-center gap-4">
            <button
              type="button"
              onClick={isRTL ? next : prev}
              aria-label={lang === 'ar' ? 'المشروع السابق' : 'Previous project'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#6366F1]/35 bg-[#121A33] text-[#F1F5F9] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
            >
              {isRTL ? <ChevronRight className="h-5 w-5" /> : <ChevronLeft className="h-5 w-5" />}
            </button>

            <div className="flex items-center gap-2">
              {projects.map((p, i) => (
                <button
                  key={p.id}
                  type="button"
                  onClick={() => setActiveIndex(i)}
                  aria-label={p.name[lang]}
                  className={`h-2.5 rounded-full transition-all cursor-pointer ${
                    i === safeIdx
                      ? 'w-7 bg-[#22D3EE]'
                      : 'w-2.5 bg-[#6366F1]/40 hover:bg-[#818CF8]'
                  }`}
                />
              ))}
            </div>

            <button
              type="button"
              onClick={isRTL ? prev : next}
              aria-label={lang === 'ar' ? 'المشروع التالي' : 'Next project'}
              className="inline-flex h-10 w-10 items-center justify-center rounded-full border border-[#6366F1]/35 bg-[#121A33] text-[#F1F5F9] transition-colors hover:border-[#22D3EE] hover:text-[#22D3EE] cursor-pointer"
            >
              {isRTL ? <ChevronLeft className="h-5 w-5" /> : <ChevronRight className="h-5 w-5" />}
            </button>
          </div>
        </div>
      )}
    </div>
  );
};
