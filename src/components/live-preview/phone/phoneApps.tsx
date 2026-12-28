import { characterEffectLabel } from '../../../features/dialogue-effects/groups';
import { orderedActions } from '../../../features/player-controls/model';
import { galleryUnlocked } from '../../../utils/settingsRules';
import SystemMedia from '../../ui/SystemMedia';
import TrimmedVideo from '../../ui/TrimmedVideo';
import AspectRatioBox from '../../ui/AspectRatioBox';
import type { PhoneInk } from './phoneInk';
import React, { useState, useRef, useCallback, useEffect } from 'react';
import { createPortal } from 'react-dom';
import { VNID } from '../../../types';
import { VNProject, VNMapConfig, VNMapLocation } from '../../../types/project';
import { VNProjectUI, PhonePortraitSource, PhoneButtonConfig } from '../../../features/ui/types';
import { PHONE_GLYPHS } from '../../../features/ui/phoneIcons';
import { PhoneReply } from '../../../features/scene/types';
import { VNUIAction, UIActionType, VNCondition } from '../../../types/shared';
import { PlayerState, PhoneAppId } from '../types/gameState';
import { interpolateVariables, makeDisplayNameResolver } from '../../../utils/variableInterpolation';
import { fontSettingsToStyle } from '../../../utils/styleUtils';
import { phoneThreadKey, countPhoneThread } from '../command-handlers/phoneHandler';
import { chatKey, repliesIn } from './phoneQuestions';
import { findPhoneGroup, phoneGroupName, phoneGroupMembers, groupMemberName } from './groupChats';
import { baseLayerOf, firstPieceId } from '../../../features/character/baseLayer';


export const PhoneGlyph: React.FC<{ name?: string }> = ({ name }) => (
    <span style={{ fontSize: '1.4em', lineHeight: 1 }}>{(name && PHONE_GLYPHS[name]) || '●'}</span>
);

export function resolvePhonePortrait(
    source: PhonePortraitSource | undefined,
    character: any,
    assetResolver: (id: VNID | null, type: 'audio' | 'video' | 'image') => string | null,
): string[] {
    const baseLayer = baseLayerOf(character);
    const basePieceId = baseLayer ? firstPieceId(baseLayer) : null;
    const baseUrl = (character?.id ? assetResolver(character.id, 'image') : null) || (basePieceId ? assetResolver(basePieceId, 'image') : null);
    const layersOf = (expr: any, skipBase = false): string[] => {
        const out: string[] = [];
        for (const layer of Object.values(character?.layers || {}) as any[]) {
            if (skipBase && layer?.isBase) continue;
            const assetId = expr?.layerConfiguration?.[layer.id];
            const url = assetId ? assetResolver(assetId, 'image') : null;
            if (url) out.push(url);
        }
        return out;
    };
    const fallback = (): string[] => baseUrl ? [baseUrl] : layersOf(Object.values(character?.expressions || {})[0]);
    const mode = source?.mode || 'base';
    if (mode === 'custom') {
        const ci = source?.customImage;
        const url = ci ? assetResolver(ci.id, ci.type === 'video' ? 'video' : 'image') : null;
        return url ? [url] : fallback();
    }
    if (mode === 'expression' && character) {
        const stack: string[] = [];
        const oldBase = character?.id ? assetResolver(character.id, 'image') : null;
        if (!source?.hideBase && oldBase) stack.push(oldBase);
        const expr = source?.expressionId ? character.expressions?.[source.expressionId] : undefined;
        if (expr) stack.push(...layersOf(expr, !!source?.hideBase));
        return stack.length ? stack : fallback();
    }
    return fallback();
}

export const PhonePortrait: React.FC<{ urls: string[]; size: string; fit?: 'cover' | 'contain'; objectPosition?: string }> = ({ urls, size, fit, objectPosition }) => {
    if (urls.length === 0) return null;
    return (
        <div style={{ width: size, height: size, borderRadius: '9999px', overflow: 'hidden', flexShrink: 0, position: 'relative', background: 'rgba(0,0,0,0.2)' }}>
            {urls.map((u, i) => <img key={i} src={u} alt="" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', objectFit: fit || 'cover', objectPosition: objectPosition || 'center' }} />)}
        </div>
    );
};

export const PhoneMedia: React.FC<{ media: { type: 'image' | 'video'; id: VNID }; assetResolver: (id: VNID | null, type: 'audio' | 'video' | 'image') => string | null; style?: React.CSSProperties; caption?: string; project?:VNProject; thumbnailId?:string|null; viewerColor?:string }> = ({ media, assetResolver, style, caption,project,thumbnailId,viewerColor }) => {
    const [zoomed, setZoomed] = useState(false);
    const url = assetResolver(media.id, media.type === 'video' ? 'video' : 'image');
    if (!url) return null;
    const thumb = project ? <SystemMedia project={project} asset={{...media,id:thumbnailId||media.id}} style={{width:'100%',height:'100%',objectFit:'cover',display:'block'}}/> : media.type === 'video'
        ? <video src={url} muted loop playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />
        : <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover', display: 'block' }} />;
    return (
        <>
            <AspectRatioBox onClick={(e) => { e.stopPropagation(); setZoomed(true); }} style={{ cursor: 'zoom-in', overflow: 'hidden', ...style }}>{thumb}</AspectRatioBox>
            {zoomed && createPortal(
                <div data-vn-surface onClick={() => setZoomed(false)} style={{ position: 'fixed', top: 0, right: 0, bottom: 0, left: 0, zIndex: 10000, background: viewerColor || 'rgba(0,0,0,0.92)', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', cursor: 'zoom-out', animation: 'fade-in 0.15s ease-out' }}>
                    {project ? <div style={{display:'contents'}} onClick={e=>e.stopPropagation()}><SystemMedia project={project} asset={media} controls style={{maxWidth:'92%',maxHeight:'86%',objectFit:'contain'}}/></div> : media.type === 'video'
                        ? <video src={url} controls autoPlay playsInline style={{ maxWidth: '92%', maxHeight: '86%' }} />
                        : <img src={url} alt="" style={{ maxWidth: '92%', maxHeight: '86%', objectFit: 'contain' }} />}
                    {caption && <div style={{ color: '#fff', marginTop: 10, fontSize: 14, opacity: 0.85, maxWidth: '80%', textAlign: 'center' }}>{caption}</div>}
                </div>,
                document.body,
            )}
        </>
    );
};


export interface PhoneAppContext {
    ui: VNProjectUI;
    project: VNProject;
    phone: NonNullable<PlayerState['uiState']['phone']>;
    variables: Record<VNID, string | number | boolean>;
    assetResolver: (id: VNID | null, type: 'audio' | 'video' | 'image') => string | null;
    evaluateConditions: (c: VNCondition[] | undefined, v: Record<VNID, string | number | boolean>) => boolean;
    onAction: (a: VNUIAction) => void;
    onReply: (reply: PhoneReply) => void;
    onContactMessage: (contactId: VNID) => void;
    onContactCall: (contactId: VNID) => void;
    playTap: () => void;
    openApp: (id: PhoneAppId) => void;
    buttons: PhoneButtonConfig[];
    onCallReply?: (reply: PhoneReply) => void;
    onEndCall?: () => void;
    onSetWallpaper?: (id: VNID | null) => void;
    onOpenThread?: (contactId: VNID | null) => void;
    ink: PhoneInk;
}

export interface PhoneAppDef {
    id: PhoneAppId;
    glyph: string;
    defaultLabel: string;
    isEnabled?: (ui: VNProjectUI, project: VNProject) => boolean;
    usesChatBackground?: boolean;
    render: (ctx: PhoneAppContext) => React.ReactNode;
}

const appHeader = (ui: VNProjectUI, text: string | undefined) => (text ? (
    <div style={{ fontWeight: 700, fontSize: '0.9em', marginBottom: 4, ...(ui.phoneTitleFont ? fontSettingsToStyle(ui.phoneTitleFont) : {}) }}>{text}</div>
) : null);

export const renderContactsRoster = (ctx: PhoneAppContext): React.ReactNode => {
    const { ui, project, phone, variables, assetResolver, evaluateConditions, onContactCall, onContactMessage, playTap, ink } = ctx;
    const contacts = (ui.phoneContacts || []).filter(c => !c.conditions?.length || evaluateConditions(c.conditions, variables));
    const sortedContacts = [...contacts].sort((a, b) => (b.pinned ? 1 : 0) - (a.pinned ? 1 : 0));
    const contactAvatarSize = `${ui.phoneContactAvatarSize ?? 2.4}em`;
    const lastMessageFor = (cid: VNID) => {
        for (let i = phone.messages.length - 1; i >= 0; i--) {
            const m = phone.messages[i];
            if (m.senderId === cid || m.contactId === cid) return m.text;
        }
        return '';
    };
    return sortedContacts.length === 0 ? (
        <div style={{ opacity: 0.5, textAlign: 'center', marginTop: 12, fontSize: '0.8em' }}>{ui.phoneNoContactsText || 'No contacts'}</div>
    ) : sortedContacts.map(c => {
        const char = project.characters[c.characterId];
        const curls = resolvePhonePortrait(c.avatar, char, assetResolver);
        const dn = makeDisplayNameResolver(variables, project);
        const name = dn(c.displayName || characterEffectLabel(char), (ui.phoneUnknownNameLabel || 'Unknown'));
        const status = c.statusText ? interpolateVariables(c.statusText, variables, project) : '';
        const preview = lastMessageFor(c.characterId);
        return (
            <div key={c.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 12, background: ui.phoneContactRowColor || ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)', color: ui.phoneContactTextColor || ui.phoneHistoryTextColor || ink.row(ui.phoneContactRowColor || ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)') }}>
                {ui.phoneShowAvatars !== false && <PhonePortrait urls={curls} size={contactAvatarSize} fit={ui.phoneContactAvatarFit} />}
                <div style={{ flex: 1, minWidth: 0 }}>
                    <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600, ...(ui.phoneContactNameFont ? fontSettingsToStyle(ui.phoneContactNameFont) : {}) }}>{name}</div>
                    {status && <div style={{ fontSize: '0.7em', opacity: 0.75, ...(ui.phoneContactStatusFont ? fontSettingsToStyle(ui.phoneContactStatusFont) : {}) }}>{status}</div>}
                    {preview && <div style={{ fontSize: '0.7em', opacity: 0.6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{interpolateVariables(preview, variables, project)}</div>}
                </div>
                <div style={{ display: 'flex', gap: 4, flexShrink: 0 }}>
                    {!c.hideCall && <button onClick={() => { playTap(); onContactCall(c.characterId); }} title={ui.phoneContactCallLabel || 'Call'} style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '4px 8px', borderRadius: 9999, border: 'none', cursor: 'var(--vn-cursor-hand, pointer)', background: ui.phoneCallAcceptColor || '#22c55e', color: '#fff', fontSize: '0.7em' }}>📞</button>}
                    {!c.hideMessage && <button onClick={() => { playTap(); onContactMessage(c.characterId); }} title={ui.phoneContactMessageLabel || 'Message'} style={{ display: 'flex', alignItems: 'center', gap: 3, padding: '4px 8px', borderRadius: 9999, border: 'none', cursor: 'var(--vn-cursor-hand, pointer)', background: ui.phoneOutgoingBubbleColor || '#2f6bff', color: '#fff', fontSize: '0.7em' }}>💬</button>}
                </div>
            </div>
        );
    });
};

