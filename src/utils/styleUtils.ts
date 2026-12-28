import React from 'react';
import { VNFontSettings } from "../features/ui/types";

export const buildOrientationTransform = (o?: { rotation?: number; flipX?: boolean; flipY?: boolean }): string => {
    if (!o) return '';
    const parts: string[] = [];
    if (o.rotation) parts.push(`rotate(${o.rotation}deg)`);
    const sx = o.flipX ? -1 : 1;
    const sy = o.flipY ? -1 : 1;
    if (sx !== 1 || sy !== 1) parts.push(`scale(${sx}, ${sy})`);
    return parts.join(' ');
};

export const sanitizeFontFamily = (raw: string | null | undefined, fallback = 'Custom-Font'): string => {
    let family = String(raw ?? '').replace(/[^\p{L}\p{N} _-]+/gu, ' ').replace(/\s+/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '');
    if (!family) family = fallback;
    if (/^\d/.test(family)) family = `Font-${family}`;
    return family;
};

export const cssFontFamily = (family: string | null | undefined): string | undefined => {
    if (!family) return undefined;
    const f = String(family).trim();
    if (!f || f.includes(',') || f.startsWith('"') || f.startsWith("'")) return f || undefined;
    const isBareIdent = /^[A-Za-z_ -￿][A-Za-z0-9_ -￿-]*$/.test(f);
    return isBareIdent ? f : '"' + f.replace(/"/g, '') + '"';
};

export const analyzeFontComplexity = (buf: ArrayBuffer): { glyphs: number; avgGlyphBytes: number; tooComplex: boolean } | null => {
    try {
        const dv = new DataView(buf);
        if (buf.byteLength < 12) return null;
        const ver = dv.getUint32(0, false);
        if (ver !== 0x00010000 && ver !== 0x74727565 ) return null;
        const numTables = dv.getUint16(4, false);
        let glyfLen = 0, maxpOff = -1;
        for (let i = 0; i < numTables && 12 + i * 16 + 16 <= buf.byteLength; i++) {
            const off = 12 + i * 16;
            const tag = String.fromCharCode(dv.getUint8(off), dv.getUint8(off + 1), dv.getUint8(off + 2), dv.getUint8(off + 3));
            if (tag === 'glyf') glyfLen = dv.getUint32(off + 12, false);
            if (tag === 'maxp') maxpOff = dv.getUint32(off + 8, false);
        }
        if (!glyfLen || maxpOff < 0 || maxpOff + 6 > buf.byteLength) return null;
        const glyphs = dv.getUint16(maxpOff + 4, false);
        if (!glyphs) return null;
        const avgGlyphBytes = glyfLen / glyphs;
        return { glyphs, avgGlyphBytes, tooComplex: avgGlyphBytes > 10 * 1024 };
    } catch { return null; }
};

export const rendererFreezesOnComplexFonts = (): boolean => {
    try {
        const m = (navigator.userAgent || '').match(/Chrome\/(\d+)/);
        return !!m && parseInt(m[1], 10) < 130;
    } catch { return false; }
};

const refusedFontKeys = new Set<string>();

const loadedFontKeys = new Set<string>();
const registeredFontFaces=new Map<string,{family:string;face:FontFace}>();
const pendingFontLoads=new Map<string,Promise<boolean>>();
const fontEpochs=new Map<string,number>();
export function unloadFontFamily(family:string){
    fontEpochs.set(family,(fontEpochs.get(family)??0)+1);
    for(const [key,entry] of registeredFontFaces)if(entry.family===family){(document as any).fonts?.delete?.(entry.face);registeredFontFaces.delete(key);loadedFontKeys.delete(key);}
    for(const key of refusedFontKeys)if(key.startsWith(family+'\u0000'))refusedFontKeys.delete(key);
    for(const key of pendingFontLoads.keys())if(key.startsWith(family+'\u0000'))pendingFontLoads.delete(key);
}
export function reconcileProjectFontFaces(previous:any,current:any){
    const fonts=(project:any)=>{
        const out=new Map<string,Set<string>>();
        for(const font of [...Object.values(project?.fonts??{}),...Object.values(project?.characters??{})] as any[]){
            if(!font?.fontFamily||!font.fontUrl)continue;
            if(!out.has(font.fontFamily))out.set(font.fontFamily,new Set());out.get(font.fontFamily)!.add(font.fontUrl);
        }return out;
    };
    const before=fonts(previous),after=fonts(current);
    for(const [family,urls] of before){const next=after.get(family);if(!next||next.size!==urls.size||[...urls].some(url=>!next.has(url)))unloadFontFamily(family);}
}
export const loadFontOnce = async (family: string, resolvedUrl: string | null | undefined): Promise<boolean> => {
    if (!family || !resolvedUrl) return false;
    const key = `${family}\u0000${resolvedUrl}`;
    if (loadedFontKeys.has(key)) return true;
    if (refusedFontKeys.has(key)) return false;
    if(pendingFontLoads.has(key))return pendingFontLoads.get(key)!;
    const epoch=fontEpochs.get(family)??0;
    const loading=(async()=>{
    try {
        try {
            if (rendererFreezesOnComplexFonts()) {
                const res = resolvedUrl.startsWith('file:')?null:await fetch(resolvedUrl);
                if (res?.ok) {
                    const info = analyzeFontComplexity(await res.arrayBuffer());
                    if (info?.tooComplex) {
                        if((fontEpochs.get(family)??0)===epoch)refusedFontKeys.add(key);
                        console.error(`Font "${family}" refused: ~${Math.round(info.avgGlyphBytes / 1024)}KB of outline data per glyph would freeze rendering in this app version. Use a simpler version of this font.`);
                        return false;
                    }
                }
            }
        } catch {  }
        const face = new FontFace(family, `url(${resolvedUrl})`);
        await face.load();
        if((fontEpochs.get(family)??0)!==epoch)return false;
        (document as any).fonts.add(face);
        registeredFontFaces.set(key,{family,face});
        loadedFontKeys.add(key);
        return true;
    } catch (error) {
        console.error(`Failed to load font "${family}":`, error);
        return false;
    }
    })();
    pendingFontLoads.set(key,loading);
    try{return await loading;}finally{if(pendingFontLoads.get(key)===loading)pendingFontLoads.delete(key);}
};

export const withStoryTextSize = (style: React.CSSProperties): React.CSSProperties => {
    const fs = style.fontSize;
    if (typeof fs === 'string' && /^calc\(var\(--font-scale, ?1\) \* /.test(fs)) return { ...style, fontSize: fs.replace(/^calc\(var\(--font-scale, ?1\) \* /, 'calc(var(--font-scale, 1) * var(--vn-text-size, 1) * ') };
    if (typeof fs === 'number') return { ...style, fontSize: `calc(var(--vn-text-size, 1) * ${fs}px)` };
    return style;
};

export const fontSettingsToStyle = (settings: VNFontSettings | undefined | null): React.CSSProperties => {
    const px = (n: number) => `calc(var(--font-scale, 1) * ${n}px)`;

    if (!settings) {
        return { fontSize: px(16), color: '#ffffff', textAlign: 'left' };
    }

    const style: React.CSSProperties = {
        fontFamily: cssFontFamily(settings.family),
        fontSize: px(settings.size),
        color: settings.color,
        fontWeight: settings.weight,
        fontStyle: settings.italic ? 'italic' : 'normal',
        textAlign: settings.align || 'left',
        letterSpacing: settings.letterSpacing ? px(settings.letterSpacing) : undefined,
    };

    if (settings.textShadow?.enabled && (!settings.textGradient?.enabled || settings.textGradient.colors.length < 2)) {
        const ts = settings.textShadow;
        style.textShadow = `${px(ts.offsetX)} ${px(ts.offsetY)} ${px(ts.blur)} ${ts.color}`;
    }

    if (settings.textBorder?.enabled) {
        (style as any).WebkitTextStroke = `${px(settings.textBorder.width)} ${settings.textBorder.color}`;
        (style as any).paintOrder = 'stroke fill';
    }

    return style;
};

export const extractTextGradientStyle = (settings: VNFontSettings | undefined | null): React.CSSProperties | null => {
    if (!settings || !settings.textGradient?.enabled || settings.textGradient.colors.length < 2) return null;
    const grad = settings.textGradient;
    const style: React.CSSProperties = {
        background: grad.type === 'radial'
            ? `radial-gradient(circle, ${grad.colors.join(', ')})`
            : `linear-gradient(${grad.angle}deg, ${grad.colors.join(', ')})`,
        WebkitBackgroundClip: 'text',
        WebkitTextFillColor: 'transparent',
        backgroundClip: 'text',
        display: 'inline-block',
    };
    
    if (settings.textShadow?.enabled) {
        const px = (n: number) => `calc(var(--font-scale, 1) * ${n}px)`;
        const ts = settings.textShadow;
        style.filter = `drop-shadow(${px(ts.offsetX)} ${px(ts.offsetY)} ${px(ts.blur)} ${ts.color})`;
    }
    
    return style as React.CSSProperties;
};

export const buildTextEffectStyles = (
    effects: {
        textShadow?: { enabled: boolean; offsetX: number; offsetY: number; blur: number; color: string };
        textGradient?: { enabled: boolean; type: 'linear' | 'radial'; angle: number; colors: string[] };
        textBorder?: { enabled: boolean; width: number; color: string };
    },
    options?: { scaleWithFontVar?: boolean }
): { containerStyle: React.CSSProperties; gradientSpanStyle: React.CSSProperties | null } => {
    const scale = options?.scaleWithFontVar !== false;
    const px = (n: number) => scale ? `calc(var(--font-scale, 1) * ${n}px)` : `${n}px`;
    const hasGradient = !!(effects.textGradient?.enabled && effects.textGradient.colors.length >= 2);
    const containerStyle: React.CSSProperties = {};
    let gradientSpanStyle: React.CSSProperties | null = null;

    if (effects.textBorder?.enabled) {
        (containerStyle as any).WebkitTextStroke = `${px(effects.textBorder.width)} ${effects.textBorder.color}`;
        (containerStyle as any).paintOrder = 'stroke fill';
    }

    if (hasGradient) {
        const g = effects.textGradient!;
        gradientSpanStyle = {
            background: g.type === 'radial'
                ? `radial-gradient(circle, ${g.colors.join(', ')})`
                : `linear-gradient(${g.angle}deg, ${g.colors.join(', ')})`,
            WebkitBackgroundClip: 'text',
            WebkitTextFillColor: 'transparent',
            backgroundClip: 'text',
            display: 'inline-block',
        } as React.CSSProperties;
        if (effects.textShadow?.enabled) {
            const ts = effects.textShadow;
            gradientSpanStyle.filter = `drop-shadow(${px(ts.offsetX)} ${px(ts.offsetY)} ${px(ts.blur)} ${ts.color})`;
        }
    } else if (effects.textShadow?.enabled) {
        const ts = effects.textShadow;
        containerStyle.textShadow = `${px(ts.offsetX)} ${px(ts.offsetY)} ${px(ts.blur)} ${ts.color}`;
    }

    return { containerStyle, gradientSpanStyle };
};
