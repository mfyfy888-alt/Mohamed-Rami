import React from 'react';
import {
  Atom,
  Bot,
  Cloud,
  Code2,
  FileCode2,
  Flame,
  Languages,
  MessageCircle,
  Palette,
  Smartphone,
  Wind,
  Zap,
} from 'lucide-react';
import type {TechKey} from '../data/portfolioData';

export const TECH_META: Record<TechKey, {label: string; icon: React.ComponentType<{className?: string}>}> = {
  react: {label: 'React', icon: Atom},
  typescript: {label: 'TypeScript', icon: FileCode2},
  javascript: {label: 'JavaScript', icon: Code2},
  tailwind: {label: 'Tailwind CSS', icon: Wind},
  firebase: {label: 'Firebase', icon: Flame},
  vite: {label: 'Vite', icon: Zap},
  html: {label: 'HTML5', icon: Code2},
  css: {label: 'CSS3', icon: Palette},
  pwa: {label: 'PWA', icon: Smartphone},
  i18n: {label: 'AR / EN', icon: Languages},
  whatsapp: {label: 'WhatsApp', icon: MessageCircle},
  ai: {label: 'AI Chat', icon: Bot},
  cloudflare: {label: 'Cloudflare', icon: Cloud},
};

export const TechItemBadge: React.FC<{tech: TechKey; showLabel?: boolean}> = ({
  tech,
  showLabel = true,
}) => {
  const meta = TECH_META[tech];
  const Icon = meta.icon;
  return (
    <span className="inline-flex items-center gap-1.5 text-xs text-[#94A3B8] whitespace-nowrap">
      <Icon className="h-3.5 w-3.5 text-[#6366F1] shrink-0" aria-hidden="true" />
      {showLabel && <span>{meta.label}</span>}
    </span>
  );
};