export const fireAppButton = (ctx: PhoneAppContext, b: PhoneButtonConfig) => {
    ctx.playTap();
    if (b.appId) ctx.openApp(b.appId as PhoneAppId);
    else if (b.action) ctx.onAction(b.action);
};

const HomeWidgets: React.FC<{ ctx: PhoneAppContext }> = ({ ctx }) => {
    const { ui, project, variables, assetResolver, evaluateConditions } = ctx;
    const widgets = (ui.phoneHomeWidgets || []).filter(w => !w.conditions?.length || evaluateConditions(w.conditions, variables));
    if (!widgets.length) return null;
    return <>
        {widgets.map(w => {
            const font = w.font ? fontSettingsToStyle(w.font) : {};
            const style: React.CSSProperties = { position: 'absolute', left: `${w.x}%`, top: `${w.y}%`, width: `${w.width}%`, ...(w.height ? { height: `${w.height}%` } : {}), pointerEvents: 'none', color: w.color || '#fff', textShadow: '0 1px 4px rgba(0,0,0,0.6)', ...font };
            if (w.type === 'image' && w.image) {
                const url = assetResolver(w.image.id, w.image.type === 'video' ? 'video' : 'image');
                if (!url) return null;
                return <div key={w.id} style={style}>{w.image.type === 'video' ? <video src={url} autoPlay loop muted playsInline style={{ width: '100%', height: '100%', objectFit: 'contain' }} /> : <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'contain' }} />}</div>;
            }
            const text = w.type === 'clock' ? (ui.phoneClockText || '') : (w.text || '');
            return <div key={w.id} style={{ ...style, display: 'flex', alignItems: 'center', justifyContent: 'center', textAlign: 'center' }}>{interpolateVariables(text, variables, project)}</div>;
        })}
    </>;
};

const HomeApp: PhoneAppDef = {
    id: 'home', glyph: 'home', defaultLabel: 'Home',
    render: (ctx) => {
        const { ui, assetResolver, buttons, ink } = ctx;
        if (ui.phoneButtonLayout !== 'grid') return <HomeWidgets ctx={ctx} />;
        const cols = Math.max(1, ui.phoneHomeGridColumns ?? 3);
        const iconPct = Math.max(6, Math.min(40, ui.phoneHomeIconSize ?? 18));
        const labelFont = ui.phoneHomeLabelFont ? fontSettingsToStyle(ui.phoneHomeLabelFont) : {};
        return (
            <>
            <HomeWidgets ctx={ctx} />
            <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: '4%', padding: '4% 2%', alignContent: 'start' }}>
                {buttons.map(b => {
                    const customIcon = b.iconImage ? assetResolver(b.iconImage.id, 'image') : null;
                    return (
                        <button key={b.id} onClick={() => fireAppButton(ctx, b)} title={b.label || ''}
                            style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, background: 'transparent', border: 'none', cursor: 'var(--vn-cursor-hand, pointer)', color: ui.phoneButtonIconColor || ink.icon, padding: 0 }}>
                            <AspectRatioBox as="span" style={{
                                width: `${(iconPct / (100 / cols)) * 100}%`, maxWidth: '86%', aspectRatio: '1',
                                display: 'flex', alignItems: 'center', justifyContent: 'center',
                                background: ui.phoneHomeIconBgColor || 'transparent',
                                borderRadius: ui.phoneHomeIconRadius ?? 14,
                                containerType: 'size',
                            } as React.CSSProperties}>
                                {customIcon
                                    ? <img src={customIcon} alt="" style={{ width: '86cqmin', height: '86cqmin', objectFit: 'contain' }} />
                                    : <span style={{ fontSize: '64cqmin', lineHeight: 1 }}>{(b.builtinIcon && PHONE_GLYPHS[b.builtinIcon]) || '●'}</span>}
                            </AspectRatioBox>
                            {ui.phoneHomeShowLabels !== false && b.label && (
                                <span style={{ fontSize: '0.65em', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', maxWidth: '100%', textShadow: '0 1px 3px rgba(0,0,0,0.7)', ...labelFont }}>{b.label}</span>
                            )}
                        </button>
                    );
                })}
            </div>
            </>
        );
    },
};

