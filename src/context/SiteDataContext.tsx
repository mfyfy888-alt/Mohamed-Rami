import React, {createContext, useCallback, useContext, useEffect, useState} from 'react';
import {Timestamp, doc, onSnapshot} from 'firebase/firestore';
import {db} from '../lib/firebase';
import type {FaqItem, PackageItem, ServiceItem} from '../data/portfolioData';
import {
  DEFAULT_SITE_SETTINGS,
  fetchSiteSettings,
  type ContactSettings,
  type SiteSettingsDoc,
} from '../lib/portfolioService';
import {
  DEFAULT_PAYMENT_SETTINGS,
  fetchPaymentSettings,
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

  const reloadSettings = useCallback(async () => {
    try {
      const remote = await fetchSiteSettings();
      if (remote) {
        setSettings(remote);
      }
    } catch {
      // Gracefully keep default configuration if Firestore settings doc is not initialized yet
    } finally {
      setSettingsLoaded(true);
    }
  }, []);

  const reloadPaymentSettings = useCallback(async () => {
    try {
      const remote = await fetchPaymentSettings();
      if (remote) {
        setPaymentSettings(remote);
      }
    } catch {
      // Gracefully keep default configuration if payment settings doc is not initialized yet
    }
  }, []);

  useEffect(() => {
    void reloadPaymentSettings();
    const unsub = onSnapshot(
      doc(db, 'settings', 'site'),
      (snap) => {
        if (snap.exists()) {
          const data = snap.data() as Record<string, unknown>;
          setSettings({
            contact: (data.contact as ContactSettings) || DEFAULT_SITE_SETTINGS.contact,
            services: Array.isArray(data.services)
              ? (data.services as ServiceItem[])
              : DEFAULT_SITE_SETTINGS.services,
            packages: Array.isArray(data.packages)
              ? (data.packages as PackageItem[])
              : DEFAULT_SITE_SETTINGS.packages,
            faq: Array.isArray(data.faq) ? (data.faq as FaqItem[]) : DEFAULT_SITE_SETTINGS.faq,
            updatedAt: (data.updatedAt as Timestamp) ?? null,
          });
        }
        setSettingsLoaded(true);
      },
      () => {
        void reloadSettings();
      },
    );
    return () => unsub();
  }, [reloadSettings, reloadPaymentSettings]);

  const buildDynamicWhatsAppUrl = useCallback(
    (message: string) => {
      const num =
        settings.contact.whatsappNumberIntl.replace(/[^\d]/g, '') || '201153925722';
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
