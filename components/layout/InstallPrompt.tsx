'use client';
import { useEffect, useState } from 'react';

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }>;
};

const DISMISS_KEY = 'madsi-install-dismissed-v1';

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches ||
      Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    let wasDismissed = false;
    try {
      wasDismissed = window.localStorage.getItem(DISMISS_KEY) === '1';
    } catch {
      // Private browsing may block local storage; the prompt remains dismissible for this session.
    }
    setIos(isIos);
    setStandalone(isStandalone);
    setDismissed(wasDismissed);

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
      if (choice.outcome === 'dismissed') dismiss();
    } catch {
      // A failed browser install prompt should not cause a recurring interruption.
      dismiss();
    } finally {
      setInstallEvent(null);
    }
  }

  function dismiss() {
    setDismissed(true);
    try {
      window.localStorage.setItem(DISMISS_KEY, '1');
    } catch {
      // Dismissal still applies for the current page session.
    }
  }

  // iOS does not expose beforeinstallprompt. Users add the app through Safari's
  // Share menu, so an automatic banner here cannot actually install anything.
  if (ios || standalone || dismissed || !installEvent) return null;

  return (
    <aside className="madsi-install-prompt" aria-label="Install MADSI">
      <div>
        <strong>Keep MADSI one tap away</strong>
        <p>Install MADSI for an app-style launch.</p>
      </div>
      <button type="button" onClick={() => void install()}>Install MADSI</button>
      <button type="button" className="madsi-install-dismiss" onClick={dismiss} aria-label="Dismiss installation prompt">×</button>
    </aside>
  );
}