const ChatApp: PhoneAppDef = {
    id: 'chat', glyph: 'chat', defaultLabel: 'Messages', usesChatBackground: true,
    render: (ctx) => {
        const { ui, project, phone, variables, assetResolver, evaluateConditions, onAction, onReply, playTap, onOpenThread, ink } = ctx;
        const bodyFont = ui.phoneFont ? fontSettingsToStyle(ui.phoneFont) : {};
        const chatAvatarSize = `${ui.phoneChatAvatarSize ?? 2.2}em`;
        const activeContactId = phone.activeContactId;
        const dn = makeDisplayNameResolver(variables, project);

        if (!activeContactId) {
            const groups = new Map<string, any[]>();
            phone.messages.forEach((m, idx) => {
                const key = phoneThreadKey(m);
                if (!groups.has(key)) groups.set(key, []);
                groups.get(key)!.push({ m, idx });
            });
            const groupUrls = (g: NonNullable<ReturnType<typeof findPhoneGroup>>): string[] => {
                if (g.picture?.id) { const u = assetResolver(g.picture.id, 'image'); if (u) return [u]; }
                const first = project.characters[phoneGroupMembers(g, phone)[0]];
                return first ? resolvePhonePortrait(undefined, first, assetResolver) : [];
            };
            const rows = Array.from(groups.entries()).map(([key, entries]) => {
                const group = findPhoneGroup(ui, key);
                const contact = key && !group ? (ui.phoneContacts || []).find(c => c.characterId === key) : undefined;
                const char = key && !group ? project.characters[key] : null;
                const name = group ? dn(phoneGroupName(group, phone), '?') : dn(contact?.displayName || characterEffectLabel(char), key ? '?' : (ui.phoneMessagesHeader || 'Messages'));
                const urls = group ? groupUrls(group) : char ? resolvePhonePortrait(contact?.avatar, char, assetResolver) : [];
                const last = entries[entries.length - 1];
                const body = last.m.text ? interpolateVariables(last.m.text, variables, project) : (last.m.image ? (ui.phonePhotoPreviewLabel || '📷 Photo') : '');
                const preview = group && body && !last.m.system ? dn(groupMemberName(project, last.m.senderId), '?') + ': ' + body : body;
                const unread = Math.max(0, entries.length - ((phone.threadLastRead || {})[key] ?? 0));
                return { key, name, urls, preview, unread, recency: last.idx, pinned: !!group?.pinned };
            });
            const played = phone.playedConversations || [];
            (ui.phoneContacts || []).forEach(c => {
                if (groups.has(c.characterId) || c.hideMessage) return;
                if (c.conditions?.length && !evaluateConditions(c.conditions, variables)) return;
                const available = (c.textConversations || []).some(e => !!e.conversation?.lines?.length
                    && (!e.once || !played.includes(e.id))
                    && (!e.conditions?.length || evaluateConditions(e.conditions, variables)));
                if (!available) return;
                const char = project.characters[c.characterId];
                rows.push({ key: c.characterId, name: dn(c.displayName || characterEffectLabel(char), '?'), urls: char ? resolvePhonePortrait(c.avatar, char, assetResolver) : [], preview: ui.phoneMessagesNewHint || 'New conversation', unread: 1, recency: Number.MAX_SAFE_INTEGER, pinned: false });
            });
            (ui.phoneGroups || []).forEach(g => {
                if (groups.has(g.id)) return;
                if (g.conditions?.length && !evaluateConditions(g.conditions, variables)) return;
                const available = (g.textConversations || []).some(e => !!e.conversation?.lines?.length
                    && (!e.once || !played.includes(e.id))
                    && (!e.conditions?.length || evaluateConditions(e.conditions, variables)));
                const membersLine = [...phoneGroupMembers(g, phone).map(id => dn(groupMemberName(project, id), '?')), groupMemberName(project, 'player')].join(', ');
                rows.push({ key: g.id, name: dn(phoneGroupName(g, phone), '?'), urls: groupUrls(g), preview: available ? (ui.phoneMessagesNewHint || 'New conversation') : membersLine, unread: available ? 1 : 0, recency: available ? Number.MAX_SAFE_INTEGER : -1, pinned: !!g.pinned });
            });
            rows.sort((a, b) => (Number(b.pinned) - Number(a.pinned)) || (b.recency - a.recency));
            return (
                <>
                    <div style={{ fontWeight: 700, fontSize: '0.9em', marginBottom: 4, ...(ui.phoneTitleFont ? fontSettingsToStyle(ui.phoneTitleFont) : {}) }}>{ui.phoneMessagesHeader || 'Messages'}</div>
                    {rows.length === 0 && <div style={{ opacity: 0.5, textAlign: 'center', marginTop: 12, fontSize: '0.8em' }}>{ui.phoneMessagesEmptyText || 'No messages yet'}</div>}
                    {rows.map(r => (
                        <div key={r.key || '·'} data-vn-focusable onClick={() => { if (onOpenThread) { playTap(); onOpenThread(r.key as VNID); } }}
                            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 12, cursor: 'var(--vn-cursor-hand, pointer)', background: ui.phoneContactRowColor || ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)', color: ui.phoneContactTextColor || ui.phoneHistoryTextColor || ink.row(ui.phoneContactRowColor || ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)') }}>
                            {ui.phoneShowAvatars !== false && r.urls.length > 0 && <PhonePortrait urls={r.urls} size={`${ui.phoneContactAvatarSize ?? 2.4}em`} fit={ui.phoneContactAvatarFit} />}
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: 600, ...(ui.phoneContactNameFont ? fontSettingsToStyle(ui.phoneContactNameFont) : {}) }}>{r.name}</div>
                                {r.preview && <div style={{ fontSize: '0.7em', opacity: 0.6, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{r.preview}</div>}
                            </div>
                            {r.unread > 0 && <span style={{ flexShrink: 0, minWidth: 18, height: 18, padding: '0 5px', borderRadius: 9999, background: ui.phoneBadgeColor || '#ef4444', color: ui.phoneBadgeTextColor || '#fff', fontSize: '0.65em', display: 'inline-flex', alignItems: 'center', justifyContent: 'center', fontWeight: 700 }}>{r.unread > 9 ? '9+' : r.unread}</span>}
                        </div>
                    ))}
                </>
            );
        }

        const threadKey = chatKey(activeContactId);
        const effectiveReplies: PhoneReply[] = repliesIn(phone, threadKey);
        const threadMessages = phone.messages.filter(m => phoneThreadKey(m) === threadKey);
        const activeContact = (ui.phoneContacts || []).find(c => c.characterId === activeContactId);
        const activeGroup = findPhoneGroup(ui, activeContactId);
        const activeContactName = activeGroup ? dn(phoneGroupName(activeGroup, phone), '?') : dn(activeContact?.displayName || characterEffectLabel(project.characters[activeContactId]),
            activeContactId === '__misc__' ? (ui.phoneMessagesHeader || 'Messages') : '');
        const groupMembersLine = activeGroup ? [...phoneGroupMembers(activeGroup, phone).map(id => dn(groupMemberName(project, id), '?')), groupMemberName(project, 'player')].join(', ') : '';
        return (
            <>
                {activeContactId && (
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginBottom: 2 }}>
                        <button onClick={() => onOpenThread ? onOpenThread(null) : onAction({ type: UIActionType.ShowPhoneContacts } as VNUIAction)} title={ui.phoneBackTooltip || 'Back'} style={{ background: 'transparent', border: 'none', cursor: 'var(--vn-cursor-hand, pointer)', color: 'inherit', fontSize: '1.1em', lineHeight: 1, padding: '0 4px' }}>‹</button>
                        <span style={{ display: 'flex', flexDirection: 'column', minWidth: 0 }}>
                            <span style={{ fontWeight: 600, fontSize: '0.85em' }}>{activeContactName}</span>
                            {groupMembersLine && <span style={{ fontSize: '0.62em', opacity: 0.65, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{groupMembersLine}</span>}
                        </span>
                    </div>
                )}
                {threadMessages.map(m => {
                    if (m.system) return (
                        <div key={m.id} data-phone-system-line style={{ alignSelf: 'center', textAlign: 'center', fontSize: '0.68em', opacity: 0.65, padding: '2px 8px', margin: '2px 0' }}>
                            {interpolateVariables(m.text, variables, project)}
                        </div>
                    );
                    const mine = m.senderId === 'player';
                    const char = mine ? null : project.characters[m.senderId];
                    const portraitUrls = mine ? [] : resolvePhonePortrait(m.portrait, char, assetResolver);
                    return (
                        <div key={m.id} style={{ display: 'flex', flexDirection: mine ? 'row-reverse' : 'row', gap: 6, alignItems: 'flex-end' }}>
                            {ui.phoneShowAvatars !== false && !mine && <PhonePortrait urls={portraitUrls} size={chatAvatarSize} fit={ui.phoneChatAvatarFit} />}
                            <div style={{ maxWidth: '76%' }}>
                                {!mine && characterEffectLabel(char) && <div style={{ fontSize: '0.7em', opacity: 0.75, marginBottom: 1, color: char.color }}>{dn(characterEffectLabel(char), '')}</div>}
                                {m.image && <PhoneMedia media={m.image} assetResolver={assetResolver} caption={m.text ? interpolateVariables(m.text, variables, project) : undefined} style={{ borderRadius: 14, marginBottom: m.text ? 3 : 0, aspectRatio: '4 / 3' }} />}
                                {m.text && <div style={{ padding: '6px 10px', borderRadius: 14, wordBreak: 'break-word', background: mine ? (ui.phoneOutgoingBubbleColor || '#2f6bff') : (ui.phoneIncomingBubbleColor || '#2a2f3a'), color: ui.phoneBubbleTextColor || '#fff' }}>
                                    {interpolateVariables(m.text, variables, project)}
                                </div>}
                            </div>
                        </div>
                    );
                })}
                {phone.typing && (phone.typing.chat === undefined || phone.typing.chat === threadKey) && (() => {
                    const tchar = phone.typing.senderId === 'player' ? null : project.characters[phone.typing.senderId];
                    const turls = tchar ? resolvePhonePortrait(undefined, tchar, assetResolver) : [];
                    return (
                        <div style={{ display: 'flex', gap: 6, alignItems: 'flex-end' }}>
                            {ui.phoneShowAvatars !== false && <PhonePortrait urls={turls} size={chatAvatarSize} fit={ui.phoneChatAvatarFit} />}
                            <div>
                                {activeGroup && tchar && <div style={{ fontSize: '0.7em', opacity: 0.75, marginBottom: 1, color: tchar.color }}>{dn(characterEffectLabel(tchar), '')}</div>}
                                <div style={{ padding: '8px 12px', borderRadius: 14, background: ui.phoneIncomingBubbleColor || '#2a2f3a', display: 'inline-flex', gap: 4, alignItems: 'center' }}>
                                    {[0, 1, 2].map(i => <span key={i} style={{ width: 6, height: 6, borderRadius: '9999px', background: ui.phoneTypingColor || ui.phoneBubbleTextColor || '#fff', animation: `vn-phone-typing 1s ${i * 0.2}s infinite` }} />)}
                                </div>
                            </div>
                        </div>
                    );
                })()}
                {effectiveReplies.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginTop: 4 }}>
                        {effectiveReplies.filter(o => !o.conditions?.length || evaluateConditions(o.conditions, variables)).map(o => (
                            <button key={o.id} data-vn-pad-first onClick={() => { playTap(); onReply(o); }} style={{ alignSelf: 'flex-end', maxWidth: '82%', padding: '6px 12px', borderRadius: 14, border: 'none', cursor: 'var(--vn-cursor-hand, pointer)', ...bodyFont, background: ui.phoneOutgoingBubbleColor || '#2f6bff', color: ui.phoneBubbleTextColor || '#fff' }}>
                                {interpolateVariables(o.text, variables, project)}
                            </button>
                        ))}
                    </div>
                )}
            </>
        );
    },
};

