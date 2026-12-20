import React from 'react';
import {SITE_CONFIG} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useSEO} from '../hooks/useSEO';
import {HeroSection} from '../components/sections/HeroSection';
import {ProjectsSection} from '../components/sections/ProjectsSection';
import {AboutSection} from '../components/sections/AboutSection';
import {ProcessSection} from '../components/sections/ProcessSection';
import {PackagesSection} from '../components/sections/PackagesSection';
import {StatsSection, TestimonialsSection} from '../components/sections/StatsAndTestimonials';
import {FaqSection} from '../components/sections/FaqSection';
import {ContactSection} from '../components/sections/ContactSection';

export const HomePage: React.FC = () => {
  const {lang} = useLanguage();

  useSEO({
    title: SITE_CONFIG.seo.homeTitle[lang],
    description: SITE_CONFIG.seo.homeDescription[lang],
    lang,
    path: '/',
  });

  return (
    <>
      <HeroSection />
      <StatsSection />
      <ProjectsSection />
      <AboutSection />
      <ProcessSection />
      <PackagesSection />
      <TestimonialsSection />
      <FaqSection />
      <ContactSection />
    </>
  );
};

export default HomePage;
