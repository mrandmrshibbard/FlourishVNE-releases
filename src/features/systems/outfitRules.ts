import { VNID } from '../../types';
import { VNCondition } from '../../types/shared';
import { VNCharacter, VNCharacterLayer, VNLayerAsset } from '../character/types';
import { UICustomizerOptionMeta } from '../ui/types';
import { splitNameTokens } from '../character/import/nameGrouping';

export interface DetectedOutfitRule {
    id: string;
    targetLayerId: VNID;
    targetLayerName: string;
    targetAssetId: VNID;
    targetAssetName: string;
    dependsLayerId: VNID;
    dependsLayerName: string;
    dependsAssetIds: VNID[];
    dependsAssetNames: string[];
    token: string;
}

const tokenize = (name: string): string[] =>
    splitNameTokens(name).filter(tk => tk.length >= 3 && !/^\d+$/.test(tk));

export function detectOutfitRules(character: VNCharacter): DetectedOutfitRule[] {
    const layers = Object.values(character.layers) as VNCharacterLayer[];
    const rules: DetectedOutfitRule[] = [];

    const layerAssets = new Map<VNID, { asset: VNLayerAsset; tokens: Set<string> }[]>();
    layers.forEach(layer => {
        layerAssets.set(layer.id, (Object.values(layer.assets) as VNLayerAsset[])
            .map(asset => ({ asset, tokens: new Set(tokenize(asset.name)) })));
    });

    layers.forEach((target, targetIdx) => {
        const targetAssets = layerAssets.get(target.id)!;
        layers.forEach((depends, dependsIdx) => {
            if (depends.id === target.id) return;
            if (targetIdx <= dependsIdx) return;
            const depAssets = layerAssets.get(depends.id)!;
            if (depAssets.length < 2) return;

            const tokenCount = new Map<string, number>();
            depAssets.forEach(({ tokens }) => tokens.forEach(tk => tokenCount.set(tk, (tokenCount.get(tk) || 0) + 1)));
            const discriminating = new Set(
                [...tokenCount.entries()].filter(([, n]) => n > 0 && n < depAssets.length).map(([tk]) => tk)
            );
            if (discriminating.size === 0) return;

            targetAssets.forEach(({ asset, tokens }) => {
                const matched: { id: VNID; name: string; token: string }[] = [];
                depAssets.forEach(dep => {
                    let best = '';
                    dep.tokens.forEach(tk => {
                        if (discriminating.has(tk) && tokens.has(tk) && tk.length > best.length) best = tk;
                    });
                    if (best) matched.push({ id: dep.asset.id, name: dep.asset.name, token: best });
                });
                if (matched.length === 0 || matched.length >= depAssets.length) return;
                const longest = matched.reduce((a, b) => (b.token.length > a.token.length ? b : a));
                rules.push({
                    id: `${asset.id}::${depends.id}`,
                    targetLayerId: target.id,
                    targetLayerName: target.name,
                    targetAssetId: asset.id,
                    targetAssetName: asset.name,
                    dependsLayerId: depends.id,
                    dependsLayerName: depends.name,
                    dependsAssetIds: matched.map(m => m.id),
                    dependsAssetNames: matched.map(m => m.name),
                    token: longest.token,
                });
            });
        });
    });
    return rules;
}

export function rulesToOptionMeta(
    rules: DetectedOutfitRule[],
    layerVarMap: Record<VNID, VNID>,
): Record<VNID, UICustomizerOptionMeta> {
    const byAsset = new Map<VNID, DetectedOutfitRule[]>();
    rules.forEach(r => {
        if (!layerVarMap[r.dependsLayerId]) return;
        const list = byAsset.get(r.targetAssetId) || [];
        list.push(r);
        byAsset.set(r.targetAssetId, list);
    });

    const meta: Record<VNID, UICustomizerOptionMeta> = {};
    byAsset.forEach((assetRules, assetId) => {
        const conditionGroups = assetRules.map(rule => rule.dependsAssetIds.map((value,i):VNCondition => ({variableId:layerVarMap[rule.dependsLayerId],operator:'==',value,...(i?{connector:'or' as const}:{})})));
        if(conditionGroups.length)meta[assetId]={conditionGroups,whenUnmet:'hide'};
    });
    return meta;
}
