import React, { useEffect, useMemo, useRef, useState } from 'react';
import { VNQuizStage } from '../../../types/miniGames';
import { MiniGameRenderCtx } from './types';
import { useGameTimers } from './gameTimers';
import { PlayerInputContext } from '../../../features/player-controls/InputContext';
import UnfinishedStage from './UnfinishedStage';
import { pickSome, shuffled } from './random';

export const QuizGameSurface: React.FC<{ ctx: MiniGameRenderCtx }> = ({ ctx }) => {
    const stage = ctx.stage as VNQuizStage;
    const questions = useMemo(() => {
        let qs = (stage.questions || []).filter(q => q.answers?.some(a => a.correct));
        qs = stage.questionCount ? pickSome(qs, stage.questionCount) : qs;
        if (stage.shuffleQuestions) qs = shuffled(qs);
        return qs.map(q => ({ ...q, answers: stage.shuffleAnswers ? shuffled(q.answers) : q.answers }));
    }, [stage.id]);
    const [qi, setQi] = useState(0);
    const [picked, setPicked] = useState<string | null>(null);
    const busyRef = useRef(false);
    const { later } = useGameTimers();

    const q = questions[qi];
    const next = () => { if (qi + 1 >= questions.length) ctx.reportWin(); else { setQi(qi + 1); setPicked(null); busyRef.current = false; } };
    const answer = (id: string) => {
        if (busyRef.current || ctx.paused || !q) return;
        const a = q.answers.find(x => x.id === id);
        if (!a) return;
        busyRef.current = true;
        setPicked(id);
        ctx.playInteractSound();
        if (qi + 1 >= questions.length && (a.correct || stage.wrongMovesOn)) ctx.stopClock();
        if (a.correct) { ctx.reportHit(); ctx.reportProgress?.((qi + 1) / questions.length); later(next, 700); }
        else { ctx.reportMistake(); later(() => { if (stage.wrongMovesOn) next(); else { setPicked(null); busyRef.current = false; } }, 700); }
    };
    const answerRef = useRef(answer);
    answerRef.current = answer;
    const qRef = useRef(q);
    qRef.current = q;
    const playerInput = React.useContext(PlayerInputContext);
    useEffect(() => {
        const handler = (e: KeyboardEvent) => {
            const n = Number(e.key);
            const list = qRef.current?.answers || [];
            if (!Number.isInteger(n) || n < 1 || n > list.length) return;
            e.preventDefault(); e.stopPropagation();
            answerRef.current(list[n - 1].id);
        };
        return playerInput?.register('qte', handler);
    }, [stage.id]);

    if (!questions.length) return <UnfinishedStage ctx={ctx} glyph="❓" issue={(stage.questions || []).length ? 'noAnswer' : 'noQuestions'} />;
    const imgUrl = q.imageId ? ctx.assetResolver(q.imageId, 'image') : null;
    return (
        <div style={{ position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', gap: 16, padding: 16, userSelect: 'none' }}>
            <div style={{ color: 'rgba(255,255,255,0.7)', fontSize: 13 }}>{qi + 1} / {questions.length}</div>
            {imgUrl && <img src={imgUrl} alt="" draggable={false} style={{ maxWidth: '60%', maxHeight: '30%', objectFit: 'contain', borderRadius: 8 }} />}
            <div data-quiz-question style={{ color: '#fff', fontSize: 24, fontWeight: 700, textAlign: 'center', textShadow: '0 1px 4px rgba(0,0,0,0.8)', maxWidth: '90%' }}>{q.text}</div>
            <div style={{ display: 'grid', gridTemplateColumns: q.answers.length > 2 ? 'repeat(2, minmax(0, 1fr))' : '1fr', gap: 10, width: 'min(560px, 90%)' }}>
                {q.answers.map(a => {
                    const shown = picked === a.id;
                    const bg = shown ? (a.correct ? 'rgba(16,185,129,0.8)' : 'rgba(239,68,68,0.8)') : (stage.answerColor || 'rgba(15,23,42,0.85)');
                    return (
                        <button key={a.id} type="button" onClick={() => answer(a.id)}
                            style={{ padding: '12px 14px', borderRadius: 10, border: '2px solid rgba(255,255,255,0.5)', background: bg, color: '#fff', fontSize: 17, fontWeight: 600, cursor: 'pointer', textAlign: 'center', touchAction: 'manipulation' }}>
                            {a.text}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};

export default QuizGameSurface;
