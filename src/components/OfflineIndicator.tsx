import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../hooks/useOnlineStatus';

export function OfflineIndicator() {
  const isOnline = useOnlineStatus();
  if (isOnline) return null;

  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed top-16 md:top-[80px] left-1/2 -translate-x-1/2 z-40 px-4 py-2 rounded-full bg-[var(--px-inverse-surface)] text-[var(--px-inverse-on-surface)] text-xs font-medium shadow-lg inline-flex items-center gap-2 whitespace-nowrap"
    >
      <WifiOff className="w-3.5 h-3.5 shrink-0" aria-hidden="true" />
      Offline — logs saved on this device
    </div>
  );
}
