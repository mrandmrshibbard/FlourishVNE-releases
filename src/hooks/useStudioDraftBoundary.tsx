import { useTranslation } from 'react-i18next';
import React, { useEffect, useLayoutEffect, useRef, useState, useSyncExternalStore } from 'react';
import { studioDrafts } from '../utils/studioDraftRegistry';
import type { StudioRecovery } from '../utils/draftRecovery';

export function useStudioDraftBoundary(dirty: boolean, onClose: () => void, onApply: () => boolean, options: {
  applyKeepsOpen?: boolean;
  applyLabel?: string;
  saveShortcutApplies?: boolean;
  recovery?: () => StudioRecovery;
  beforeReview?: () => void;
  applyError?: string;
} = {}) {
  const { t, i18n } = useTranslation('ui');
  const [review, setReview] = useState(false);
  const [error, setError] = useState(false);
  const [transition, setTransition] = useState<{ next: () => unknown; label: string; allowApply: boolean } | null>(null);
  const dialogRef = useRef<HTMLDivElement>(null);
  const studioRef = useRef<HTMLDivElement>(null);
  const previousFocus = useRef<HTMLElement | null>(null);
  const [draftId] = useState(() => `draft-${crypto.randomUUID()}`);
  useSyncExternalStore(studioDrafts.subscribe,studioDrafts.snapshot,studioDrafts.snapshot);
  const recoveryEntry = studioDrafts.entries.get(draftId);
  const finish = (mode:'applied'|'discard') => {
    if (studioDrafts.entries.get(draftId)?.active && !studioDrafts.entries.get(draftId)?.retiring) void studioDrafts.finish(draftId,mode).catch(()=>{});
  };
  const updateRecovery = () => {
    if (dirty && options.recovery) {
      try { studioDrafts.stage(draftId,options.recovery(),()=>{options.beforeReview?.();setReview(true);},onClose,options.beforeReview,()=>latestRecovery.current()); }
      catch (failure) { studioDrafts.failed(draftId,failure,()=>setReview(true),onClose); }
    } else if (!dirty) finish('applied');
  };
  const latestRecovery=useRef(updateRecovery);latestRecovery.current=updateRecovery;
  useLayoutEffect(updateRecovery);
  useEffect(()=>()=>studioDrafts.detach(draftId),[draftId]);
  useEffect(() => {
    const previous = document.activeElement as HTMLElement;
    studioRef.current?.focus();
    return () => { if (previous?.isConnected) previous.focus(); };
  }, []);
  const keepEditing = () => { setReview(false); setTransition(null); previousFocus.current?.focus(); };
  const requestClose = () => {
    options.beforeReview?.();
    if (!dirty) { onClose(); return; }
    previousFocus.current = document.activeElement as HTMLElement;
    setTransition(null);
    setReview(true);
  };
  const runContinuation = (next: () => unknown) => {
    try { if (next() !== false) { setError(false); return true; } } catch {  }
    setError(true);
    return false;
  };
  const requestTransition = (next: () => unknown, label: string, allowApply = true) => {
    options.beforeReview?.();
    if (!dirty) { runContinuation(next); return; }
    previousFocus.current = document.activeElement as HTMLElement;
    setTransition({ next, label, allowApply });
    setReview(true);
  };
  const apply = () => {
    try {
      if (onApply()) { finish('applied');setError(false); return true; }
    } catch {  }
    setError(true);
    return false;
  };
  const continueWithoutDraft = () => {
    if (transition) { const next = transition.next; setReview(false); setTransition(null); if(runContinuation(next))finish('discard'); }
    else { finish('discard');onClose(); }
  };
  const applyAndContinue = () => {
    if (!apply()) return;
    if (transition || options.applyKeepsOpen) continueWithoutDraft();
  };
  useEffect(() => { if (review) dialogRef.current?.querySelector<HTMLButtonElement>('button')?.focus(); }, [review]);
  useEffect(() => {
    if (!dirty) return;
    const warn = (event: BeforeUnloadEvent) => { event.preventDefault(); event.returnValue = ''; };
    window.addEventListener('beforeunload', warn);
    return () => window.removeEventListener('beforeunload', warn);
  }, [dirty]);
  const onKeyDownCapture = (event: React.KeyboardEvent) => {
    if ((event.ctrlKey || event.metaKey) && ['s', 'z', 'y'].includes(event.key.toLowerCase())) {
      event.stopPropagation();
      if (event.key.toLowerCase() === 's') {
        event.preventDefault();
        if (options.saveShortcutApplies && !review) { apply(); return; }
        options.beforeReview?.();
        previousFocus.current = document.activeElement as HTMLElement;
        setReview(true);
      }
    }
  };
  const onKeyDown = (event: React.KeyboardEvent) => {
    event.stopPropagation();
    if (event.defaultPrevented) return;
    if (event.key === 'Escape') { event.preventDefault(); event.stopPropagation(); requestClose(); }
    if (event.key === 'Tab') {
      const controls = [...(studioRef.current?.querySelectorAll<HTMLElement>('button:not(:disabled), input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]') || [])];
      const index = controls.indexOf(document.activeElement as HTMLElement);
      if ((event.shiftKey && index <= 0) || (!event.shiftKey && (index === -1 || index === controls.length - 1))) {
        event.preventDefault(); (event.shiftKey ? controls.at(-1) : controls[0])?.focus();
      }
    }
  };
  const notice = !(dirty || error || options.applyError) ? null : <div className="px-4 py-2 text-sm text-[var(--text-secondary)] border-b border-[var(--border-default)]">
    {dirty ? t('localization.draft.unapplied', 'Changes not in your project yet — click “{{action}}” to add them, then save your project as usual.', {action: options.applyLabel || t('common:done', 'Done')}) : t('localization.draft.clean', 'Everything here is in your project.')}
    {dirty && options.recovery && <span className="block mt-1">{recoveryEntry?.error ? t('localization.draft.recoveryFailed', 'Recovery copy could not be saved. Keep this studio open and review Unapplied work.') : recoveryEntry?.savedRevision === recoveryEntry?.revision && recoveryEntry?.savedAt ? t('localization.draft.retained', 'Recovery copy retained at {{time}}.', {time: new Date(recoveryEntry.savedAt).toLocaleTimeString(i18n?.resolvedLanguage || i18n?.language)}) : t('localization.draft.saving', 'Saving a local recovery copy…')}</span>}
    {(error || options.applyError) && !review && <p role="alert" className="mt-1 text-amber-400">{options.applyError || t('localization.draft.changed', 'Your changes are still here, but they couldn’t be added because the project changed somewhere else. Keep editing, or discard them and reopen the studio.')}</p>}
  </div>;
  const dialog = review ? <div className="fixed inset-0 z-[100001] bg-black/75 flex items-center justify-center p-4" onMouseDown={event => event.stopPropagation()}>
    <div ref={dialogRef} role="dialog" aria-modal="true" aria-label={t("localization.useStudioDraftBoundary.review_studio_draft", "Use the changes you made here?")} className="max-w-lg rounded-xl border border-[var(--border-default)] bg-[var(--bg-primary)] text-[var(--text-primary)] p-6 shadow-xl" onKeyDown={event => {
      event.stopPropagation();
      if (event.key === 'Escape') { event.preventDefault(); keepEditing(); }
      if (event.key === 'Tab') {
        const buttons = [...(dialogRef.current?.querySelectorAll<HTMLButtonElement>('button') || [])];
        const current = buttons.indexOf(document.activeElement as HTMLButtonElement);
        if ((event.shiftKey && current <= 0) || (!event.shiftKey && current === buttons.length - 1)) {
          event.preventDefault(); (event.shiftKey ? buttons.at(-1) : buttons[0])?.focus();
        }
      }
    }}>
      <h2 className="font-semibold text-lg mb-3">{t("localization.useStudioDraftBoundary.review_studio_draft", "Use the changes you made here?")}</h2>
      <p className="mb-4">{transition
        ? <>{t('localization.draft.before', 'Before you {{action}}: your changes in this studio aren’t in your project yet. Use them or discard them.', {action: transition.label})}{!transition.allowApply && <> {t('localization.draft.deleting', 'Discarding them carries on with the delete. Using them first wouldn’t keep them, because this is being deleted.')}</>}</>
        : t('localization.draft.reviewHelp', 'Your changes in this studio aren’t in your project yet. Use them to add them to your project (then save as usual), or discard them.')}</p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="px-3 py-2 rounded border border-[var(--border-default)]" onClick={keepEditing}>{t("localization.useStudioDraftBoundary.keep_editing", "Keep editing")}</button>
        <button type="button" className="px-3 py-2 rounded border border-[var(--border-default)]" onClick={continueWithoutDraft}>{t("localization.useStudioDraftBoundary.discard_draft", "Discard changes")}</button>
        {(!transition || transition.allowApply) && <button type="button" className="px-3 py-2 rounded bg-[var(--accent-purple)] text-white" onClick={applyAndContinue}>{transition ? t('localization.draft.applyContinue', 'Use changes and continue') : t('localization.draft.applyClose', 'Use changes and close')}</button>}
      </div>
      {error && <p role="alert" className="mt-3 text-amber-400">{t("localization.useStudioDraftBoundary.the_draft_was_not_applied_keep_editing", "Your changes couldn’t be added to the project, but they’re still here. Keep editing to check what changed.")}</p>}
    </div>
  </div> : null;
  return { requestClose, requestTransition, apply, notice, dialog, onKeyDown, onKeyDownCapture, studioRef };
}
