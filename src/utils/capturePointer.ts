export function capturePointer(el: Element | null | undefined, pointerId: number): void {
    try { el?.setPointerCapture?.(pointerId); } catch {  }
}
export const isFinger = (e: { pointerType?: string }): boolean => e.pointerType === 'touch' || e.pointerType === 'pen';
export const FINGER_SLACK = 10;
