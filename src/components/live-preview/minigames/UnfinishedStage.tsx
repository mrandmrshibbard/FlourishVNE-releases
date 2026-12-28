import React, { useEffect, useRef } from 'react';
import { MiniGameRenderCtx } from './types';
import { StageIssue, issueText, authorText } from './stageIssues';

export const UnfinishedStage: React.FC<{ ctx: MiniGameRenderCtx; glyph: string; issue: StageIssue }> = ({ ctx, glyph, issue }) => {
    const skip = !ctx.inEditor;
    const doneRef = useRef(false);
    useEffect(() => {
        if (!skip || doneRef.current || ctx.paused) return;
        doneRef.current = true;
        ctx.reportWin();
    }, [skip, ctx.paused]);
    if (skip) return null;
    return (
        <button data-vn-pad-now onClick={() => ctx.reportWin()} style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, width: '100%', height: '100%', background: 'transparent', border: 'none', cursor: 'pointer', display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 8, color: 'rgba(255,255,255,0.85)', fontSize: 15, padding: 16, textAlign: 'center' }}>
            <span style={{ fontSize: 32 }}>{glyph}</span>
            <span>{issueText(issue)} {authorText('miniGames.issue.finishInTab', 'Finish this stage in the Mini Games tab.')}</span>
            <span style={{ fontSize: 12, opacity: 0.7 }}>{authorText('miniGames.issue.tapToContinue', 'Tap to continue')}</span>
        </button>
    );
};

export default UnfinishedStage;
