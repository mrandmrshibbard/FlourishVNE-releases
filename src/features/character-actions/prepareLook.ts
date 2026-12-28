import type { VNID } from '../../types';
import type { VNProject } from '../../types/project';
import type { VNCharacter, VNCharacterExpression, VNCharacterLayer } from '../character/types';
import type { StageCharacterState } from '../../components/live-preview/types/gameState';
import { resolvePoseId } from '../character/poseArt';
import { buildCharacterMedia } from './media';
import { expressionForPose } from '../character/poseVersions';
import { poseFallbackExpression } from './poseExpressionFallback';
import { unmentionedPick } from '../character/baseLayer';

export function prepareResolvedCharacterLook(
  charData: VNCharacter, exprData: VNCharacterExpression,
  project: Pick<VNProject, 'variables'>, variables: Record<string, unknown>,
  options: { poseId?: VNID; layerOverrides?: Record<VNID, VNID | null> },
  existingChar?: Pick<StageCharacterState, 'layerVariableBindings' | 'layerSelections'>,
  wrap: (url: string) => string = url => url,
) {
  const poseId = resolvePoseId(charData, options.poseId || charData.startPoseId);
  if (exprData.id) exprData = expressionForPose(charData, exprData.id, poseId) ?? exprData;
  const finalBindings: Record<VNID, VNID> = {};
  
  Object.values(charData.layers).forEach((layer: VNCharacterLayer) => {
    if (layer.outfitVariableId) {
      if (project.variables[layer.outfitVariableId]?.type === "string") finalBindings[layer.id] = layer.outfitVariableId;
      return;
    }
    if (layer.outfitVariableId === null) return;
    let boundVarId: VNID | null = null;
    
    const existingVarId = existingChar?.layerVariableBindings?.[layer.id];
    if (existingVarId) {
      const existingValue = String(variables[existingVarId] || '');
      if (existingValue && existingValue in layer.assets) {
        boundVarId = existingVarId;

      }
    }
    
    if (!boundVarId) {
      const matchingVars = Object.entries(project.variables).filter(([varId, v]: [string, any]) => {
        if (v.type !== 'string') return false;
        const varValue = String(variables[varId] || '');
        if (!varValue) return false;
        return varValue in layer.assets;
      });
      
      const matchingVar = matchingVars[matchingVars.length - 1];
      
      if (matchingVar) {
        const [varId] = matchingVar;
        boundVarId = varId;

      }
    }
    
    if (boundVarId) {
      finalBindings[layer.id] = boundVarId;
    }
  });

  const lookFor = (exprData: VNCharacterExpression) => {
  const layerSelections: Record<VNID, VNID | null> = {};
  Object.values(charData.layers).forEach((layer: VNCharacterLayer) => {
    if (options.layerOverrides && Object.prototype.hasOwnProperty.call(options.layerOverrides, layer.id)) {
      layerSelections[layer.id] = options.layerOverrides[layer.id] || null;
      return;
    }
    const variableId = finalBindings[layer.id];
    if (variableId && variables[variableId] !== undefined) {
      const varValue = variables[variableId];
      const variable = project.variables[variableId];
      if (variable?.type === 'number') {
        const index = Number(varValue) || 0;
        layerSelections[layer.id] = ((Object.values(layer.assets)[index] as any)?.id) ?? null;
      } else {
        const assetId = String(varValue);
        layerSelections[layer.id] = (assetId && layer.assets[assetId]) ? assetId : null;
      }
    } else if (Object.prototype.hasOwnProperty.call(exprData.layerConfiguration, layer.id)) {
      layerSelections[layer.id] = exprData.layerConfiguration[layer.id] ?? null;
    } else if (existingChar?.layerSelections && Object.prototype.hasOwnProperty.call(existingChar.layerSelections, layer.id)) {
      layerSelections[layer.id] = existingChar.layerSelections[layer.id];
    } else {
      layerSelections[layer.id] = unmentionedPick(layer);
    }
  });

  return { layerVariableBindings: finalBindings, layerSelections, poseId, ...buildCharacterMedia(charData, layerSelections, wrap, poseId) };
  };
  const look = lookFor(exprData);
  const fallback = exprData.id ? poseFallbackExpression(charData, poseId, exprData, look.layerSelections, candidate => lookFor(candidate).layerSelections) : undefined;
  if (fallback) return { ...lookFor(fallback.expression), fallbackExpressionId: fallback.expression.id as VNID };
  return look as typeof look & { fallbackExpressionId?: VNID };

}
