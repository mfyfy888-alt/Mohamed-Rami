import React from 'react';
import {useLanguage} from '../../context/LanguageContext';

const ITEMS_AR = [
  'منيو مطاعم رقمي',
  'مواقع تعريفية للشركات',
  'متاجر إلكترونية',
  'لوحات تحكم مخصصة',
  'طلبات واتساب مباشرة',
  'تصميم متجاوب وسريع',
  'دعم اللغتين عربي وإنجليزي',
  'React & TypeScript',
  'Tailwind CSS',
  'Firebase',
];

const ITEMS_EN = [
  'Digital Restaurant Menus',
  'Business Websites',
  'E-commerce Stores',
  'Custom Admin Dashboards',
  'WhatsApp Order Flows',
  'Responsive & Fast UX',
  'Bilingual RTL & LTR',
  'React & TypeScript',
  'Tailwind CSS',
  'Firebase',
];

/**
 * Subtle infinite marquee ribbon divider showcasing core services and technologies.
 * Pauses effortlessly on hover and respects prefers-reduced-motion via CSS.
 */
export const TechMarqueeRibbon: React.FC = () => {
  const {lang} = useLanguage();
  const items = lang === 'ar' ? ITEMS_AR : ITEMS_EN;

  const renderGroup = (prefix: string) => (
    <div className="flex shrink-0 items-center gap-7 pe-7">
      {items.map((label, idx) => (
        <span
          key={`${prefix}-${idx}`}
          className="inline-flex items-center gap-7 whitespace-nowrap text-xs font-medium tracking-wide text-[#CBD5E1]/85 sm:text-sm"
        >
          <span className={idx % 3 === 0 ? 'text-[#22D3EE]' : undefined}>{label}</span>
          <span aria-hidden="true" className="text-[#6366F1]/55">
            ·
          </span>
        </span>
      ))}
    </div>
  );

  return (
    <div
      aria-label={lang === 'ar' ? 'الخدمات والتقنيات' : 'Services and Technologies'}
      className="marquee-container relative overflow-hidden border-y border-[#6366F1]/18 bg-[#0E152B]/90 py-4 select-none"
    >
      {/* Edge fade scrims */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 start-0 z-10 w-16 bg-gradient-to-r from-[#0E152B] to-transparent sm:w-28"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-y-0 end-0 z-10 w-16 bg-gradient-to-l from-[#0E152B] to-transparent sm:w-28"
      />

      <div dir="ltr" className="marquee-track flex w-max">
        {renderGroup('a')}
        {renderGroup('b')}
      </div>
    </div>
  );
};
