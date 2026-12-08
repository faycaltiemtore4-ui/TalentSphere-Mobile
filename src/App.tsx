import { useCallback, useEffect, useState } from 'react';
import {
  Compass,
  MessageSquare,
  BarChart3,
  Settings,
} from 'lucide-react';
import { getOrCreateSettings } from './data/db';
import type { SettingsRecord } from './types';
import { PlacementFlow } from './screens/PlacementFlow';
import { HomeScreen, type DurationChoice } from './screens/HomeScreen';
import { ChatScreen } from './screens/ChatScreen';
import { ProgressScreen } from './screens/ProgressScreen';
import { WordsScreen } from './screens/WordsScreen';
import { ErrorsScreen } from './screens/ErrorsScreen';
import { SettingsScreen } from './screens/SettingsScreen';
import { SessionScreen } from './screens/SessionScreen';
import { OfflineIndicator, PWAInstallButton } from './components/PWAInstallButton';

type ActiveView =
  | 'home'
  | 'chat'
  | 'progress'
  | 'words'
  | 'errors'
  | 'settings';

export default function App() {
  const [settings, setSettings] = useState<SettingsRecord | null>(null);
  const [activeView, setActiveView] = useState<ActiveView>('home');
  const [activeSession, setActiveSession] = useState<{
    duration: DurationChoice;
    alarmTriggered: boolean;
  } | null>(null);
  const [testMode, setTestMode] = useState<'placement' | 'J30' | 'J60' | 'J90' | null>(null);

  const refreshSettings = useCallback(async () => {
    const s = await getOrCreateSettings();
    setSettings(s);
    localStorage.setItem('jarvis-theme', s.theme);
    document.documentElement.classList.toggle('dark', s.theme === 'dark');
    document.documentElement.classList.toggle('text-large', s.textSize === 'large');
  }, []);

  useEffect(() => {
    refreshSettings();
  }, [refreshSettings]);

  if (!settings) {
    return (
      <div className="min-h-screen bg-[#F7F8FB] dark:bg-[#0F1218] flex items-center justify-center text-sm text-[#5B6472] dark:text-[#9AA5B8]">
        Chargement de Teacher JARVIS...
      </div>
    );
  }

  // FIRST LAUNCH ROUTE GUARD: nothing accessible until placementDone === true
  if (!settings.placementDone || testMode !== null) {
    const mode = !settings.placementDone ? 'placement' : testMode!;
    return (
      <>
        <OfflineIndicator />
        <PlacementFlow
          settings={settings}
          mode={mode}
          onCompleted={async () => {
            setTestMode(null);
            await refreshSettings();
            setActiveView('home');
          }}
          onCancel={
            settings.placementDone
              ? () => setTestMode(null)
              : undefined
          }
        />
      </>
    );
  }

  // FULLSCREEN LOCKED SESSION
  if (activeSession) {
    return (
      <>
        <OfflineIndicator />
        <SessionScreen
          settings={settings}
          duration={activeSession.duration}
          alarmTriggered={activeSession.alarmTriggered}
          onExitSession={async () => {
            setActiveSession(null);
            await refreshSettings();
            setActiveView('home');
          }}
        />
      </>
    );
  }

  const primaryTabs: Array<{ id: ActiveView; label: string; icon: typeof Compass }> = [
    { id: 'home', label: 'Parcours', icon: Compass },
    { id: 'chat', label: 'Parler', icon: MessageSquare },
    { id: 'progress', label: 'Bilan', icon: BarChart3 },
  ];

  const isPrimaryTabActive = (tabId: ActiveView) => {
    if (tabId === 'progress' && (activeView === 'words' || activeView === 'errors')) {
      return true;
    }
    return activeView === tabId;
  };

  return (
    <div className="min-h-screen bg-[#F7F8FB] dark:bg-[#0F1218] text-[#1B1F2A] dark:text-[#EEF1F6] flex flex-col md:flex-row">
      <OfflineIndicator />

      {/* Desktop Left Sidebar — Zero-Decision 3-Tab Shell */}
      <aside className="hidden md:flex md:w-64 md:flex-col md:fixed md:inset-y-0 bg-white dark:bg-[#181D27] border-r border-[#E2E5EA] dark:border-[#262E3D] p-5 justify-between">
        <div className="space-y-6">
          <div className="px-2">
            <span className="font-display font-bold text-lg tracking-tight">
              Teacher JARVIS
            </span>
          </div>

          <nav className="space-y-1">
            {primaryTabs.map((t) => {
              const Icon = t.icon;
              const active = isPrimaryTabActive(t.id);
              return (
                <button
                  key={t.id}
                  type="button"
                  onClick={() => setActiveView(t.id)}
                  className={`w-full min-h-[48px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                    active
                      ? 'bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] font-semibold'
                      : 'text-[#5B6472] dark:text-[#9AA5B8] hover:text-[#1B1F2A] dark:hover:text-[#EEF1F6]'
                  }`}
                >
                  <Icon className="w-5 h-5 shrink-0" />
                  <span>{t.label}</span>
                </button>
              );
            })}

            <div className="pt-4 mt-4 border-t border-[#E2E5EA] dark:border-[#262E3D]">
              <button
                type="button"
                onClick={() => setActiveView('settings')}
                className={`w-full min-h-[44px] px-3.5 rounded-xl flex items-center gap-3 text-sm font-medium transition-colors ${
                  activeView === 'settings'
                    ? 'bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF] font-semibold'
                    : 'text-[#5B6472] dark:text-[#9AA5B8] hover:text-[#1B1F2A] dark:hover:text-[#EEF1F6]'
                }`}
              >
                <Settings className="w-4 h-4 shrink-0" />
                <span>Réglages</span>
              </button>
            </div>
          </nav>
        </div>

        <div className="pt-4">
          <PWAInstallButton />
        </div>
      </aside>

      {/* Mobile Compact Header */}
      <header className="md:hidden sticky top-0 z-30 h-14 bg-white/90 dark:bg-[#181D27]/90 backdrop-blur-md border-b border-[#E2E5EA] dark:border-[#262E3D] px-4 flex items-center justify-between gap-3">
        <span className="font-display font-bold text-base tracking-tight whitespace-nowrap">
          Teacher JARVIS
        </span>
        <div className="flex items-center gap-2 shrink-0">
          <PWAInstallButton />
          <button
            type="button"
            aria-label="Réglages"
            onClick={() => setActiveView('settings')}
            className={`min-h-[44px] min-w-[44px] rounded-xl flex items-center justify-center ${
              activeView === 'settings'
                ? 'bg-[#E7ECFF] dark:bg-[#242D44] text-[#3B5BDB] dark:text-[#7C9BFF]'
                : 'text-[#5B6472] dark:text-[#9AA5B8]'
            }`}
          >
            <Settings className="w-5 h-5" />
          </button>
        </div>
      </header>

      {/* Main Content Area */}
      <main className="flex-1 md:pl-64 pb-24 md:pb-10">
        <div className="max-w-6xl mx-auto px-4 md:px-8 py-6 md:py-8">
          {activeView === 'home' && (
            <HomeScreen
              settings={settings}
              onStartSession={(duration, alarmTriggered = false) =>
                setActiveSession({ duration, alarmTriggered })
              }
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'chat' && <ChatScreen settings={settings} />}

          {activeView === 'progress' && (
            <ProgressScreen
              settings={settings}
              onStartMilestoneTest={(kind) => setTestMode(kind)}
              onSettingsUpdated={refreshSettings}
              onOpenWords={() => setActiveView('words')}
              onOpenErrors={() => setActiveView('errors')}
              onOpenSettings={() => setActiveView('settings')}
            />
          )}

          {activeView === 'words' && (
            <WordsScreen
              settings={settings}
              onBack={() => setActiveView('progress')}
            />
          )}

          {activeView === 'errors' && (
            <ErrorsScreen onBack={() => setActiveView('progress')} />
          )}

          {activeView === 'settings' && (
            <SettingsScreen
              settings={settings}
              onSettingsUpdated={refreshSettings}
              onRetakePlacement={() => setTestMode('placement')}
            />
          )}
        </div>
      </main>

      {/* Mobile Bottom Tab Bar — 3 Focused Destinations */}
      <nav
        aria-label="Navigation principale"
        className="md:hidden fixed bottom-0 left-0 right-0 z-40 h-16 pb-safe bg-white/95 dark:bg-[#181D27]/95 backdrop-blur-md border-t border-[#E2E5EA] dark:border-[#262E3D] grid grid-cols-3 items-center"
      >
        {primaryTabs.map((t) => {
          const Icon = t.icon;
          const active = isPrimaryTabActive(t.id);
          return (
            <button
              key={t.id}
              type="button"
              onClick={() => setActiveView(t.id)}
              className={`h-full flex flex-col items-center justify-center gap-0.5 transition-colors ${
                active
                  ? 'text-[#3B5BDB] dark:text-[#7C9BFF] font-semibold'
                  : 'text-[#5B6472] dark:text-[#9AA5B8]'
              }`}
            >
              <Icon className="w-5 h-5" />
              <span className="text-[11px] leading-tight whitespace-nowrap">{t.label}</span>
            </button>
          );
        })}
      </nav>
    </div>
  );
}
