import { Capacitor } from '@capacitor/core';

const DEFAULT_LIVE_API_BASE =
  'https://ais-pre-kwvtbjcry23bcohtr7nwl5-154761312444.asia-southeast1.run.app';
const RAW_API_BASE = (import.meta.env.VITE_API_BASE_URL as string | undefined) ?? '';
const EXPLICIT_API_BASE = RAW_API_BASE.trim().replace(/\/+$/, '');

export function isNativeApp(): boolean {
  try {
    return Capacitor.isNativePlatform();
  } catch {
    return false;
  }
}

export function getApiBaseUrl(): string {
  if (EXPLICIT_API_BASE) return EXPLICIT_API_BASE;
  return isNativeApp() ? DEFAULT_LIVE_API_BASE : '';
}

export function hasConfiguredNativeApi(): boolean {
  return !isNativeApp() || Boolean(getApiBaseUrl());
}

export function apiUrl(path: string): string {
  const normalizedPath = path.startsWith('/') ? path : `/${path}`;
  const base = getApiBaseUrl();
  return base ? `${base}${normalizedPath}` : normalizedPath;
}

export const MISSING_API_BASE_MESSAGE =
  'Live server URL is not configured in this Android build. Set VITE_API_BASE_URL in GitHub Actions and rebuild the APK.';
