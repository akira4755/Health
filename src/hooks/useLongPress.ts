import { useCallback, useRef } from 'react';

interface LongPressOptions {
  thresholdMs?: number;
  onLongPress: () => void;
  onClick?: () => void;
}

export function useLongPress({
  thresholdMs = 400,
  onLongPress,
  onClick,
}: LongPressOptions) {
  const timerRef = useRef<NodeJS.Timeout | null>(null);
  const isLongPressRef = useRef(false);
  const startPosRef = useRef<{ x: number; y: number } | null>(null);

  const start = useCallback(
    (e: React.TouchEvent | React.MouseEvent) => {
      isLongPressRef.current = false;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      startPosRef.current = { x: clientX, y: clientY };

      timerRef.current = setTimeout(() => {
        isLongPressRef.current = true;
        if (typeof window !== 'undefined' && 'vibrate' in navigator) {
          try {
            navigator.vibrate(40);
          } catch {
            // vibration not supported
          }
        }
        onLongPress();
      }, thresholdMs);
    },
    [onLongPress, thresholdMs]
  );

  const clear = useCallback(
    (e: React.TouchEvent | React.MouseEvent, shouldTriggerClick = true) => {
      if (timerRef.current) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
      }
      if (shouldTriggerClick && !isLongPressRef.current && onClick) {
        onClick();
      }
      isLongPressRef.current = false;
      startPosRef.current = null;
    },
    [onClick]
  );

  const move = useCallback(
    (e: React.TouchEvent | React.MouseEvent) => {
      if (!startPosRef.current || !timerRef.current) return;
      const clientX = 'touches' in e ? e.touches[0].clientX : e.clientX;
      const clientY = 'touches' in e ? e.touches[0].clientY : e.clientY;
      const dist = Math.hypot(
        clientX - startPosRef.current.x,
        clientY - startPosRef.current.y
      );
      // Cancel if user moved more than 8 pixels (i.e. scrolling)
      if (dist > 8) {
        clearTimeout(timerRef.current);
        timerRef.current = null;
        startPosRef.current = null;
      }
    },
    []
  );

  return {
    onTouchStart: start,
    onTouchEnd: (e: React.TouchEvent) => clear(e, true),
    onTouchMove: move,
    onMouseDown: start,
    onMouseUp: (e: React.MouseEvent) => clear(e, true),
    onMouseMove: move,
    onContextMenu: (e: React.MouseEvent) => e.preventDefault(),
  };
}
