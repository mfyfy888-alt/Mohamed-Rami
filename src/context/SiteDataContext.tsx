import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import type {FaqItem, PackageItem, ServiceItem} from '../data/portfolioData';
import {
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  subscribePublishedProjects,
  subscribeSiteSettings,
  type FirestoreProject,
  type SiteSettingsDoc,
} from '../lib/portfolioService';
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchPaymentSettings,
  subscribePaymentSettings,
  type PaymentSettingsDoc,
} from '../lib/paymentService';
import {
  subscribePublishedTestimonials,
  type TestimonialDoc,
} from '../lib/testimonialsService';

interface SiteDataContextValue {
  settings: SiteSettingsDoc;
  settingsLoaded: boolean;
  paymentSettings: PaymentSettingsDoc;
  projects: FirestoreProject[];
  projectsLoaded: boolean;
  projectsError: boolean;
  testimonials: TestimonialDoc[];
  testimonialsLoaded: boolean;
  buildDynamicWhatsAppUrl: (message: string) => string;
  buildSupportWhatsAppUrl: (message: string) => string;
  supportPhoneDisplay: string;
  reloadSettings: () => Promise<void>;
  reloadPaymentSettings: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue | undefined>(undefined);

function normalizeSettings(remote: SiteSettingsDoc): SiteSettingsDoc {
  return {
    contact: remote.contact || DEFAULT_SITE_SETTINGS.contact,
    services: Array.isArray(remote.services)
      ? (remote.services as ServiceItem[])
      : DEFAULT_SITE_SETTINGS.services,
    packages: Array.isArray(remote.packages)
      ? (remote.packages as PackageItem[])
      : DEFAULT_SITE_SETTINGS.packages,
    faq: Array.isArray(remote.faq) ? (remote.faq as FaqItem[]) : DEFAULT_SITE_SETTINGS.faq,
    updatedAt: remote.updatedAt ?? null,
  };
}

export const SiteDataProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [settings, setSettings] = useState<SiteSettingsDoc>(DEFAULT_SITE_SETTINGS);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettingsDoc>(
    DEFAULT_PAYMENT_SETTINGS,
  );
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const [projects, setProjects] = useState<FirestoreProject[]>([]);
  const [projectsLoaded, setProjectsLoaded] = useState(false);
  const [projectsError, setProjectsError] = useState(false);

  const [testimonials, setTestimonials] = useState<TestimonialDoc[]>([]);
  const [testimonialsLoaded, setTestimonialsLoaded] = useState(false);

  const loadSettings = useCallback(async (force: boolean) => {
    try {
      const remote = await fetchSiteSettings({force});
      if (remote) {
        setSettings(normalizeSettings(remote));
      }
    } catch {
      // Gracefully keep default configuration if Firestore settings doc is not initialized yet
    } finally {
      setSettingsLoaded(true);
    }
  }, []);

  const reloadSettings = useCallback(async () => {
    await loadSettings(true);
  }, [loadSettings]);

  const loadPaymentSettings = useCallback(async (force: boolean) => {
    try {
      const remote = await fetchPaymentSettings({force});
      if (remote) {
        setPaymentSettings(remote);
      }
    } catch {
      // Gracefully keep default configuration if payment settings doc is not initialized yet
    }
  }, []);

  const reloadPaymentSettings = useCallback(async () => {
    await loadPaymentSettings(true);
  }, [loadPaymentSettings]);

  useEffect(() => {
    // Centralized live Firestore listeners so edits in /admin (packages, prices,
    // discounts, services, FAQ, contact info, payment toggles, projects, reviews)
    // reflect instantaneously across the entire public website without refresh.
    const unsubSite = subscribeSiteSettings((remote) => {
      if (remote) {
        setSettings(normalizeSettings(remote));
      }
      setSettingsLoaded(true);
    });
    const unsubPayment = subscribePaymentSettings((remote) => {
      if (remote) {
        setPaymentSettings(remote);
      }
    });
    const unsubProjects = subscribePublishedProjects(
      (list) => {
        setProjects(list);
        setProjectsError(false);
        setProjectsLoaded(true);
      },
      () => {
        setProjectsError(true);
        setProjectsLoaded(true);
      },
    );
    const unsubTestimonials = subscribePublishedTestimonials((list) => {
      setTestimonials(list);
      setTestimonialsLoaded(true);
    });

    // Fallback readiness gate in case offline/blocked snapshots delay initial emission
    const fallbackTimer = window.setTimeout(() => {
      setSettingsLoaded(true);
      setProjectsLoaded(true);
      setTestimonialsLoaded(true);
    }, 3500);

    return () => {
      window.clearTimeout(fallbackTimer);
      unsubSite();
      unsubPayment();
      unsubProjects();
      unsubTestimonials();
    };
  }, []);

  const buildDynamicWhatsAppUrl = useCallback(
    (message: string) => {
      const num =
        settings.contact.whatsappNumberIntl.replace(/[^\d]/g, '') || '201556473465';
      return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
    },
    [settings.contact.whatsappNumberIntl],
  );

  const buildSupportWhatsAppUrl = useCallback(
    (message: string) => {
      const supportNum = (settings.contact.supportWhatsappNumberIntl || '').replace(/[^\d]/g, '');
      const fallbackNum =
        settings.contact.whatsappNumberIntl.replace(/[^\d]/g, '') || '201556473465';
      const num = supportNum.length >= 8 ? supportNum : fallbackNum;
      return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
    },
    [settings.contact.supportWhatsappNumberIntl, settings.contact.whatsappNumberIntl],
  );

  const supportPhoneDisplay =
    (settings.contact.supportPhoneDisplay || '').trim() ||
    settings.contact.phoneDisplay;

  return (
    <SiteDataContext.Provider
      value={{
        settings,
        settingsLoaded,
        paymentSettings,
        projects,
        projectsLoaded,
        projectsError,
        testimonials,
        testimonialsLoaded,
        buildDynamicWhatsAppUrl,
        buildSupportWhatsAppUrl,
        supportPhoneDisplay,
        reloadSettings,
        reloadPaymentSettings,
      }}
    >
      {children}
    </SiteDataContext.Provider>
  );
};

export function useSiteData(): SiteDataContextValue {
  const ctx = useContext(SiteDataContext);
  if (!ctx) {
    throw new Error('useSiteData must be used within a SiteDataProvider');
  }
  return ctx;
}
