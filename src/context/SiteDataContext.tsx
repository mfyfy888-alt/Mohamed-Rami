import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import type {FaqItem, PackageItem, ServiceItem} from '../data/portfolioData';
import {
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  type SiteSettingsDoc,
} from '../lib/portfolioService';
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchPaymentSettings,
  subscribePaymentSettings,
  type PaymentSettingsDoc,
} from '../lib/paymentService';

interface SiteDataContextValue {
  settings: SiteSettingsDoc;
  settingsLoaded: boolean;
  paymentSettings: PaymentSettingsDoc;
  buildDynamicWhatsAppUrl: (message: string) => string;
  reloadSettings: () => Promise<void>;
  reloadPaymentSettings: () => Promise<void>;
}

const SiteDataContext = createContext<SiteDataContextValue | undefined>(undefined);

export const SiteDataProvider: React.FC<{children: React.ReactNode}> = ({children}) => {
  const [settings, setSettings] = useState<SiteSettingsDoc>(DEFAULT_SITE_SETTINGS);
  const [paymentSettings, setPaymentSettings] = useState<PaymentSettingsDoc>(
    DEFAULT_PAYMENT_SETTINGS,
  );
  const [settingsLoaded, setSettingsLoaded] = useState(false);

  const loadSettings = useCallback(async (force: boolean) => {
    try {
      const remote = await fetchSiteSettings({force});
      if (remote) {
        setSettings({
          contact: remote.contact || DEFAULT_SITE_SETTINGS.contact,
          services: Array.isArray(remote.services)
            ? (remote.services as ServiceItem[])
            : DEFAULT_SITE_SETTINGS.services,
          packages: Array.isArray(remote.packages)
            ? (remote.packages as PackageItem[])
            : DEFAULT_SITE_SETTINGS.packages,
          faq: Array.isArray(remote.faq) ? (remote.faq as FaqItem[]) : DEFAULT_SITE_SETTINGS.faq,
          updatedAt: remote.updatedAt ?? null,
        });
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
    void loadSettings(false);
    // Live listener on the single compact settings/payment doc so toggling
    // Vodafone Cash, Etisalat Cash, or InstaPay reflects instantaneously across the entire site.
    const unsubPayment = subscribePaymentSettings((remote) => {
      if (remote) {
        setPaymentSettings(remote);
      }
    });
    return () => {
      unsubPayment();
    };
  }, [loadSettings]);

  const buildDynamicWhatsAppUrl = useCallback(
    (message: string) => {
      const num =
        settings.contact.whatsappNumberIntl.replace(/[^\d]/g, '') || '201556473465';
      return `https://wa.me/${num}?text=${encodeURIComponent(message)}`;
    },
    [settings.contact.whatsappNumberIntl],
  );

  return (
    <SiteDataContext.Provider
      value={{
        settings,
        settingsLoaded,
        paymentSettings,
        buildDynamicWhatsAppUrl,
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
