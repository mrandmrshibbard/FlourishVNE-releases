import type { VNProject } from '../types/project';
import { playableLanguages } from '../features/localization/applyGameLanguage';

export const ELECTRON_LANGUAGES = ['af', 'am', 'ar', 'bg', 'bn', 'ca', 'cs', 'da', 'de', 'el', 'en-GB', 'en-US', 'es-419', 'es', 'et', 'fa', 'fi', 'fil',
    'fr', 'gu', 'he', 'hi', 'hr', 'hu', 'id', 'it', 'ja', 'kn', 'ko', 'lt', 'lv', 'ml', 'mr', 'ms', 'nb', 'nl', 'pl', 'pt-BR', 'pt-PT', 'ro', 'ru', 'sk',
    'sl', 'sr', 'sv', 'sw', 'ta', 'te', 'th', 'tr', 'uk', 'ur', 'vi', 'zh-CN', 'zh-TW'] as const;

const ALIASES: Record<string, string> = { no: 'nb', nn: 'nb', iw: 'he', in: 'id', tl: 'fil' };
const base = (code: string) => { const b = String(code).split(/[-_]/)[0].toLowerCase(); return ALIASES[b] ?? b; };

export function electronLanguagesFor(project: VNProject): string[] {
    const own = new Set<string>([base((project as any)?.localization?.sourceLanguage || 'en')]);
    for (const l of playableLanguages(project)) own.add(base(l.code));
    return ELECTRON_LANGUAGES.filter(file => file === 'en-US' || own.has(base(file)));
}
