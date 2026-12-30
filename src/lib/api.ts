import { Capacitor } from '@capacitor/core';

const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
const NORMALIZED_API_BASE = RAW_API_BASE.trim().replace(/\/+$/, '');

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getApiBaseUrl(): string {
  return NORMALIZED_API_BASE;
}

export function hasConfiguredNativeApi(): boolean {
  if (!isNativeApp()) return true;
  return Boolean(NORMALIZED_API_BASE);
}

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  return NORMALIZED_API_BASE ? `${NORMALIZED_API_BASE}${normalizedPath}` : normalizedPath;
}

export const MISSING_API_BASE_MESSAGE =
  'Live server URL is not configured in this Android build. Set VITE_API_BASE_URL in GitHub Actions and rebuild the APK.';
