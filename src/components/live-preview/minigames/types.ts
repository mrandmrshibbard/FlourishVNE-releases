import { VNID } from '../../../types';
import { VNProject } from '../../../types/project';
import { VNMiniGameConfig, VNMiniGameStage, VNMiniGameMessage } from '../../../types/miniGames';

export interface FeedbackPos { x: number; y: number; }

export interface MiniGameRenderCtx {
    stage: VNMiniGameStage;
    game: VNMiniGameConfig;
    project: VNProject;
    variables: Record<VNID, string | number | boolean>;
    assetResolver: (id: VNID | null, type: 'audio' | 'video' | 'image') => string | null;
    playInteractSound: () => void;
    playSound: (id: import('../../../types').VNID | null) => void;
    reportWin: () => void;
    stopClock: () => void;
    reportMistake: (expressionOverrideId?: VNID | null, feedbackOverride?: VNMiniGameMessage | null, pos?: FeedbackPos) => void;
    reportHit: (expressionOverrideId?: VNID | null, feedbackOverride?: VNMiniGameMessage | null, pos?: FeedbackPos) => void;
    setBackground: (imageId: import('../../../types').VNID | null) => void;
    reportFail: () => void;
    reportProgress?: (fraction: number) => void;
    reportColors?: (slots: Record<string, string>) => void;
    isEditorPreview?: boolean;
    inEditor?: boolean;
    paused?: boolean;
    runActions?: (actions?: import('../../../types/shared').VNUIAction[] | null) => void;
}

export interface MiniGameDef {
    label: string;
    pad: 'arrows' | 'buttons' | 'pointer';
    Surface: (props: { ctx: MiniGameRenderCtx }) => any;
}
