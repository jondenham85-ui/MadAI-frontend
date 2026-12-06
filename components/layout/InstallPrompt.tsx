'use client';
import { useEffect, useState } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [ready, setReady] = useState(false);

  useEffect(() => {
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) ||
      (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIos(isIos);
    setStandalone(isStandalone);
    setReady(true);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => undefined);
    }
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  async function install() {
    if (!installEvent) return;
    try {
      await installEvent.prompt();
      const choice = await installEvent.userChoice;
      if (choice.outcome === 'accepted') setStandalone(true);
    } catch {
      // Keep the manual browser-menu instructions available if installation is unavailable.
    } finally {
      setInstallEvent(null);
    }
  }

  if (!ready || standalone) return null;

  const instructions = ios
    ? 'On iPhone or iPad, open MADSI in Safari, tap Share, choose “Add to Home Screen,” then tap Add.'
    : installEvent
      ? 'Install MADSI for an app-style launch on this device.'
      : 'If your browser supports app installation, open its menu and choose Install MADSI or Add to Home Screen.';

  return (
    <aside className="madsi-install-prompt" aria-label="Install MADSI">
      <div>
        <strong>Add MADSI to your Home Screen</strong>
        <p>{instructions}</p>
      </div>
      {installEvent && <button type="button" onClick={() => void install()}>Install MADSI</button>}
    </aside>
  );
}
