'use client';
import { useEffect, useState } from 'react';

type InstallPromptEvent = Event & { prompt: () => Promise<void>; userChoice: Promise<{ outcome: 'accepted' | 'dismissed'; platform: string }> };

export default function InstallPrompt() {
  const [installEvent, setInstallEvent] = useState<InstallPromptEvent | null>(null);
  const [ios, setIos] = useState(false);
  const [standalone, setStandalone] = useState(false);
  const [showHelp, setShowHelp] = useState(false);
  const [dismissed, setDismissed] = useState(false);

  useEffect(() => {
    const ua = window.navigator.userAgent;
    const isIos = /iPad|iPhone|iPod/.test(ua) || (window.navigator.platform === 'MacIntel' && window.navigator.maxTouchPoints > 1);
    const isStandalone = window.matchMedia('(display-mode: standalone)').matches || Boolean((window.navigator as Navigator & { standalone?: boolean }).standalone);
    setIos(isIos);
    setStandalone(isStandalone);

    const onBeforeInstall = (event: Event) => {
      event.preventDefault();
      setInstallEvent(event as InstallPromptEvent);
    };
    window.addEventListener('beforeinstallprompt', onBeforeInstall);
    if ('serviceWorker' in navigator) {
      void navigator.serviceWorker.register('/sw.js').catch(() => {
        // Installation guidance remains available even if service-worker registration is unavailable.
      });
    }
    return () => window.removeEventListener('beforeinstallprompt', onBeforeInstall);
  }, []);

  async function install() {
    if (!installEvent) {
      setShowHelp(value => !value);
      return;
    }
    await installEvent.prompt();
    const choice = await installEvent.userChoice;
    if (choice.outcome === 'accepted') setStandalone(true);
    setInstallEvent(null);
  }

  if (standalone || dismissed) return null;
  if (!ios && !installEvent) return null;

  return (
    <aside className="madsi-install-prompt" aria-label="Install MADSI">
      <div>
        <strong>Keep MADSI one tap away</strong>
        <p>Add MADSI to your Home Screen for an app-style launch.</p>
        {showHelp && <p className="madsi-install-help">{ios ? 'Tap Share in Safari, then choose “Add to Home Screen”.' : 'Open your browser menu and choose “Install app” or “Add to Home Screen”.'}</p>}
      </div>
      <button type="button" onClick={() => void install()}>{installEvent ? 'Install MADSI' : 'How to add'}</button>
      <button type="button" className="madsi-install-dismiss" onClick={() => setDismissed(true)} aria-label="Dismiss installation prompt">×</button>
    </aside>
  );
}