const HistoryApp: PhoneAppDef = {
    id: 'history', glyph: 'call', defaultLabel: 'Recents',
    render: (ctx) => {
        const { ui, project, phone, assetResolver, variables, playTap, onAction, ink } = ctx;
        const dn = makeDisplayNameResolver(variables, project);
        const notifs = [...(phone.notifications || [])].reverse();
        return (
            <>
                {appHeader(ui, ui.phoneHistoryHeader)}
                {notifs.length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6, marginBottom: 4 }}>
                        <div style={{ fontSize: '0.7em', fontWeight: 700, opacity: 0.65, textTransform: 'uppercase', letterSpacing: 0.5 }}>{ui.phoneNotificationsHeader || 'Notifications'}</div>
                        {notifs.map(e => {
                            const echar = !e.senderId || e.senderId === 'player' ? null : project.characters[e.senderId];
                            const eurls = resolvePhonePortrait(e.portrait, echar, assetResolver);
                            const eIconImg = e.iconImage ? assetResolver(e.iconImage.id, 'image') : null;
                            const taps = (e.tapActions || []) as VNUIAction[];
                            return (
                                <div key={e.id} data-vn-focusable={taps.length ? '' : undefined} onClick={taps.length ? () => { playTap(); taps.forEach(a => onAction(a)); } : undefined}
                                    style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 10, cursor: taps.length ? 'pointer' : 'default', background: ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)', color: ui.phoneHistoryTextColor || ink.row(ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)'), opacity: e.read ? 0.65 : 1 }}>
                                    {eurls.length > 0 ? <PhonePortrait urls={eurls} size="2em" />
                                        : eIconImg ? <img src={eIconImg} alt="" style={{ width: '2em', height: '2em', objectFit: 'contain', flexShrink: 0 }} />
                                        : <span style={{ fontSize: '1.3em', flexShrink: 0 }}>{(e.icon && PHONE_GLYPHS[e.icon]) || '🔔'}</span>}
                                    <div style={{ flex: 1, minWidth: 0 }}>
                                        {(e.title || characterEffectLabel(echar)) && <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', fontWeight: e.read ? 400 : 700 }}>{dn(e.title || characterEffectLabel(echar), '')}</div>}
                                        <div style={{ fontSize: '0.7em', opacity: 0.8, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{interpolateVariables(e.text, variables, project)}</div>
                                    </div>
                                    {!e.read && <span style={{ width: 8, height: 8, borderRadius: 9999, background: ui.phoneBadgeColor || '#ef4444', flexShrink: 0 }} />}
                                </div>
                            );
                        })}
                        <div style={{ fontSize: '0.7em', fontWeight: 700, opacity: 0.65, textTransform: 'uppercase', letterSpacing: 0.5, marginTop: 2 }}>{ui.phoneCallsHeader || 'Calls'}</div>
                    </div>
                )}
                {(phone.callLog && phone.callLog.length > 0) ? [...phone.callLog].reverse().map(entry => {
                    const caller = entry.callerId === 'player' ? null : project.characters[entry.callerId];
                    const purls = resolvePhonePortrait(entry.portrait, caller, assetResolver);
                    const icon = entry.status === 'missed' ? '↙' : entry.status === 'accepted' ? '↗' : '⊘';
                    const tint = entry.status === 'missed' ? '#ef4444' : entry.status === 'accepted' ? '#22c55e' : '#9ca3af';
                    return (
                        <div key={entry.id} style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '6px 8px', borderRadius: 10, background: ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)', color: ui.phoneHistoryTextColor || ink.row(ui.phoneHistoryRowColor || 'rgba(255,255,255,0.05)') }}>
                            <PhonePortrait urls={purls} size="2em" />
                            <div style={{ flex: 1, minWidth: 0 }}>
                                <div style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' }}>{dn(characterEffectLabel(caller), (ui.phoneUnknownNameLabel || 'Unknown'))}</div>
                                <div style={{ fontSize: '0.7em', opacity: 0.8, color: tint }}>{entry.direction === 'outgoing' ? '↗' : icon} {(entry.status === 'missed' ? ui.phoneCallStatusMissed : entry.status === 'accepted' ? ui.phoneCallStatusAccepted : ui.phoneCallStatusDeclined) || entry.status}{entry.durationMs ? ` · ${fmtCallTime(entry.durationMs)}` : ''}</div>
                            </div>
                        </div>
                    );
                }) : <div style={{ opacity: 0.5, textAlign: 'center', marginTop: 12, fontSize: '0.8em' }}>{ui.phoneNoRecentCallsText || 'No recent calls'}</div>}
            </>
        );
    },
};

