import { VNProject } from '../../types/project';
import { collectTranslatableText, TextSite } from './walkTranslatable';
import { protectTokens, restoreTokens, compareTokens, MARKER_STYLE_COUNT } from './tokenGuard';
import { applyTranslations, upsertTranslation } from './store';
import { ImportChange } from './translationSheet';

export type Translator = (texts: string[], from: string, to: string) => Promise<string[]>;

export interface MachineTranslateOptions {
    language: string;
    includeTranslated?: boolean;
    batchSize?: number;
    onProgress?: (done: number, total: number) => void;
    signal?: { aborted: boolean };
}

export interface RejectedLine {
    key: string;
    where: string;
    source: string;
    reason: string;
}

export interface MachineTranslateReport {
    translated: number;
    skipped: number;
    rejected: RejectedLine[];
    recovered: number;
    cancelled: boolean;
}

const DEFAULT_BATCH = 16;

export async function machineTranslateProject(
    project: VNProject,
    translator: Translator,
    options: MachineTranslateOptions,
): Promise<{ project: VNProject; report: MachineTranslateReport }> {
    const sourceLanguage = (project as any).localization?.sourceLanguage || 'en';
    const strings = (project as any).localization?.strings || {};
    const report: MachineTranslateReport = { translated: 0, skipped: 0, rejected: [], recovered: 0, cancelled: false };

    const pending: TextSite[] = [];
    for (const site of collectTranslatableText(project)) {
        if (!options.includeTranslated && strings[site.key]?.[options.language]?.text) {
            report.skipped++;
            continue;
        }
        pending.push(site);
    }

    const changes: ImportChange[] = [];
    const batchSize = Math.max(1, options.batchSize || DEFAULT_BATCH);
    let done = 0;

    const styleIsSafeFor = (guarded: { text: string; tokens: string[] }, source: string, style: number): boolean => {
        if (!guarded.tokens.length) return true;
        const check = restoreTokens(guarded.text, guarded.tokens, style);
        return check.ok && check.text === source;
    };

    const retryLine = async (site: TextSite, primaryReason: string): Promise<{ text: string } | { reason: string }> => {
        let lastReason = primaryReason;
        for (let style = 1; style < MARKER_STYLE_COUNT; style++) {
            if (options.signal?.aborted) break;
            const guarded = protectTokens(site.value, style, site.textEffectGroups);
            if (!styleIsSafeFor(guarded, site.value, style)) continue;
            let out: string[];
            try {
                out = await translator([guarded.text], sourceLanguage, options.language);
            } catch (error: any) {
                lastReason = error?.message || lastReason;
                continue;
            }
            if (options.signal?.aborted) break;
            const raw = (out?.[0] ?? '').trim();
            if (!raw) continue;
            const restored = restoreTokens(raw, guarded.tokens, style);
            if (!restored.ok) continue;
            if (!compareTokens(site.value, restored.text, site.textEffectGroups).ok) continue;
            if (restored.text === site.value) continue;
            return { text: restored.text };
        }
        return { reason: lastReason };
    };

    for (let start = 0; start < pending.length; start += batchSize) {
        if (options.signal?.aborted) { report.cancelled = true; break; }

        const batch = pending.slice(start, start + batchSize);
        const protectedTexts = batch.map(site => protectTokens(site.value, 0, site.textEffectGroups));

        let results: string[];
        try {
            results = await translator(protectedTexts.map(p => p.text), sourceLanguage, options.language);
        } catch (error: any) {
            if (options.signal?.aborted) { report.cancelled = true; break; }
            for (const site of batch) {
                report.rejected.push({
                    key: site.key, where: site.where, source: site.value,
                    reason: error?.message || 'the translator failed',
                });
            }
            done += batch.length;
            options.onProgress?.(done, pending.length);
            continue;
        }

        if (options.signal?.aborted) { report.cancelled = true; break; }
        for (let i = 0; i < batch.length; i++) {
            if (options.signal?.aborted) { report.cancelled = true; break; }
            const site = batch[i];
            const reject = (reason: string) =>
                report.rejected.push({ key: site.key, where: site.where, source: site.value, reason });
            const accept = (text: string) => {
                changes.push({
                    key: site.key, where: site.where, source: site.value,
                    before: '', after: text, stale: false, translatedFrom: site.value,
                });
                report.translated++;
            };

            const raw = (results?.[i] ?? '').trim();
            const restored = raw ? restoreTokens(raw, protectedTexts[i].tokens) : null;
            const usable = styleIsSafeFor(protectedTexts[i], site.value, 0)
                && !!restored?.ok
                && compareTokens(site.value, restored.text, site.textEffectGroups).ok
                && restored.text !== site.value;

            if (usable) { accept(restored!.text); continue; }

            const primaryReason =
                !raw ? 'the translator returned nothing'
                : restored && !restored.ok ? (restored.reason || 'the codes in the line were mangled')
                : restored?.text === site.value ? 'the translator returned the original text'
                : 'the codes in the line were mangled';

            if (protectedTexts[i].tokens.length && !options.signal?.aborted) {
                const retried = await retryLine(site, primaryReason);
                if (options.signal?.aborted) { report.cancelled = true; break; }
                if ('text' in retried) { accept(retried.text); report.recovered++; continue; }
                reject(retried.reason);
                continue;
            }

            reject(primaryReason);
        }

        done += batch.length;
        options.onProgress?.(done, pending.length);
    }

    if (options.signal?.aborted) report.cancelled = true;
    return {
        project: applyTranslations(project, changes, { language: options.language, origin: 'machine' }),
        report,
    };
}

export function mergeMachineDraft(snapshot: VNProject, drafted: VNProject, current: VNProject, language: string) {
    let localization = current.localization;
    let applied = 0, conflicts = 0;
    const before = new Map(collectTranslatableText(snapshot).map(site => [site.key, site.value]));
    const now = new Map(collectTranslatableText(current).map(site => [site.key, site.value]));
    for (const [key, languages] of Object.entries(drafted.localization?.strings || {})) {
        const entry = languages[language], original = snapshot.localization?.strings?.[key]?.[language];
        if (!entry || JSON.stringify(entry) === JSON.stringify(original)) continue;
        if (current.id !== snapshot.id || current.localization?.sourceLanguage !== snapshot.localization?.sourceLanguage
            || !current.localization?.languages?.some(item => item.code === language)
            || !now.has(key) || now.get(key) !== before.get(key)
            || JSON.stringify(current.localization?.strings?.[key]?.[language]) !== JSON.stringify(original)) {
            conflicts++; continue;
        }
        localization = upsertTranslation(localization, key, language, { ...original, ...entry });
        applied++;
    }
    return { project: applied ? { ...current, localization } : current, applied, conflicts };
}

export function summarizeMachineTranslation(report: MachineTranslateReport): string {
    const parts = [`${report.translated} ${report.translated === 1 ? 'line' : 'lines'} drafted`];
    if (report.skipped) parts.push(`${report.skipped} already translated`);
    if (report.recovered) parts.push(`${report.recovered} needed a second attempt`);
    if (report.rejected.length) parts.push(`${report.rejected.length} skipped as unsafe`);
    if (report.cancelled) parts.push('stopped early');
    return parts.join(' · ');
}
