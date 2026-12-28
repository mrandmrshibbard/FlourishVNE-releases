import React, { useEffect, useRef, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { setCopyAsker, type CopyQuestionDetails } from './copyIdentity';

export default function CopyQuestion() {
    const { t } = useTranslation('hub');
    const [question, setQuestion] = useState<(CopyQuestionDetails & { answer: (sameGame: boolean) => void }) | null>(null);
    const likely = useRef<HTMLButtonElement>(null);
    useEffect(() => setCopyAsker(details => new Promise(resolve => {
        setQuestion({ ...details, answer: sameGame => { setQuestion(null); resolve(sameGame); } });
    })), []);
    useEffect(() => { if (question) likely.current?.focus(); }, [question]);
    if (!question) return null;
    const choice = (sameGame: boolean, label: string, help: string) => <button type="button" ref={question.likely === sameGame ? likely : undefined} onClick={() => question.answer(sameGame)}
        className="w-full text-left p-3 rounded-lg bg-[var(--bg-tertiary)] border border-[var(--border-default)] hover:border-[var(--accent-cyan)] focus-visible:outline focus-visible:outline-2 focus-visible:outline-[var(--accent-cyan)]">
        <span className="block text-sm font-semibold text-[var(--text-primary)]">{label}</span>
        <span className="block text-sm text-[var(--text-secondary)]">{help}</span>
    </button>;
    return <div className="fixed inset-0 z-[10060] bg-black/70 flex items-center justify-center p-4">
        <div role="dialog" aria-modal="true" aria-labelledby="copy-question-title" data-testid="copy-question" className="w-full max-w-md rounded-2xl bg-[var(--bg-secondary)] border border-[var(--border-default)] shadow-2xl p-6"
            onKeyDown={event => {
                if (event.key !== 'Tab') return;
                const buttons = [...event.currentTarget.querySelectorAll('button')], at = buttons.indexOf(document.activeElement as HTMLButtonElement);
                event.preventDefault(); buttons[(at + 1) % buttons.length]?.focus();
            }}>
            <h2 id="copy-question-title" className="text-xl font-bold mb-2 text-[var(--text-primary)]">{t('copy.title', 'Is this still the same game?')}</h2>
            <p className="text-sm text-[var(--text-secondary)] mb-4">{t('copy.intro', '“{{title}}” is a copy of a project you already have here. Flourish keeps the two apart, so working on one never changes the other.', { title: question.title })}</p>
            <div className="space-y-2">
                {choice(true, t('copy.same', 'Yes, the same game'), t('copy.sameHelp', 'Players keep their saves when you release it as an update.'))}
                {choice(false, t('copy.new', 'No, a new game'), t('copy.newHelp', 'It gets saves of its own, apart from the first game’s.'))}
            </div>
            <p className="text-xs text-[var(--text-muted)] mt-4">{t('copy.later', 'You can change this later in Settings, under Project info.')}</p>
        </div>
    </div>;
}