const ContactsApp: PhoneAppDef = {
    id: 'contacts', glyph: 'contacts', defaultLabel: 'Contacts',
    render: (ctx) => (ctx.ui.phoneContactsRegion ? null : <>{appHeader(ctx.ui, ctx.ui.phoneContactsHeader)}{renderContactsRoster(ctx)}</>),
};

const fmtCallTime = (ms: number) => `${Math.floor(ms / 60000)}:${String(Math.floor(ms / 1000) % 60).padStart(2, '0')}`;

const CallApp: PhoneAppDef = {
    id: 'call', glyph: 'phone', defaultLabel: 'Call',
    render: (ctx) => {
        const { ui, project, phone, variables, assetResolver, evaluateConditions, playTap, onCallReply, onEndCall, ink } = ctx;
        const ac = phone.activeCall;
        if (!ac) return <div style={{ opacity: 0.5, textAlign: 'center', marginTop: 12, fontSize: '0.8em' }}>{ui.phoneNoActiveCallText || 'No active call'}</div>;
        const char = ac.contactId === 'player' ? null : project.characters[ac.contactId];
        const contact = ac.contactId === 'player' ? undefined : (ui.phoneContacts || []).find(c => c.characterId === ac.contactId);
        const name = makeDisplayNameResolver(variables, project)(contact?.displayName || characterEffectLabel(char), (ui.phoneUnknownNameLabel || 'Unknown'));
        const purls = resolvePhonePortrait(ac.portrait || contact?.avatar, char, assetResolver);
        const bodyFont = ui.phoneFont ? fontSettingsToStyle(ui.phoneFont) : {};
        const endBtn = (label?: string) => (
            <button onClick={() => { playTap(); onEndCall?.(); }}
                style={{ alignSelf: 'center', display: 'flex', alignItems: 'center', gap: 6, padding: '8px 18px', borderRadius: 9999, border: 'none', cursor: 'var(--vn-cursor-hand, pointer)', background: ui.phoneCallEndColor || '#ef4444', color: '#fff', fontWeight: 600, ...bodyFont }}>
                {ui.phoneCallEndImage ? <img src={assetResolver(ui.phoneCallEndImage.id, 'image') || undefined} alt="" style={{ width: '1.2em', height: '1.2em', objectFit: 'contain' }} /> : <span>{(ui.phoneCallEndIcon && PHONE_GLYPHS[ui.phoneCallEndIcon]) || '📵'}</span>}
                <span>{label ?? (ui.phoneCallEndLabel || 'End Call')}</span>
            </button>
        );
        const header = (
            <div style={{ display: 'flex', flexDirection: 'column', alignItems: 'center', gap: 4, paddingTop: 6, flexShrink: 0 }}>
                <PhonePortrait urls={purls} size="3.4em" fit={ui.phoneCallPortraitFit} />
                <div style={{ fontWeight: 700, ...(ui.phoneCallNameFont ? fontSettingsToStyle(ui.phoneCallNameFont) : {}) }}>{name}</div>
                {ac.phase === 'dialing' && <div style={{ fontSize: '0.75em', opacity: 0.75 }}>{ui.phoneCallDialingText || 'Calling…'}</div>}
                {ac.phase === 'active' && <div style={{ fontSize: '0.75em', color: ui.phoneCallTimerColor || ink.timer }}>{fmtCallTime(ac.elapsedMs)}</div>}
                {ac.phase === 'ended' && <div style={{ fontSize: '0.75em', opacity: 0.75 }}>{ui.phoneCallEndedLabel || 'Call ended'} · {fmtCallTime(ac.elapsedMs)}</div>}
            </div>
        );
        if (ac.phase === 'dialing') {
            return <div style={{ display: 'flex', flexDirection: 'column', gap: 14, height: '100%', justifyContent: 'center' }}>{header}{endBtn()}</div>;
        }
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8, minHeight: '100%' }}>
                {header}
                <div style={{ display: 'flex', flexDirection: 'column', gap: 6, flex: 1 }}>
                    {ac.transcript.map(m => {
                        const mine = m.senderId === 'player';
                        return (
                            <div key={m.id} style={{ display: 'flex', flexDirection: mine ? 'row-reverse' : 'row' }}>
                                <div style={{ maxWidth: '80%' }}>
                                    {m.image && <PhoneMedia media={m.image} assetResolver={assetResolver} style={{ borderRadius: 12, marginBottom: m.text ? 3 : 0, aspectRatio: '4 / 3' }} />}
                                    {m.text && <div style={{ padding: '5px 10px', borderRadius: 12, fontStyle: 'italic', wordBreak: 'break-word', background: mine ? (ui.phoneCallLineOutgoingColor || ui.phoneOutgoingBubbleColor || '#2f6bff') : (ui.phoneCallLineIncomingColor || ui.phoneIncomingBubbleColor || '#2a2f3a'), color: ui.phoneBubbleTextColor || '#fff', opacity: 0.94 }}>
                                        {interpolateVariables(m.text, variables, project)}
                                    </div>}
                                </div>
                            </div>
                        );
                    })}
                </div>
                {ac.phase === 'active' && (ac.pendingReplies || []).filter(o => !o.conditions?.length || evaluateConditions(o.conditions, variables)).length > 0 && (
                    <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
                        {(ac.pendingReplies || []).filter(o => !o.conditions?.length || evaluateConditions(o.conditions, variables)).map(o => (
                            <button key={o.id} data-vn-pad-first onClick={() => { playTap(); onCallReply?.(o); }} style={{ alignSelf: 'flex-end', maxWidth: '82%', padding: '6px 12px', borderRadius: 14, border: 'none', cursor: 'var(--vn-cursor-hand, pointer)', ...bodyFont, background: ui.phoneCallLineOutgoingColor || ui.phoneOutgoingBubbleColor || '#2f6bff', color: ui.phoneBubbleTextColor || '#fff' }}>
                                {interpolateVariables(o.text, variables, project)}
                            </button>
                        ))}
                    </div>
                )}
                {ac.phase === 'active' && <div style={{ paddingBottom: 6, display: 'flex', justifyContent: 'center' }}>{endBtn()}</div>}
            </div>
        );
    },
};

