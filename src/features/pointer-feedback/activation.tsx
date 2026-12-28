import React from 'react';
import type { ClickFeedbackPolicy } from './model';

export interface FeedbackReceiver {
    pending?: MouseEvent; wanted?: MouseEvent;
    accept(event: MouseEvent, policy: ClickFeedbackPolicy): boolean | void;
    muted?(): boolean;
}
export const feedbackRoot = (surface: Element | null): HTMLElement | null => surface ? surface.closest<HTMLElement>('[data-vn-play-root]') ?? surface.parentElement : null;
export const feedbackReceivers = new WeakMap<Element, FeedbackReceiver>();
export const excludedFeedbackTarget = (target: EventTarget | null) => target instanceof Element && !!target.closest('[data-feedback-exclude],[data-player-controls-panel],[inert],:disabled,[aria-disabled="true"]');
export function feedbackPolicyOf(target: EventTarget | null): ClickFeedbackPolicy {
    const control = target instanceof Element ? target.closest('[data-feedback-policy]') : null;
    try { return JSON.parse(control?.getAttribute('data-feedback-policy') || '{}'); } catch { return {};  }
}
export function acceptPendingClickFeedback(root: Element | null) {
    const receiver = root && feedbackReceivers.get(root);
    if (receiver?.pending) receiver.wanted = receiver.pending;
}
const receiverOf = (event: React.MouseEvent | MouseEvent | undefined) => {
    const target = event?.currentTarget instanceof Element ? event.currentTarget : event?.target;
    const root = target instanceof Element ? target.closest('[data-feedback-surface]') : null;
    return root && feedbackReceivers.get(root);
};
export function soundOfPress(event: React.MouseEvent, clickSoundId: string | null | undefined, play: (id: string | null) => unknown): boolean {
    if (!clickSoundId || receiverOf(event)?.muted?.()) return false;
    try { play(clickSoundId); } catch {  }
    return true;
}
export function clickAt(event: MouseEvent, target: Element): MouseEvent {
    const click = new MouseEvent('click', { detail: 1, button: 0, clientX: event.clientX, clientY: event.clientY });
    Object.defineProperty(click, 'target', { value: target });
    return click;
}
export function acceptClickFeedback(event: React.MouseEvent | MouseEvent | undefined, policy: ClickFeedbackPolicy = {}, legacySound?: (id: string | null) => unknown) {
    const receiver = receiverOf(event);
    const taken = receiver && event && receiver.accept('nativeEvent' in event ? event.nativeEvent : event, policy) !== false;
    if (!taken && policy.clickSoundId && !policy.heard) legacySound?.(policy.clickSoundId);
    return !!receiver;
}
export function acceptKeyboardFeedback(event: React.KeyboardEvent, policy: ClickFeedbackPolicy = {}, legacySound?: (id: string | null) => unknown) {
    const click = new MouseEvent('click', { detail: 0, button: 0 });
    Object.defineProperty(click, 'target', { value: event.currentTarget });
    return acceptClickFeedback(click, policy, legacySound);
}
export function FeedbackTarget({ children, policy = {}, enabled = true }: { children: React.ReactNode; policy?: ClickFeedbackPolicy; enabled?: boolean }) {
    return <div style={{ display: 'contents' }} data-feedback-policy={JSON.stringify(policy)} data-feedback-control={enabled ? '' : undefined} onClick={enabled ? e => { if (!e.defaultPrevented) acceptClickFeedback(e, policy); } : undefined}>{children}</div>;
}
