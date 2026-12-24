import React from 'react';
import {SITE_CONFIG} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSEO} from '../hooks/useSEO';
import {HeroSection} from '../components/sections/HeroSection';
import {TechMarqueeRibbon} from '../components/motion/TechMarqueeRibbon';
import {ProjectsSection} from '../components/sections/ProjectsSection';
import {AboutSection} from '../components/sections/AboutSection';
import {ProcessSection} from '../components/sections/ProcessSection';
import {CustomProjectSection} from '../components/sections/CustomProjectSection';
import {StatsSection, TestimonialsSection} from '../components/sections/StatsAndTestimonials';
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
        jobTitle:
          lang === 'ar'
            ? 'مطوّر مواقع وأنظمة إدارة مخصصة'
            : 'Web & Custom Systems Developer',
        url: SITE_CONFIG.siteUrl,
        telephone: '+201556473465',
        sameAs: [
          'https://wa.me/201556473465',
          'https://www.facebook.com/profile.php?id=100052471821062',
        ],
      },
      {
        '@type': 'ProfessionalService',
        name: SITE_CONFIG.name[lang],
        url: SITE_CONFIG.siteUrl,
        telephone: '+201556473465',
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
      <AboutSection />
      <ProcessSection />
      <CustomProjectSection />
      <TestimonialsSection />
      <FaqSection />
      <ContactSection />
    </>
  );
};

export default HomePage;
