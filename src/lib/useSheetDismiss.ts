import { useRef, useState } from 'react';
import type { TouchEvent } from 'react';

/** Lightweight pull-down-to-dismiss touch gesture for Pixel-style bottom sheets. */
export function useSheetDismiss(onClose: () => void, thresholdPx = 90) {
  const startYRef = useRef<number | null>(null);
  const [dragY, setDragY] = useState(0);

  const onTouchStart = (e: TouchEvent) => {
    startYRef.current = e.touches[0]?.clientY ?? null;
  };

  const onTouchMove = (e: TouchEvent) => {
    if (startYRef.current === null) return;
    const currentY = e.touches[0]?.clientY ?? startYRef.current;
    const delta = currentY - startYRef.current;
    if (delta > 0) {
      setDragY(Math.min(delta, 240));
    } else {
      setDragY(0);
    }
  };

  const onTouchEnd = () => {
    if (dragY >= thresholdPx) {
      setDragY(0);
      startYRef.current = null;
      onClose();
      return;
    }
    setDragY(0);
    startYRef.current = null;
  };

  const sheetStyle =
    dragY > 0
      ? { transform: `translateY(${dragY}px)`, transition: 'none' }
      : { transform: undefined, transition: 'transform 180ms cubic-bezier(0.2, 0, 0, 1)' };

  const handleProps = {
    onTouchStart,
    onTouchMove,
    onTouchEnd,
    onTouchCancel: onTouchEnd,
  };

  return { dragY, handleProps, sheetStyle };
}
