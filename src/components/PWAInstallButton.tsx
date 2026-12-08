import React, { useState } from 'react';
import { Download, Smartphone, WifiOff } from 'lucide-react';
import { useOnlineStatus, usePWAInstall } from '../hooks/usePWAInstall';

export const PWAInstallButton: React.FC<{ variant?: 'compact' | 'card' }> = ({
  variant = 'compact',
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isInstalled) {
    return variant === 'card' ? (
      <p className="text-sm text-[#15803D] dark:text-[#4ADE80] font-medium">
        Application installée en mode autonome.
      </p>
    ) : null;
  }

  if (isInstallable) {
    return (
      <button
        type="button"
        onClick={install}
        className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] text-sm font-semibold hover:opacity-90 transition-opacity whitespace-nowrap shrink-0"
      >
        <Download className="w-4 h-4" />
        Installer l’app
      </button>
    );
  }

  if (isIOS) {
    return (
      <>
        <button
          type="button"
          onClick={() => setShowIOSGuide(true)}
          className="inline-flex items-center justify-center gap-2 min-h-[44px] px-4 py-2 rounded-xl border border-[#E2E5EA] dark:border-[#262E3D] text-sm font-medium text-[#1B1F2A] dark:text-[#EEF1F6] hover:bg-[#E7ECFF]/40 transition-colors whitespace-nowrap shrink-0"
        >
          <Smartphone className="w-4 h-4" />
          Installer sur iOS
        </button>

        {showIOSGuide && (
          <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
            <div className="w-full max-w-sm rounded-2xl bg-white dark:bg-[#181D27] border border-[#E2E5EA] dark:border-[#262E3D] p-6 shadow-card">
              <h3 className="text-lg font-bold text-[#1B1F2A] dark:text-[#EEF1F6]">
                Installer sur iPhone / iPad
              </h3>
              <ol className="mt-3 space-y-2 text-sm text-[#5B6472] dark:text-[#9AA5B8] list-decimal pl-4">
                <li>Appuie sur le bouton Partager dans la barre Safari.</li>
                <li>Fais défiler puis choisis « Sur l’écran d’accueil ».</li>
              </ol>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="mt-5 w-full min-h-[48px] rounded-xl bg-[#3B5BDB] dark:bg-[#7C9BFF] text-white dark:text-[#0F1218] font-semibold text-sm"
              >
                Compris
              </button>
            </div>
          </div>
        )}
      </>
    );
  }

  if (variant === 'card') {
    return (
      <p className="text-sm text-[#5B6472] dark:text-[#9AA5B8]">
        Ouvre le menu de ton navigateur Chrome/Android puis choisis « Ajouter à l’écran d’accueil » pour l’installer en PWA.
      </p>
    );
  }

  return null;
};

export const OfflineIndicator: React.FC = () => {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      className="fixed top-16 right-4 z-50 flex items-center gap-2 rounded-xl bg-[#FEF3C7] dark:bg-[#422006] border border-[#B45309]/30 px-3 py-2 text-xs font-medium text-[#B45309] dark:text-[#FBBF24] shadow-card"
    >
      <WifiOff className="w-4 h-4 shrink-0" />
      <span>Hors ligne · Cours et cartes disponibles</span>
    </div>
  );
};
