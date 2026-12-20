import React, {useState} from 'react';
import {Download, WifiOff, X} from 'lucide-react';
import {UI_TEXT} from '../data/portfolioData';
import {useLanguage} from '../context/LanguageContext';
import {useOnlineStatus, usePWAInstall} from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{fullWidth?: boolean}> = ({fullWidth = false}) => {
  const {lang} = useLanguage();
  const {isInstallable, isInstalled, isIOS, install} = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return null;
  }

  const baseClass = `inline-flex h-10 items-center justify-center gap-2 rounded-lg border border-[#6366F1]/30 bg-[#121A33] px-4 text-xs font-semibold text-[#818CF8] transition-colors hover:border-[#6366F1] hover:bg-[#1B2547] whitespace-nowrap cursor-pointer ${
    fullWidth ? 'w-full' : ''
  }`;

  if (isInstallable) {
    return (
      <button type="button" onClick={install} className={baseClass}>
        <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
        <span>{UI_TEXT.nav.installApp[lang]}</span>
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button type="button" onClick={() => setShowIOSGuide(true)} className={baseClass}>
          <Download className="h-4 w-4 shrink-0" aria-hidden="true" />
          <span>{UI_TEXT.nav.installApp[lang]}</span>
        </button>

        {showIOSGuide && (
          <div
            className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
            role="dialog"
            aria-modal="true"
            aria-labelledby="ios-install-title"
          >
            <div className="w-full max-w-sm rounded-2xl border border-[#6366F1]/30 bg-[#121A33] p-6">
              <div className="flex items-start justify-between gap-4">
                <h3 id="ios-install-title" className="text-lg font-semibold text-[#F1F5F9]">
                  {UI_TEXT.pwa.iosTitle[lang]}
                </h3>
                <button
                  type="button"
                  onClick={() => setShowIOSGuide(false)}
                  aria-label={UI_TEXT.pwa.close[lang]}
                  className="inline-flex h-8 w-8 items-center justify-center rounded-lg text-[#94A3B8] hover:bg-[#1B2547] hover:text-[#F1F5F9] cursor-pointer"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
              <div className="mt-4 space-y-2 text-sm leading-relaxed text-[#94A3B8]">
                <p>{UI_TEXT.pwa.iosStep1[lang]}</p>
                <p>{UI_TEXT.pwa.iosStep2[lang]}</p>
              </div>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-6 h-10 w-full rounded-lg brand-gradient-bg text-sm font-semibold text-[#F1F5F9] cursor-pointer"
              >
                {UI_TEXT.pwa.close[lang]}
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const {lang} = useLanguage();
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed bottom-5 start-5 z-50 flex items-center gap-2 rounded-lg border border-[#6366F1]/40 bg-[#16130B] px-3.5 py-2 text-xs font-medium text-[#818CF8] shadow-lg"
    >
      <WifiOff className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
      <span>{UI_TEXT.pwa.offline[lang]}</span>
    </div>
  );
};
