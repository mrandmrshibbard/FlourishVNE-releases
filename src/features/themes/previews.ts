import type { UITheme } from './types';

const files = import.meta.glob('./previews/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;

export interface ThemePreviewPictures { title?: string; game?: string }

export function themePreviewPictures(themeId: string): ThemePreviewPictures {
    return { title: files[`./previews/${themeId}-title.webp`], game: files[`./previews/${themeId}-game.webp`] };
}

export function themeLookFingerprint(theme: UITheme): string {
    const look = theme.build(key => ({ type: 'image', id: `picture:${key}` } as any));
    const text = JSON.stringify(look, (_k, v) => (v && typeof v === 'object' && !Array.isArray(v) ? Object.fromEntries(Object.entries(v).sort(([a], [b]) => a.localeCompare(b))) : v));
    let h = 2166136261;
    for (let i = 0; i < text.length; i++) { h ^= text.charCodeAt(i); h = Math.imul(h, 16777619); }
    return (h >>> 0).toString(16).padStart(8, '0') + '-' + text.length;
}
