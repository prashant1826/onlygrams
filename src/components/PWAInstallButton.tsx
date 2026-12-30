import { useState } from 'react';
import { Download, Share, X } from 'lucide-react';
import { usePWAInstall } from '../hooks/usePWAInstall';
import { isNativeApp } from '../lib/api';

interface PWAInstallButtonProps {
  compact?: boolean;
}

export function PWAInstallButton({ compact = false }: PWAInstallButtonProps) {
  const { isInstallable, isInstalled, isIOS, promptInstall } = usePWAInstall();
  const [showIOSGuide, setShowIOSGuide] = useState(false);

  if (isNativeApp() || isInstalled || (!isInstallable && !isIOS)) return null;

  const handleClick = async () => {
    if (isInstallable) {
      await promptInstall();
    } else if (isIOS) {
      setShowIOSGuide(true);
    }
  };

  return (
    <>
      <button
        type="button"
        onClick={() => void handleClick()}
        className={
          compact
            ? 'm3-press min-h-[40px] px-3 rounded-full bg-[var(--px-surface-container)] hover:bg-[var(--px-surface-container-high)] text-[var(--px-on-surface-variant)] hover:text-[var(--px-on-surface)] inline-flex items-center gap-1.5 text-xs font-semibold whitespace-nowrap'
            : 'm3-press w-full min-h-[46px] px-5 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-sm font-semibold inline-flex items-center justify-center gap-2'
        }
        aria-label="Install OnlyGrams app"
        title="Install OnlyGrams on your home screen"
      >
        <Download className="w-4 h-4 shrink-0" aria-hidden="true" />
        <span>{compact ? 'Install' : 'Install OnlyGrams app'}</span>
      </button>

      {showIOSGuide ? (
        <div
          className="fixed inset-0 z-[70] flex items-end sm:items-center justify-center bg-black/60 backdrop-blur-xs"
          onClick={() => setShowIOSGuide(false)}
          role="dialog"
          aria-modal="true"
          aria-label="Install OnlyGrams on iOS"
        >
          <div
            className="w-full sm:max-w-sm rounded-t-[28px] sm:rounded-[28px] bg-[var(--px-surface-container)] p-5 space-y-4 shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          >
            <div className="flex items-center justify-between gap-3">
              <h3 className="font-display text-lg font-semibold text-[var(--px-on-surface)]">
                Add to Home Screen
              </h3>
              <button
                type="button"
                onClick={() => setShowIOSGuide(false)}
                className="m3-press w-9 h-9 rounded-full flex items-center justify-center text-[var(--px-on-surface-variant)] hover:bg-[var(--px-surface-container-high)]"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>
            <ol className="space-y-3 text-sm text-[var(--px-on-surface-variant)]">
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-bold inline-flex items-center justify-center shrink-0">
                  1
                </span>
                <span>
                  Tap the <Share className="w-3.5 h-3.5 inline mx-0.5 text-[var(--px-primary)]" /> Share button in Safari.
                </span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-bold inline-flex items-center justify-center shrink-0">
                  2
                </span>
                <span>Scroll down and select &ldquo;Add to Home Screen&rdquo;.</span>
              </li>
              <li className="flex items-center gap-2.5">
                <span className="w-6 h-6 rounded-full bg-[var(--px-primary-container)] text-[var(--px-on-primary-container)] text-xs font-bold inline-flex items-center justify-center shrink-0">
                  3
                </span>
                <span>Tap &ldquo;Add&rdquo; to launch OnlyGrams like a native app.</span>
              </li>
            </ol>
            <button
              type="button"
              onClick={() => setShowIOSGuide(false)}
              className="m3-press w-full min-h-[44px] rounded-full bg-[var(--px-primary)] text-[var(--px-on-primary)] text-sm font-semibold"
            >
              Got it
            </button>
          </div>
        </div>
      ) : null}
    </>
  );
}
