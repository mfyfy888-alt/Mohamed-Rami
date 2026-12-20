import React, {useEffect, useRef, useState} from 'react';
import {useReducedMotion} from 'framer-motion';
import {SmartImage} from '../SmartImage';

interface DevicePreviewFrameProps {
  src: string;
  alt: string;
  videoUrl?: string;
  fallbackTitle: string;
  isRTL?: boolean;
}

export const DevicePreviewFrame: React.FC<DevicePreviewFrameProps> = ({
  src,
  alt,
  videoUrl,
  fallbackTitle,
  isRTL = false,
}) => {
  const prefersReducedMotion = useReducedMotion();
  const containerRef = useRef<HTMLDivElement | null>(null);
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const [shouldPlayVideo, setShouldPlayVideo] = useState(false);
  const [videoReady, setVideoReady] = useState(false);

  const hasVideo = Boolean(videoUrl && videoUrl.trim().length > 0 && !prefersReducedMotion);

  // On touch/mobile devices, auto-play muted looping preview when scrolled into view
  useEffect(() => {
    if (!hasVideo || !containerRef.current) return;
    const isTouch = !window.matchMedia('(hover: hover) and (pointer: fine)').matches;
    if (!isTouch) return;

    const observer = new IntersectionObserver(
      (entries) => {
        setShouldPlayVideo(Boolean(entries[0]?.isIntersecting));
      },
      {threshold: 0.45},
    );
    observer.observe(containerRef.current);
    return () => observer.disconnect();
  }, [hasVideo]);

  useEffect(() => {
    if (!videoRef.current || !hasVideo) return;
    if (shouldPlayVideo) {
      void videoRef.current.play().catch(() => {});
    } else {
      videoRef.current.pause();
    }
  }, [shouldPlayVideo, hasVideo]);

  const MediaContent = (
    <div className="relative h-full w-full overflow-hidden bg-[#0B1020]">
      <SmartImage
        src={src}
        alt={alt}
        fallbackTitle={fallbackTitle}
        wrapperClassName="h-full w-full"
        className={`h-full w-full object-cover transition-transform duration-500 ease-out group-hover:scale-[1.03] ${
          videoReady && shouldPlayVideo ? 'opacity-0' : 'opacity-100'
        }`}
      />
      {hasVideo && (
        <video
          ref={videoRef}
          src={videoUrl}
          muted
          loop
          playsInline
          preload="none"
          onCanPlay={() => setVideoReady(true)}
          className={`absolute inset-0 h-full w-full object-cover transition-opacity duration-300 ${
            videoReady && shouldPlayVideo ? 'opacity-100' : 'opacity-0'
          }`}
        />
      )}
    </div>
  );

  return (
    <div
      ref={containerRef}
      onMouseEnter={() => hasVideo && setShouldPlayVideo(true)}
      onMouseLeave={() => hasVideo && setShouldPlayVideo(false)}
      className="relative flex h-full min-h-[260px] items-center justify-center bg-gradient-to-br from-[#0E1529] via-[#121A33] to-[#1B2547] p-5 sm:p-7"
    >
      {/* Subtle ambient glow behind devices */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 opacity-60"
        style={{
          background:
            'radial-gradient(ellipse 65% 55% at 50% 50%, rgba(99, 102, 241, 0.22), rgba(34, 211, 238, 0.08) 45%, transparent 72%)',
        }}
      />

      {/* Laptop mockup frame */}
      <div className="relative z-10 w-full max-w-[92%]">
        <div className="rounded-t-xl border border-[#818CF8]/30 bg-[#0B1020] p-1.5 shadow-2xl shadow-black/60">
          <div className="mb-1.5 flex items-center gap-1.5 px-1.5">
            <span className="h-1.5 w-1.5 rounded-full bg-[#6366F1]/70" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#818CF8]/50" />
            <span className="h-1.5 w-1.5 rounded-full bg-[#22D3EE]/70" />
          </div>
          <div className="aspect-[16/10] w-full overflow-hidden rounded-md border border-[#1B2547]">
            {MediaContent}
          </div>
        </div>
        {/* Laptop base */}
        <div className="mx-auto h-2.5 w-[106%] -ms-[3%] rounded-b-lg border-x border-b border-[#818CF8]/25 bg-gradient-to-b from-[#1B2547] to-[#0E1529]" />
      </div>

      {/* Floating mobile phone frame */}
      <div
        aria-hidden="true"
        className={`pointer-events-none absolute bottom-4 z-20 hidden w-[23%] max-w-[116px] rounded-[16px] border border-[#22D3EE]/40 bg-[#0B1020] p-1 shadow-2xl shadow-black/75 sm:block ${
          isRTL ? 'left-5' : 'right-5'
        }`}
      >
        <div className="mx-auto mb-1 h-1 w-7 rounded-full bg-[#1B2547]" />
        <div className="aspect-[9/16] w-full overflow-hidden rounded-[11px] bg-[#121A33]">
          <img
            src={src}
            alt=""
            referrerPolicy="no-referrer"
            loading="lazy"
            className="h-full w-full object-cover object-center"
          />
        </div>
      </div>
    </div>
  );
};
