import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNBackground, VNImage, VNAudio, VNVideo } from '../types';
import { VNCharacter } from '../../character/types';
import { VNCommand, CommandType, ShowImageCommand } from '../../scene/types';

export type AssetType = 'characters' | 'backgrounds' | 'images' | 'audio' | 'videos';

export type AssetAction =
    | { type: 'ADD_ASSET'; payload: { assetType: AssetType; asset: VNCharacter | VNBackground | VNAudio | VNVideo | VNImage } }
    | { type: 'UPDATE_ASSET', payload: { assetType: AssetType, assetId: VNID, updates: Partial<VNBackground | VNImage | VNAudio | VNVideo> } }
    | { type: 'DELETE_ASSET'; payload: { assetType: AssetType; assetId: VNID } };

export const assetReducer = (state: VNProject, action: AssetAction): VNProject => {
  switch (action.type) {
    case 'ADD_ASSET': {
        const { assetType, asset } = action.payload;
        return {
            ...state,
            [assetType]: {
                ...state[assetType],
                [asset.id]: asset,
            },
        };
    }

    case 'UPDATE_ASSET': {
        const { assetType, assetId, updates } = action.payload;
        const asset = state[assetType][assetId];
        if (!asset) return state;

        return {
            ...state,
            [assetType]: {
                ...state[assetType],
                [assetId]: { ...asset, ...updates }
            }
        };
    }

    case 'DELETE_ASSET': {
      const {assetType,assetId}=action.payload;
      if(!state[assetType]?.[assetId])return state;
      const remaining={...state[assetType]};delete remaining[assetId];
      return {...state,[assetType]:remaining};
    }
    default:
      return state;
  }
};
