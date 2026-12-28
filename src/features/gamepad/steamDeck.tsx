import React from 'react';
import { useTranslation } from 'react-i18next';
import type { VNProject } from '../../types/project';
import { UIElementType } from '../ui/types';

export const DECK_MIN_PX = 9, DECK_GOOD_PX = 12;
export type DeckLevel = 'ok' | 'warn' | 'fail';
export interface DeckCheck { controller: true; keyboard: true; textSize: boolean; fullscreen: boolean; smallestPx: number; readable: DeckLevel }

export function smallestTextOnDeck(project: VNProject): number {
    const w = project.gameResolution?.width || 1920, h = project.gameResolution?.height || 1080;
    const scale = Math.min(1280 / w, 800 / h);
    const ui: any = project.ui || {};
    const sizes = [ui.dialogueTextFont?.size, ui.dialogueNameFont?.size, ui.choiceTextFont?.size,
        ...Object.values(project.characters || {}).map((c: any) => c?.fontSize)].filter((n): n is number => typeof n === 'number' && n > 0);
    return Math.round(Math.min(...(sizes.length ? sizes : [16])) * scale * 10) / 10;
}

export function steamDeckCheck(project: VNProject): DeckCheck {
    const textSize = Object.values(project.uiScreens || {}).some(s => Object.values(s.elements || {}).some((e: any) => e.type === UIElementType.SettingsSlider && !e.variableId && e.setting === 'textSize'));
    const smallestPx = smallestTextOnDeck(project);
    return { controller: true, keyboard: true, textSize, fullscreen: !!project.buildOptions?.desktopFullscreen, smallestPx,
        readable: smallestPx >= DECK_GOOD_PX ? 'ok' : smallestPx >= DECK_MIN_PX ? 'warn' : 'fail' };
}

const mark = (level: DeckLevel) => level === 'ok' ? '✓' : level === 'warn' ? '!' : '✕';
const colour = (level: DeckLevel) => level === 'ok' ? '#86efac' : level === 'warn' ? '#fcd34d' : '#fca5a5';

export function SteamDeckCheck({ project }: { project: VNProject }) {
    const { t } = useTranslation('gameBuilder');
    const c = steamDeckCheck(project);
    const rows: Array<[DeckLevel, string]> = [
        ['ok', t('deck.controller', 'Controller support: built in.')],
        ['ok', t('deck.keyboard', 'On-screen keyboard for typing names: built in.')],
        [c.fullscreen ? 'ok' : 'warn', c.fullscreen ? t('deck.fullscreenOk', 'Starts in full screen.') : t('deck.fullscreenMissing', 'Tick “Start in full screen” above.')],
        [c.textSize ? 'ok' : 'warn', c.textSize ? t('deck.textSizeOk', 'Players can change the text size.') : t('deck.textSizeMissing', 'Add a Text size slider to your Settings screen (UI / Screens → Add missing settings).')],
        [c.readable, t('deck.readable', 'Smallest story text on the Steam Deck: {{px}} px. Valve’s minimum is {{min}} px; {{good}} px is recommended.', { px: c.smallestPx, min: DECK_MIN_PX, good: DECK_GOOD_PX })],
    ];
    return <details data-testid="steam-deck-check" style={{ marginTop: '10px', fontSize: '12px', color: '#e2e8f0' }}>
        <summary style={{ cursor: 'pointer', fontWeight: 'bold' }}>{t('deck.title', 'Steam Deck check')} {rows.every(r => r[0] === 'ok') ? '✓' : ''}</summary>
        <p style={{ fontSize: '11px', opacity: 0.75, margin: '4px 0' }}>{t('deck.hint', 'What Valve looks for before giving a game the “Steam Deck Verified” badge.')}</p>
        <ul style={{ listStyle: 'none', padding: 0, margin: 0 }}>
            {rows.map(([level, text], i) => <li key={i} data-level={level} style={{ display: 'flex', gap: '6px', margin: '3px 0' }}>
                <span style={{ color: colour(level), fontWeight: 'bold', width: '1em' }}>{mark(level)}</span><span>{text}</span>
            </li>)}
        </ul>
    </details>;
}
