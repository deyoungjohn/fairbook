export const TOUCH_GESTURE_CLASS = 'touch-none select-none';

export function capturePointer(target: EventTarget | null, pointerId: number): void {
  if (target instanceof HTMLElement && typeof target.setPointerCapture === 'function') {
    try {
      target.setPointerCapture(pointerId);
    } catch {
      // Ignore synthetic or detached pointer events
    }
  }
}

export function releasePointer(target: EventTarget | null, pointerId: number): void {
  if (target instanceof HTMLElement && typeof target.releasePointerCapture === 'function') {
    try {
      if (target.hasPointerCapture(pointerId)) {
        target.releasePointerCapture(pointerId);
      }
    } catch {
      // Ignore if pointer was already released
    }
  }
}
