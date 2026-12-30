/** Safe, subtle Android/Pixel-style haptic pulse helper. */
export function tapHaptic(durationMs = 8): void {
  try {
    if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
      navigator.vibrate(durationMs);
    }
  } catch {
    // ignore unsupported browsers or permission restrictions
  }
}
