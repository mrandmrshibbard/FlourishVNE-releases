import { useState, useEffect, useRef } from 'react';
import type { ReadingChannel, ReadingProgress } from '../../../features/dialogue-actions/checkpoint';
import { startOfText, textCharacters } from '../../../features/dialogue-effects/model';

export const placeInNewWords = (before: string, upTo: number, after: string): number => {
    if (upTo >= before.length) return after.length;
    const most = Math.min(before.length, after.length);
    let same = 0;
    while (same < most && before[same] === after[same]) same++;
    let sameAtEnd = 0;
    while (sameAtEnd < most - same && before[before.length - 1 - sameAtEnd] === after[after.length - 1 - sameAtEnd]) sameAtEnd++;
    if (upTo <= same) return upTo;
    if (upTo >= before.length - sameAtEnd) return upTo + after.length - before.length;
    return Math.min(upTo, after.length - sameAtEnd);
};

interface Typed { text: string; upTo: number; line?: unknown }

export interface TypewriterOptions {
    line?: unknown;
    checkpoint?: ReadingChannel;
    paused?: boolean;
    startAt?: number;
    initialDelayMs?: number;
    pauses?: Array<{ index: number; ms: number }>;
    onReveal?: (index: number) => void;
}

export const useTypewriter = (
    text: string,
    speed: number,
    msPerCharOverride?: number | null,
    opts?: TypewriterOptions
) => {
    const [shown, setShown] = useState<Typed>(() => ({ text, line: opts?.line, upTo: opts?.checkpoint?.saved?.text === text
        ? startOfText(text, opts.checkpoint.saved.revealed).length : 0 }));
    const displayText = shown.text !== text && opts?.line !== undefined && shown.line === opts.line
        ? startOfText(text, placeInNewWords(shown.text, shown.upTo, text))
        : shown.text.slice(0, shown.upTo);
    const hasFinished = displayText.length === text.length;

    const optsRef = useRef<TypewriterOptions | undefined>(opts);
    optsRef.current = opts;
    const skipRef = useRef<() => void>(() => {});
    const pauseRef = useRef<(paused: boolean) => void>(() => {});
    const leftRef = useRef<(ReadingProgress & { line?: unknown }) | null>(null);

    useEffect(() => {
        const channel = optsRef.current?.checkpoint;
        const line = optsRef.current?.line;
        const restored = channel?.saved?.text === text ? channel.saved : undefined;
        const left = leftRef.current;
        const goesOn = !restored && left && line !== undefined && left.line === line && left.text !== text ? left : undefined;
        const characters = textCharacters(text);
        const from = restored ? startOfText(text, restored.revealed).length
            : Math.max(goesOn ? placeInNewWords(goesOn.text, goesOn.revealed, text) : 0, optsRef.current?.startAt ?? 0);
        let next = characters.findIndex(c => c.start >= from);
        if (next < 0) next = characters.length;
        const startAt = characters[next]?.start ?? text.length;
        setShown({ text, upTo: startAt, line });
        if (!text || startAt >= text.length) {
            const whole: ReadingProgress = { text, revealed: text.length, remainingMs: 0, initialDelay: false };
            leftRef.current = { ...whole, line };
            if (channel) { channel.saved = whole; delete channel.sample; }
            skipRef.current = () => {};
            return;
        }

        const pauseAt = new Map<number, number>();
        for (const p of optsRef.current?.pauses ?? []) {
            const at = characters.findIndex(c => c.start >= p.index);
            pauseAt.set(at, (pauseAt.get(at) ?? 0) + p.ms);
        }

        let pos = startAt;
        let timer: ReturnType<typeof setTimeout> | null = null;
        let stopped = false;
        let remaining = 0, due = 0;
        const schedule = (ms: number) => {
            remaining = ms;
            if (optsRef.current?.paused || stopped) return;
            due = performance.now() + ms;
            timer = setTimeout(step, ms);
        };
        const hadInitialDelay = (optsRef.current?.initialDelayMs ?? 0) > 0;
        let inInitialDelay = restored?.initialDelay ?? goesOn?.initialDelay ?? true;
        const sample = (): ReadingProgress => ({ text, revealed: pos,
            remainingMs: pos >= text.length ? 0 : timer ? Math.max(0, due - performance.now()) : remaining,
            initialDelay: inInitialDelay });
        if (channel) channel.sample = sample;

        const step = () => {
            timer = null;
            if (stopped || pos >= text.length) return;
            if (optsRef.current?.paused) { remaining = Math.max(0, due - performance.now()); return; }
            inInitialDelay = false;
            const typed = characters[next++];
            pos = typed.end;
            setShown({ text, upTo: pos, line });
            try { optsRef.current?.onReveal?.(typed.start); } catch {  }
            if (pos < text.length) schedule(delayFor(next));
        };
        const delayFor = (at: number): number =>
            (msPerCharOverride != null ? msPerCharOverride * (characters[at].end - characters[at].start) : 1000 / speed)
            + (pauseAt.get(at) ?? 0);

        skipRef.current = () => {
            if (optsRef.current?.paused) return;
            if (hadInitialDelay && inInitialDelay && !stopped) {
                if (timer) clearTimeout(timer);
                inInitialDelay = false;
                schedule(0);
                return;
            }
            stopped = true;
            if (timer) clearTimeout(timer);
            timer = null; pos = text.length; remaining = 0; inInitialDelay = false;
            setShown({ text, upTo: text.length, line });
        };

        pauseRef.current = paused => {
            if (paused && timer) { remaining = Math.max(0, due - performance.now()); clearTimeout(timer); timer = null; }
            else if (!paused && !timer && !stopped && pos < text.length) schedule(remaining);
        };
        schedule(restored?.remainingMs ?? goesOn?.remainingMs ?? delayFor(next) + (optsRef.current?.initialDelayMs ?? 0));

        return () => {
            const left = sample();
            leftRef.current = { ...left, line };
            if (channel) { channel.saved = left; delete channel.sample; }
            stopped = true;
            pauseRef.current = () => {};
            if (timer) clearTimeout(timer);
        };
    }, [text, speed, msPerCharOverride]);
    useEffect(() => { pauseRef.current(!!opts?.paused); }, [opts?.paused]);

    const skip = () => skipRef.current();

    return { displayText, skip, hasFinished };
};

export default useTypewriter;
