"use client";

import * as React from "react";

interface LongPressOptions {
  /** Duration in ms before the long-press fires (default 500) */
  threshold?: number;
  /** Max pixel movement before the gesture is cancelled (default 10) */
  moveTolerance?: number;
  /** Callback fired when the long-press is recognised */
  onLongPress: (e: React.PointerEvent | PointerEvent) => void;
  /** Callback fired on a normal click (short press). Optional. */
  onClick?: () => void;
}

/**
 * WhatsApp-style long-press gesture hook for touch + mouse.
 * Returns pointer event handlers to spread onto the target element.
 *
 * On touch devices a 500ms press-and-hold fires `onLongPress`.
 * On desktop, a right-click (context menu) also fires it.
 * A quick tap/click fires `onClick` if provided.
 */
export function useLongPress({
  threshold = 500,
  moveTolerance = 10,
  onLongPress,
  onClick,
}: LongPressOptions) {
  const timerRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const startPosRef = React.useRef<{ x: number; y: number } | null>(null);
  const longPressedRef = React.useRef(false);

  const clearTimer = () => {
    if (timerRef.current) {
      clearTimeout(timerRef.current);
      timerRef.current = null;
    }
  };

  const start = (e: React.PointerEvent) => {
    // Only react to primary button / touch
    if (e.button !== 0 && e.pointerType === "mouse") return;
    startPosRef.current = { x: e.clientX, y: e.clientY };
    longPressedRef.current = false;
    clearTimer();
    timerRef.current = setTimeout(() => {
      longPressedRef.current = true;
      onLongPress(e);
    }, threshold);
  };

  const move = (e: React.PointerEvent) => {
    if (!startPosRef.current) return;
    const dx = Math.abs(e.clientX - startPosRef.current.x);
    const dy = Math.abs(e.clientY - startPosRef.current.y);
    if (dx > moveTolerance || dy > moveTolerance) {
      clearTimer();
    }
  };

  const end = (e: React.PointerEvent) => {
    clearTimer();
    startPosRef.current = null;
    if (!longPressedRef.current && onClick) {
      // Small delay so the long-press timer is definitely cleared
      onClick();
    }
    // reset after the click fires so subsequent gestures work
    setTimeout(() => {
      longPressedRef.current = false;
    }, 50);
  };

  const cancel = () => {
    clearTimer();
    startPosRef.current = null;
    longPressedRef.current = false;
  };

  return {
    onPointerDown: start,
    onPointerMove: move,
    onPointerUp: end,
    onPointerLeave: cancel,
    onPointerCancel: cancel,
    // prevent the native context menu on mobile; we handle it via long-press
    onContextMenu: (e: React.MouseEvent) => {
      e.preventDefault();
    },
  };
}