const GalleryAppBody: React.FC<{ ctx: PhoneAppContext }> = ({ ctx }) => {
    const { ui, project, phone, variables, assetResolver } = ctx;
    const cg = (project as any).cgGallery;
    const cgEntries = cg ? (Object.values(cg.entries || {}) as any[]).sort((a, b) => (a.order ?? 0) - (b.order ?? 0)) : [];
    const showCG = (ui.phoneGalleryShowCG ?? true) && cgEntries.length > 0;
    const [tab, setTab] = useState<'photos' | 'cg'>('photos');
    const roll = [...(phone.cameraRoll || [])].reverse();
    const cols = Math.max(1, ui.phoneGalleryColumns ?? cg?.columns ?? 3);
    const isUnlocked = (entry: any) => galleryUnlocked(entry,variables,true);
    const lockedUrl = cg?.lockedPlaceholderAssetId ? assetResolver(cg.lockedPlaceholderAssetId, 'image') : null;
    const tabBtn = (id: 'photos' | 'cg', label: string) => (
        <button onClick={() => { ctx.playTap(); setTab(id); }} style={{ flex: 1, padding: '4px 0', borderRadius: 8, border: 'none', cursor: 'var(--vn-cursor-hand, pointer)', fontWeight: 600, fontSize: '0.75em', background: tab === id ? (ui.phoneButtonActiveColor || ui.phoneOutgoingBubbleColor || '#2f6bff') : 'rgba(255,255,255,0.08)', color: tab === id ? '#fff' : ctx.ink.row('rgba(255,255,255,0.08)') }}>{label}</button>
    );
    const grid = (children: React.ReactNode) => (
        <div style={{ display: 'grid', gridTemplateColumns: `repeat(${cols}, 1fr)`, gap: 6 }}>{children}</div>
    );
    return (
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            {appHeader(ui, ui.phoneGalleryHeader)}
            {showCG && <div style={{ display: 'flex', gap: 6 }}>{tabBtn('photos', ui.phoneGalleryPhotosLabel || 'Photos')}{tabBtn('cg', ui.phoneGalleryCGLabel || 'Collection')}</div>}
            {tab === 'photos' || !showCG ? (
                roll.length === 0
                    ? <div style={{ opacity: 0.5, textAlign: 'center', marginTop: 12, fontSize: '0.8em' }}>{ui.phoneGalleryEmptyText || 'No photos yet'}</div>
                    : grid(roll.map(e => (
                        <PhoneMedia key={e.id} media={e.image} assetResolver={assetResolver}
                            caption={e.caption ? interpolateVariables(e.caption, variables, project) : undefined}
                            style={{ borderRadius: 8, aspectRatio: '1' }} />
                    )))
            ) : (
                grid(cgEntries.map((entry: any) => {
                    const unlocked = isUnlocked(entry);
                    if (!unlocked) {
                        return (
                            <AspectRatioBox key={entry.id} style={{ borderRadius: 8, aspectRatio: '1', overflow: 'hidden', background: 'rgba(0,0,0,0.35)', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                {lockedUrl ? <SystemMedia project={project} asset={{id:cg.lockedPlaceholderAssetId!,type:"image"}} style={{width:'100%',height:'100%',objectFit:'cover'}} /> : <span style={{ opacity: 0.5 }}>🔒</span>}
                            </AspectRatioBox>
                        );
                    }
                    return <PhoneMedia key={entry.id} project={project} media={{type:'image',id:entry.assetId}} thumbnailId={entry.thumbnailAssetId} viewerColor={cg.viewerBackgroundColor} assetResolver={assetResolver} caption={entry.name} style={{borderRadius:8,aspectRatio:'1'}}/>;
                }))
            )}
        </div>
    );
};

const GalleryApp: PhoneAppDef = {
    id: 'gallery', glyph: 'gallery', defaultLabel: 'Gallery',
    render: (ctx) => <GalleryAppBody ctx={ctx} />,
};

export const MapSurface: React.FC<{
    map: VNMapConfig;
    project: VNProject;
    variables: Record<VNID, string | number | boolean>;
    assetResolver: (id: VNID | null, type: 'audio' | 'video' | 'image') => string | null;
    evaluateConditions: (c: VNCondition[] | undefined, v: Record<VNID, string | number | boolean>) => boolean;
    onLocationTap: (loc: VNMapLocation) => void;
    travelAllowed?: boolean;
    lockedText?: string;
}> = ({ map, project, variables, assetResolver, evaluateConditions, onLocationTap, travelAllowed = true, lockedText }) => {
    const [confirmId, setConfirmId] = useState<VNID | null>(null);
    const [frame,setFrame]=useState({width:0,height:0});
    useEffect(()=>{const el=containerRef.current;if(!el)return;const update=()=>setFrame({width:el.clientWidth,height:el.clientHeight});update();const observer=new ResizeObserver(update);observer.observe(el);return()=>observer.disconnect();},[]);
    const mapUi: any = (project as any).ui || {};
    const [gateMsg, setGateMsg] = useState(false);

    const zoomEnabled = map.allowZoom !== false;
    const maxZoom = Math.max(1.2, Math.min(8, map.maxZoom ?? 3));
    const containerRef = useRef<HTMLDivElement | null>(null);
    const [view, setView] = useState({ s: 1, tx: 0, ty: 0 });
    const pointers = useRef<Map<number, { x: number; y: number }>>(new Map());
    const dragRef = useRef<{ lastX: number; lastY: number; pinchDist: number } | null>(null);
    const movedRef = useRef(false);
    const rect = () => containerRef.current?.getBoundingClientRect();
    const clampView = useCallback((v: { s: number; tx: number; ty: number }) => {
        const r = rect();
        const W = r?.width ?? 0, H = r?.height ?? 0;
        const s = Math.max(1, Math.min(maxZoom, v.s));
        if (s <= 1.0001) return { s: 1, tx: 0, ty: 0 };
        return { s, tx: Math.min(0, Math.max(W * (1 - s), v.tx)), ty: Math.min(0, Math.max(H * (1 - s), v.ty)) };
    }, [maxZoom]);
    const zoomTo = useCallback((nextS: number, fx: number, fy: number) => {
        setView(prev => {
            const s2 = Math.max(1, Math.min(maxZoom, nextS));
            const cx = (fx - prev.tx) / prev.s, cy = (fy - prev.ty) / prev.s;
            return clampView({ s: s2, tx: fx - cx * s2, ty: fy - cy * s2 });
        });
    }, [maxZoom, clampView]);
    const bump = (factor: number) => { const r = rect(); if (r) zoomTo(view.s * factor, r.width / 2, r.height / 2); };
    const resetView = () => setView({ s: 1, tx: 0, ty: 0 });

    const onWheel = (e: React.WheelEvent) => {
        if (!zoomEnabled) return;
        const r = rect(); if (!r) return;
        zoomTo(view.s * (e.deltaY < 0 ? 1.15 : 1 / 1.15), e.clientX - r.left, e.clientY - r.top);
    };
    const capture = (id: number) => { try { containerRef.current?.setPointerCapture?.(id); } catch {  } };
    const onPointerDown = (e: React.PointerEvent) => {
        if (!zoomEnabled) return;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        movedRef.current = false;
        if (pointers.current.size === 2) {
            pointers.current.forEach((_, id) => capture(id));
            const [a, b] = [...pointers.current.values()];
            dragRef.current = { lastX: 0, lastY: 0, pinchDist: Math.hypot(a.x - b.x, a.y - b.y) };
        } else {
            dragRef.current = { lastX: e.clientX, lastY: e.clientY, pinchDist: 0 };
        }
    };
    const onPointerMove = (e: React.PointerEvent) => {
        if (!zoomEnabled || !pointers.current.has(e.pointerId) || !dragRef.current) return;
        pointers.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
        const r = rect(); if (!r) return;
        if (pointers.current.size >= 2) {
            const [a, b] = [...pointers.current.values()];
            const dist = Math.hypot(a.x - b.x, a.y - b.y);
            if (dragRef.current.pinchDist > 0) zoomTo(view.s * (dist / dragRef.current.pinchDist), (a.x + b.x) / 2 - r.left, (a.y + b.y) / 2 - r.top);
            dragRef.current.pinchDist = dist;
            movedRef.current = true;
        } else if (view.s > 1) {
            const dx = e.clientX - dragRef.current.lastX, dy = e.clientY - dragRef.current.lastY;
            if (!movedRef.current) {
                if (Math.hypot(dx, dy) <= (e.pointerType === 'touch' ? 10 : 3)) return;
                movedRef.current = true;
                capture(e.pointerId);
            }
            dragRef.current.lastX = e.clientX; dragRef.current.lastY = e.clientY;
            setView(prev => clampView({ s: prev.s, tx: prev.tx + dx, ty: prev.ty + dy }));
        }
    };
    const release = (e: PointerEvent) => {
        if (!pointers.current.delete(e.pointerId)) return;
        const rest = [...pointers.current.values()];
        dragRef.current = rest.length === 1 ? { lastX: rest[0].x, lastY: rest[0].y, pinchDist: 0 } : null;
        if (rest.length === 0) window.setTimeout(() => { movedRef.current = false; }, 0);
    };
    useEffect(() => {
        window.addEventListener('pointerup', release, true);
        window.addEventListener('pointercancel', release, true);
        return () => { window.removeEventListener('pointerup', release, true); window.removeEventListener('pointercancel', release, true); };
    }, []);
    const zoomBtnStyle: React.CSSProperties = {
        width: 32, height: 32, borderRadius: '50%', border: 'none', cursor: 'var(--vn-cursor-hand, pointer)',
        background: 'rgba(12,14,20,0.72)', color: '#fff', fontSize: 20, fontWeight: 700, lineHeight: 1,
        display: 'flex', alignItems: 'center', justifyContent: 'center', boxShadow: '0 2px 8px rgba(0,0,0,0.45)',
        backdropFilter: 'blur(2px)',
    };

    const bg = map.backgroundImage ? assetResolver(map.backgroundImage.id, map.backgroundImage.type === 'video' ? 'video' : 'image') : null;
    const mapAsset=map.backgroundImage ? (project.videos?.[map.backgroundImage.id]??project.images?.[map.backgroundImage.id]??project.backgrounds?.[map.backgroundImage.id]) as any : undefined;
    const ratio=(project.gameResolution?.width??1920)/(project.gameResolution?.height??1080);
    const width=map.coordinateSpace==='game-frame'?Math.min(frame.width,frame.height*ratio):frame.width;
    const height=map.coordinateSpace==='game-frame'?width/ratio:frame.height;
    const contentBox=map.coordinateSpace==='game-frame'?{left:(frame.width-width)/2,top:(frame.height-height)/2,width,height}:{top:0,right:0,bottom:0,left:0};
    const markerSize = Math.max(2, map.markerSize ?? 6);
    const tap = (loc: VNMapLocation, confirmed=false) => {
        const current=map.locations.find(l=>l.id===loc.id);
        if(!current || (current.conditions?.length&&!evaluateConditions(current.conditions,variables))){setConfirmId(null);return;}
        if (!travelAllowed) { setGateMsg(true); window.setTimeout(() => setGateMsg(false), 2200); return; }
        if (map.confirmTravel && !confirmed) { setConfirmId(loc.id); return; }
        setConfirmId(null);
        onLocationTap(loc);
    };
    return (
        <div ref={containerRef}
            onWheel={zoomEnabled ? onWheel : undefined}
            onPointerDown={zoomEnabled ? onPointerDown : undefined}
            onPointerMove={zoomEnabled ? onPointerMove : undefined}
            onDoubleClick={zoomEnabled ? () => (view.s > 1 ? resetView() : bump(1.8)) : undefined}
            style={{ position: 'relative', width: '100%', height: '100%', overflow: 'hidden', background: '#0b0d12', touchAction: zoomEnabled ? 'none' : undefined, cursor: zoomEnabled && view.s > 1 ? 'grab' : undefined }}>
          <div style={{ position: 'absolute', ...contentBox, transformOrigin: '0 0', transform: `translate(${view.tx}px, ${view.ty}px) scale(${view.s})`, willChange: view.s > 1 ? 'transform' : undefined }}>
            {bg && (map.backgroundImage!.type === 'video'
                ? <TrimmedVideo src={bg} trimStart={mapAsset?.trimStart} trimEnd={mapAsset?.trimEnd} autoPlay loop muted playsInline style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }} />
                : <img src={bg} alt="" style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', objectFit: 'cover' }} />)}
            {map.locations.map(loc => {
                const unlocked = !loc.conditions?.length || evaluateConditions(loc.conditions, variables);
                const lockedLook = loc.lockedAppearance || 'hidden';
                if (!unlocked && lockedLook === 'hidden') return null;
                const style = loc.markerStyle || 'icon';
                const markerUrl = style === 'image' && loc.markerImage ? assetResolver(loc.markerImage.id, 'image') : null;
                const displayLabel = unlocked ? interpolateVariables(loc.label || loc.name, variables, project) : (loc.lockedLabel || '???');
                const clickable = unlocked;
                const dim = !unlocked;
                const isRegion = style === 'region';
                const w = isRegion ? (loc.width ?? 12) : markerSize;
                const h = isRegion ? (loc.height ?? 12) : undefined;
                const locFont = loc.labelFont || map.labelFont;
                const labelStyle = locFont ? fontSettingsToStyle(locFont) : {};
                const labelImg = unlocked && loc.labelImage ? assetResolver(loc.labelImage.id, 'image') : null;
                const showLabel = loc.showLabel !== false;
                return (
                    <AspectRatioBox as="button" type="button" disabled={!clickable} aria-label={displayLabel} key={loc.id}
                        onClick={clickable ? (e) => { e.stopPropagation(); if (movedRef.current) return; tap(loc); } : undefined}
                        title={displayLabel}
                        style={{
                            position: 'absolute', border:0, padding:0, background:'transparent', left: `${loc.x}%`, top: `${loc.y}%`,
                            width: `${w}%`, ...(isRegion ? { height: `${h}%` } : { aspectRatio: '1' }),
                            transform: isRegion ? undefined : 'translate(-50%, -50%)',
                            display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center',
                            cursor: clickable ? 'pointer' : 'default',
                            opacity: dim ? 0.45 : 1,
                            containerType: 'size',
                        } as React.CSSProperties}>
                        {!isRegion && (
                            !unlocked && lockedLook === 'lockedIcon'
                                ? <span style={{ fontSize: '62cqmin', lineHeight: 1, filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.7))' }}>🔒</span>
                                : markerUrl
                                    ? <SystemMedia project={project} asset={loc.markerImage} style={{ width: '92cqmin', height: '92cqmin', objectFit: 'contain', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.6))' }} />
                                    : <span style={{ fontSize: '70cqmin', lineHeight: 1, color: map.markerColor || '#ef4444', filter: 'drop-shadow(0 2px 4px rgba(0,0,0,0.7))' }}>{(loc.builtinIcon && PHONE_GLYPHS[loc.builtinIcon]) || '📍'}</span>
                        )}
                        {showLabel && (labelImg
                            ? <SystemMedia project={project} asset={loc.labelImage} style={{ position: 'absolute', top: '100%', marginTop: 2, height: 24, maxWidth: 140, objectFit: 'contain', pointerEvents: 'none', filter: 'drop-shadow(0 1px 3px rgba(0,0,0,0.9))' }} />
                            : <span style={{ position: 'absolute', top: '100%', marginTop: 2, whiteSpace: 'nowrap', fontSize: 11, fontWeight: 600, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.9)', ...labelStyle }}>{displayLabel}</span>)}
                    </AspectRatioBox>
                );
            })}
          </div>
            {confirmId && (()=>{const loc=map.locations.find(l=>l.id===confirmId);if(!loc)return null;const allowed=travelAllowed&&(!loc.conditions?.length||evaluateConditions(loc.conditions,variables));return <div role="group" aria-label={map.confirmText||'Confirm travel'} onPointerDown={e=>e.stopPropagation()} style={{position:'absolute',left:8,right:48,bottom:8,padding:12,borderRadius:8,background:'rgba(10,12,18,.95)',color:'#fff',zIndex:7}}><p>{(map.confirmText||'Travel to {name}?').replace('{name}',interpolateVariables(loc.label||loc.name,variables,project))}</p><button disabled={!allowed} onClick={()=>tap(loc,true)} style={{padding:8,opacity:allowed?1:.5}}>{map.travelLabel||'Travel'}</button><button onClick={()=>setConfirmId(null)} style={{padding:8}}>{map.cancelLabel||'Cancel'}</button></div>;})()}
            {zoomEnabled && (
                <div style={{ position: 'absolute', right: 8, bottom: 8, display: 'flex', flexDirection: 'column', gap: 6, zIndex: 6 }}
                    onPointerDown={e => e.stopPropagation()} onDoubleClick={e => e.stopPropagation()}>
                    <button type="button" aria-label={mapUi.mapZoomInLabel || 'Zoom in'} title={mapUi.mapZoomInLabel || 'Zoom in'} onClick={() => bump(1.4)} style={zoomBtnStyle}>+</button>
                    <button type="button" aria-label={mapUi.mapZoomOutLabel || 'Zoom out'} title={mapUi.mapZoomOutLabel || 'Zoom out'} onClick={() => bump(1 / 1.4)} style={zoomBtnStyle}>−</button>
                    {view.s > 1.0001 && <button type="button" aria-label={mapUi.mapZoomResetLabel || 'Reset zoom'} title={mapUi.mapZoomResetLabel || 'Reset zoom'} onClick={resetView} style={{ ...zoomBtnStyle, fontSize: 15 }}>⤢</button>}
                </div>
            )}
            {gateMsg && (
                <div style={{ position: 'absolute', bottom: 10, left: '50%', transform: 'translateX(-50%)', background: 'rgba(10,12,18,0.92)', color: '#fff', borderRadius: 10, padding: '6px 14px', fontSize: 12, whiteSpace: 'nowrap', animation: 'fade-in 0.2s ease-out' }}>
                    {lockedText || "You can't leave right now."}
                </div>
            )}
        </div>
    );
};

const MapApp: PhoneAppDef = {
    id: 'map', glyph: 'map', defaultLabel: 'Map',
    isEnabled: (ui, project) => !!ui.phoneMapId && !!(project.maps || {})[ui.phoneMapId],
    render: (ctx) => {
        const { ui, project, variables, assetResolver, evaluateConditions, onAction, playTap } = ctx;
        const map = ui.phoneMapId ? (project.maps || {})[ui.phoneMapId] : null;
        if (!map) return null;
        const travelAllowed = !ui.phoneMapTravelConditions?.length || evaluateConditions(ui.phoneMapTravelConditions, variables);
        return (
            <div style={{ margin: '-8px -10px', height: 'calc(100% + 16px)' }}>
                <MapSurface map={map} project={project} variables={variables} assetResolver={assetResolver} evaluateConditions={evaluateConditions}
                    travelAllowed={travelAllowed} lockedText={ui.phoneMapTravelLockedText}
                    onLocationTap={(loc) => {
                        playTap();
                        onAction({ type: UIActionType.HidePhone } as VNUIAction);
                        if (loc.actions?.some((a: any) => a.type === UIActionType.RunActionList)) {
                            const tail = loc.targetSceneId ? [{ type: UIActionType.JumpToScene, targetSceneId: loc.targetSceneId } as VNUIAction] : [];
                            onAction(orderedActions([...loc.actions, ...tail])[0]); return;
                        }
                        (loc.actions || []).forEach((a: any) => onAction(a));
                        if (loc.targetSceneId) onAction({ type: UIActionType.JumpToScene, targetSceneId: loc.targetSceneId } as VNUIAction);
                    }} />
            </div>
        );
    },
};

const SettingsApp: PhoneAppDef = {
    id: 'settings', glyph: 'settings', defaultLabel: 'Settings',
    isEnabled: (ui) => !!(ui.phoneWallpapers && ui.phoneWallpapers.length > 0),
    render: (ctx) => {
        const { ui, phone, variables, assetResolver, evaluateConditions, playTap, onSetWallpaper } = ctx;
        const options = (ui.phoneWallpapers || []).filter(w => !w.conditions?.length || evaluateConditions(w.conditions, variables));
        const current = phone.wallpaperId || null;
        const tile = (key: string, selected: boolean, onClick: () => void, inner: React.ReactNode, label?: string) => (
            <AspectRatioBox as="button" key={key} onClick={() => { playTap(); onClick(); }}
                style={{ position: 'relative', aspectRatio: '9 / 16', borderRadius: 10, overflow: 'hidden', border: 'none', padding: 0, cursor: 'var(--vn-cursor-hand, pointer)', background: 'rgba(255,255,255,0.06)', boxShadow: selected ? `0 0 0 3px ${ui.phoneButtonActiveColor || '#2f6bff'}` : 'inset 0 0 0 1px rgba(255,255,255,0.12)' }}>
                {inner}
                {label && <span style={{ position: 'absolute', bottom: 4, left: 0, right: 0, textAlign: 'center', fontSize: 10, color: '#fff', textShadow: '0 1px 3px rgba(0,0,0,0.9)' }}>{label}</span>}
                {selected && <span style={{ position: 'absolute', top: 4, right: 4, width: 18, height: 18, borderRadius: 9999, background: ui.phoneButtonActiveColor || '#2f6bff', color: '#fff', fontSize: 12, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>✓</span>}
            </AspectRatioBox>
        );
        const defaultBg = ui.phoneWallpaperImage ? assetResolver(ui.phoneWallpaperImage.id, ui.phoneWallpaperImage.type === 'video' ? 'video' : 'image') : null;
        return (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
                {appHeader(ui, ui.phoneSettingsHeader)}
                <div style={{ fontSize: '0.75em', fontWeight: 700, opacity: 0.8 }}>{ui.phoneSettingsWallpaperLabel || 'Wallpaper'}</div>
                <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 6 }}>
                    {tile('__default__', !current, () => onSetWallpaper?.(null),
                        defaultBg ? (ui.phoneWallpaperImage!.type === 'video' ? <video src={defaultBg} muted loop playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={defaultBg} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />) : <span style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'rgba(255,255,255,0.5)', fontSize: 18 }}>—</span>,
                        ui.phoneDefaultWallpaperLabel || 'Default')}
                    {options.map(w => {
                        const url = assetResolver((w.thumbnail || w.image).id, w.thumbnail ? 'image' : (w.image.type === 'video' ? 'video' : 'image'));
                        const isVid = !w.thumbnail && w.image.type === 'video';
                        return tile(w.id, current === w.id, () => onSetWallpaper?.(w.id),
                            url ? (isVid ? <video src={url} muted loop playsInline autoPlay style={{ width: '100%', height: '100%', objectFit: 'cover' }} /> : <img src={url} alt="" style={{ width: '100%', height: '100%', objectFit: 'cover' }} />) : null,
                            w.name);
                    })}
                </div>
            </div>
        );
    },
};

export const PHONE_APPS: Record<PhoneAppId, PhoneAppDef> = {
    home: HomeApp,
    chat: ChatApp,
    history: HistoryApp,
    contacts: ContactsApp,
    gallery: GalleryApp,
    map: MapApp,
    settings: SettingsApp,
    call: CallApp,
};

export function resolvePhoneApp(view: string | undefined, ui: VNProjectUI, project: VNProject): PhoneAppDef {
    const app = view ? (PHONE_APPS as Record<string, PhoneAppDef>)[view] : undefined;
    if (app && (!app.isEnabled || app.isEnabled(ui, project))) return app;
    return PHONE_APPS.home;
}

export const PHONE_APP_CHOICES: Array<{ id: PhoneAppId; glyph: string; label: string }> =
    (['chat', 'contacts', 'history', 'gallery', 'map', 'settings'] as PhoneAppId[])
        .map(id => ({ id, glyph: PHONE_APPS[id].glyph, label: PHONE_APPS[id].defaultLabel }));
