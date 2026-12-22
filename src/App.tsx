import React, {Suspense, lazy, useEffect} from 'react';
import {BrowserRouter, Route, Routes, useLocation} from 'react-router-dom';
import {AnimatePresence, MotionConfig, motion, useReducedMotion} from 'framer-motion';
import {LanguageProvider} from './context/LanguageContext';
import {ThemeProvider} from './context/ThemeContext';
import {SiteDataProvider} from './context/SiteDataContext';
import {ClientAuthProvider} from './context/ClientAuthContext';
import {ErrorBoundary} from './components/ErrorBoundary';
import {Navbar} from './components/Navbar';
import {Footer} from './components/Footer';
import {FloatingActionHub} from './components/FloatingActionHub';
import {AuthModal} from './components/AuthModal';
import {CommandPalette} from './components/CommandPalette';
import {BookingModal} from './components/BookingModal';
import {SectionNavDots} from './components/SectionNavDots';
import {OfflineIndicator} from './components/PWAControls';
import {LottieOrbitBadge} from './components/motion/LottieVisual';
import {LogoIntroSplash} from './components/LogoIntroSplash';
import {WelcomeBanner} from './components/WelcomeBanner';
import {SupportReplyBanner} from './components/SupportReplyBanner';
import {SignOutToast} from './components/SignOutToast';
import {ScrollProgressRail} from './components/motion/ScrollProgressRail';
import {AmbientCursorSpotlight} from './components/motion/AmbientCursorSpotlight';
import {SupportRepliesProvider} from './context/SupportRepliesContext';
import {ADMIN_PATH, isAdminPathname} from './lib/adminRoute';

const HomePage = lazy(() => import('./pages/HomePage'));
const ProjectDetailsPage = lazy(() => import('./pages/ProjectDetailsPage'));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage'));
const ClientPortalPage = lazy(() => import('./pages/ClientPortalPage'));
const BlogListPage = lazy(() => import('./pages/BlogListPage'));
const BlogPostPage = lazy(() => import('./pages/BlogPostPage'));
const PortfolioPdfPage = lazy(() => import('./pages/PortfolioPdfPage'));
const NotFoundPage = lazy(() => import('./pages/NotFoundPage'));
const AdminPage = lazy(() => import('./pages/AdminPage'));

const ScrollToTop: React.FC = () => {
  const {pathname} = useLocation();
  useEffect(() => {
    window.scrollTo({top: 0, behavior: 'auto'});
  }, [pathname]);
  return null;
};

const PageLoader: React.FC = () => (
  <div className="flex min-h-[60svh] items-center justify-center bg-[#0B1020]">
    <LottieOrbitBadge className="h-16 w-16" />
  </div>
);

const AppShell: React.FC = () => {
  const location = useLocation();
  const prefersReducedMotion = useReducedMotion();
  const isAdminRoute = isAdminPathname(location.pathname);

  return (
    <>
      <ScrollToTop />
      {!isAdminRoute && <ScrollProgressRail />}
      {!isAdminRoute && <AmbientCursorSpotlight />}
      {!isAdminRoute && <LogoIntroSplash />}
      <div className="flex min-h-screen flex-col bg-[#0B1020] text-[#F1F5F9]">
        {!isAdminRoute && <SupportReplyBanner />}
        {!isAdminRoute && <WelcomeBanner />}
        {!isAdminRoute && <Navbar />}
        <main className="flex-1">
          <Suspense fallback={<PageLoader />}>
            <AnimatePresence mode="wait">
              <motion.div
                key={location.pathname}
                initial={prefersReducedMotion ? false : {opacity: 0, y: 10}}
                animate={{opacity: 1, y: 0}}
                exit={prefersReducedMotion ? {opacity: 0} : {opacity: 0, y: -8}}
                transition={{duration: 0.28, ease: [0.16, 1, 0.3, 1]}}
              >
                <Routes location={location}>
                  <Route path="/" element={<HomePage />} />
                  <Route path="/projects/:slug" element={<ProjectDetailsPage />} />
                  <Route path="/portal" element={<ClientPortalPage />} />
                  <Route path="/blog" element={<BlogListPage />} />
                  <Route path="/blog/:slug" element={<BlogPostPage />} />
                  <Route path="/resume" element={<PortfolioPdfPage />} />
                  <Route path="/privacy" element={<PrivacyPage />} />
                  <Route path={ADMIN_PATH} element={<AdminPage />} />
                  <Route path={`${ADMIN_PATH}/*`} element={<AdminPage />} />
                  <Route path="*" element={<NotFoundPage />} />
                </Routes>
              </motion.div>
            </AnimatePresence>
          </Suspense>
        </main>
        {!isAdminRoute && <Footer />}
        {!isAdminRoute && <SectionNavDots />}
        {!isAdminRoute && <FloatingActionHub />}
        {!isAdminRoute && <CommandPalette />}
        {!isAdminRoute && <BookingModal />}
        {!isAdminRoute && <AuthModal />}
        <SignOutToast />
        <OfflineIndicator />
      </div>
    </>
  );
};

export default function App() {
  return (
    <ErrorBoundary>
      <MotionConfig reducedMotion="user">
        <ThemeProvider>
          <LanguageProvider>
            <ClientAuthProvider>
              <SiteDataProvider>
                <BrowserRouter>
                  <SupportRepliesProvider>
                    <AppShell />
                  </SupportRepliesProvider>
                </BrowserRouter>
              </SiteDataProvider>
            </ClientAuthProvider>
          </LanguageProvider>
        </ThemeProvider>
      </MotionConfig>
    </ErrorBoundary>
  );
}
