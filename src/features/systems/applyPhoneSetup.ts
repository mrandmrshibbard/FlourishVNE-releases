import { VNID } from '../../types';
import { VNProject } from '../../types/project';
import { PhoneButtonConfig, PhoneContact } from '../ui/types';
import { PHONE_APP_CHOICES } from '../../components/live-preview/phone/phoneApps';

const gid = (p: string) => `${p}-${Math.random().toString(36).substring(2, 9)}`;

export type PhoneStylePresetId = 'keep' | 'midnight' | 'blush' | 'mint';

export const PHONE_STYLE_PRESETS: Record<Exclude<PhoneStylePresetId, 'keep'>, { name: string; blurb: string; fields: Record<string, any> }> = {
    midnight: {
        name: 'Midnight', blurb: 'Sleek dark phone with blue chat bubbles.',
        fields: {
            phoneShellColor: '#1c1f2a', phoneScreenColor: '#0b0d12', phoneScreenBorderColor: 'rgba(255,255,255,0.12)',
            phoneStatusBarColor: 'rgba(255,255,255,0.06)', phoneStatusIconColor: '#e5e7eb',
            phoneIncomingBubbleColor: '#242a3a', phoneOutgoingBubbleColor: '#3b82f6', phoneBubbleTextColor: '#f3f4f6',
            phoneButtonBarColor: 'rgba(255,255,255,0.06)', phoneButtonIconColor: '#cbd5e1', phoneButtonActiveColor: '#3b82f6',
            phoneHomeIconBgColor: 'rgba(255,255,255,0.08)', phoneNotifColor: '#1f2430', phoneNotifTextColor: '#f3f4f6',
            phoneBadgeColor: '#ef4444', phoneCallBgColor: '#101320',
        },
    },
    blush: {
        name: 'Blush', blurb: 'Soft pink casing with a light screen.',
        fields: {
            phoneShellColor: '#f3c6d8', phoneScreenColor: '#fff7fb', phoneScreenBorderColor: 'rgba(0,0,0,0.08)',
            phoneStatusBarColor: 'rgba(236,72,153,0.10)', phoneStatusIconColor: '#831843',
            phoneIncomingBubbleColor: '#fde5ef', phoneOutgoingBubbleColor: '#ec4899', phoneBubbleTextColor: '#3b0a20',
            phoneButtonBarColor: 'rgba(236,72,153,0.10)', phoneButtonIconColor: '#9d2960', phoneButtonActiveColor: '#ec4899',
            phoneHomeIconBgColor: 'rgba(236,72,153,0.12)', phoneNotifColor: '#fce7f3', phoneNotifTextColor: '#500724',
            phoneBadgeColor: '#db2777', phoneCallBgColor: '#4a1030',
        },
    },
    mint: {
        name: 'Mint', blurb: 'Fresh teal-and-cream look.',
        fields: {
            phoneShellColor: '#134e4a', phoneScreenColor: '#f0fdfa', phoneScreenBorderColor: 'rgba(0,0,0,0.10)',
            phoneStatusBarColor: 'rgba(13,148,136,0.12)', phoneStatusIconColor: '#134e4a',
            phoneIncomingBubbleColor: '#ccfbf1', phoneOutgoingBubbleColor: '#0d9488', phoneBubbleTextColor: '#042f2e',
            phoneButtonBarColor: 'rgba(13,148,136,0.12)', phoneButtonIconColor: '#0f766e', phoneButtonActiveColor: '#0d9488',
            phoneHomeIconBgColor: 'rgba(13,148,136,0.14)', phoneNotifColor: '#d1faf5', phoneNotifTextColor: '#053b37',
            phoneBadgeColor: '#f59e0b', phoneCallBgColor: '#0b3b37',
        },
    },
};

export interface PhoneSetupConfig {
    stylePreset: PhoneStylePresetId;
    appIds: string[];
    contactCharacterIds: VNID[];
    wallpaperImageIds: VNID[];
}

type Dispatch = (action: any) => void;

export interface PhoneSetupResult {
    addedButtons: number;
    addedContacts: number;
    addedWallpapers: number;
}

export function removePhoneAppShortcut(appId: NonNullable<PhoneButtonConfig['appId']>, project: VNProject, dispatch: Dispatch): void {
    const buttons = project.ui.phoneButtons;
    if (!buttons?.some(button => button.appId === appId)) return;
    dispatch({ type: 'UPDATE_UI_CONFIG', payload: { key: 'phoneButtons', value: buttons.filter(button => button.appId !== appId) } });
}

export function applyPhoneSetup(config: PhoneSetupConfig, project: VNProject, dispatch: Dispatch): PhoneSetupResult {
    const ui = project.ui;
    const set = (key: string, value: any) => dispatch({ type: 'UPDATE_UI_CONFIG', payload: { key, value } });

    if (!ui.phoneEnabled) set('phoneEnabled', true);

    if (config.stylePreset !== 'keep') {
        const preset = PHONE_STYLE_PRESETS[config.stylePreset];
        Object.entries(preset.fields).forEach(([key, value]) => set(key, value));
    }

    let addedButtons = 0;
    if (config.appIds.length > 0) {
        const existing = ui.phoneButtons || [];
        const have = new Set(existing.map(b => b.appId).filter(Boolean));
        const additions: PhoneButtonConfig[] = [...new Set(config.appIds)]
            .filter(appId => !have.has(appId))
            .map(appId => {
                const choice = PHONE_APP_CHOICES.find(c => c.id === appId);
                return { id: gid('pbtn'), appId, builtinIcon: choice?.glyph || 'phone', label: choice?.label || appId };
            });
        addedButtons = additions.length;
        if (additions.length > 0) set('phoneButtons', [...existing, ...additions]);
        if (!ui.phoneButtonLayout) set('phoneButtonLayout', 'grid');
    }

    let addedContacts = 0;
    if (config.contactCharacterIds.length > 0) {
        const existing = ui.phoneContacts || [];
        const have = new Set(existing.map(c => c.characterId));
        const additions: PhoneContact[] = [...new Set(config.contactCharacterIds)]
            .filter(chId => project.characters[chId] && !have.has(chId))
            .map(chId => ({ id: gid('contact'), characterId: chId }));
        addedContacts = additions.length;
        if (additions.length > 0) set('phoneContacts', [...existing, ...additions]);
    }

    let addedWallpapers = 0;
    if (config.wallpaperImageIds.length > 0) {
        const existing = ui.phoneWallpapers || [];
        const have = new Set(existing.map(w => w.image?.id));
        const additions = [...new Set(config.wallpaperImageIds)]
            .filter(id => !have.has(id))
            .map(id => ({ id: gid('wp'), image: { type: (project.videos?.[id] || (project.images?.[id] as any)?.videoUrl ? 'video' : 'image') as 'video'|'image', id } }));
        addedWallpapers = additions.length;
        if (additions.length > 0) set('phoneWallpapers', [...existing, ...additions]);
    }

    return { addedButtons, addedContacts, addedWallpapers };
}
