import React from 'react';
import {SITE_CONFIG} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSEO} from '../hooks/useSEO';
import {HeroSection} from '../components/sections/HeroSection';
import {TechMarqueeRibbon} from '../components/motion/TechMarqueeRibbon';
import {ProjectsSection} from '../components/sections/ProjectsSection';
import {CraftShowcaseSection} from '../components/sections/CraftShowcaseSection';
import {AboutSection} from '../components/sections/AboutSection';
import {ProcessSection} from '../components/sections/ProcessSection';
import {PackagesSection} from '../components/sections/PackagesSection';
import {CostCalculatorSection} from '../components/sections/CostCalculatorSection';
import {StatsSection, TestimonialsSection} from '../components/sections/StatsAndTestimonials';
import {BlogPreviewSection} from '../components/sections/BlogPreviewSection';
import {FaqSection} from '../components/sections/FaqSection';
import {ContactSection} from '../components/sections/ContactSection';

export const HomePage: React.FC = () => {
  const {lang} = useLanguage();

  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'Person',
        name: 'Mohamed Rami',
        alternateName: 'محمد رامي',
        jobTitle: lang === 'ar' ? 'مطوّر مواقع وتطبيقات ويب' : 'Web Developer',
        url: SITE_CONFIG.siteUrl,
        telephone: '+201153925722',
        sameAs: [
          'https://wa.me/201153925722',
          'https://www.facebook.com/profile.php?id=100052471821062',
        ],
      },
      {
        '@type': 'ProfessionalService',
        name: SITE_CONFIG.name[lang],
        url: SITE_CONFIG.siteUrl,
        telephone: '+201153925722',
        description: SITE_CONFIG.seo.homeDescription[lang],
        areaServed: 'EG',
        availableLanguage: ['Arabic', 'English'],
      },
    ],
  };

  useSEO({
    title: SITE_CONFIG.seo.homeTitle[lang],
    description: SITE_CONFIG.seo.homeDescription[lang],
    lang,
    path: '/',
    jsonLd: homeJsonLd,
  });

  return (
    <>
      <HeroSection />
      <StatsSection />
      <TechMarqueeRibbon />
      <ProjectsSection />
      <CraftShowcaseSection />
      <AboutSection />
      <ProcessSection />
      <PackagesSection />
      <CostCalculatorSection />
      <TestimonialsSection />
      <BlogPreviewSection />
      <FaqSection />
      <ContactSection />
    </>
  );
};

export default HomePage;
