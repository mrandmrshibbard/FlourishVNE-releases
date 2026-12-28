import React, { useState, useEffect, useLayoutEffect, useCallback } from 'react';
import { useTranslation } from 'react-i18next';
import { useModalFocus } from './ui/useModalFocus';

interface GuidedTourProps {
    isActive: boolean;
    onComplete: () => void;
}

interface TourStep {
    title: string;
    description: string;
    target?: string;
}

const STORAGE_KEY = 'flourish:tourCompleted';
const CARD_W = 360;
const CARD_H = 300;
const GAP = 16;
const PAD = 6;

export function tourCardPosition(target: { left: number; top: number; right: number; bottom: number } | null, vw: number, vh: number): { left: number; top: number } | null {
    if (!target) return null;
    const clampX = (x: number) => Math.max(GAP, Math.min(x, vw - CARD_W - GAP));
    const clampY = (y: number) => Math.max(GAP, Math.min(y, vh - CARD_H - GAP));
    const midY = (target.top + target.bottom) / 2 - CARD_H / 2, midX = (target.left + target.right) / 2 - CARD_W / 2;
    if (target.right + GAP + CARD_W <= vw - GAP) return { left: target.right + GAP, top: clampY(midY) };
    if (target.left - GAP - CARD_W >= GAP) return { left: target.left - GAP - CARD_W, top: clampY(midY) };
    if (target.bottom + GAP + CARD_H <= vh - GAP) return { left: clampX(midX), top: target.bottom + GAP };
    if (target.top - GAP - CARD_H >= GAP) return { left: clampX(midX), top: target.top - GAP - CARD_H };
    return null;
}

const GuidedTour: React.FC<GuidedTourProps> = ({ isActive, onComplete }) => {
    const { t } = useTranslation('components');

    const TOUR_STEPS: TourStep[] = [
        { title: t('guidedTour.steps.sceneEditorTitle'), description: t('guidedTour.steps.sceneEditorDesc'), target: '[data-workspace-commands]' },
        { title: t('guidedTour.steps.livePreviewTitle'), description: t('guidedTour.steps.livePreviewDesc'), target: '[data-workspace-stage]' },
        { title: t('guidedTour.steps.assetsTitle'), description: t('guidedTour.steps.assetsDesc'), target: '[data-editor-navigation]' },
        { title: t('guidedTour.steps.commandPaletteTitle'), description: t('guidedTour.steps.commandPaletteDesc'), target: '[data-tour="command-palette"]' },
        { title: t('guidedTour.steps.gameSettingsTitle'), description: t('guidedTour.steps.gameSettingsDesc'), target: '[data-tour-tab="settings"]' },
        { title: t('guidedTour.steps.buildTitle'), description: t('guidedTour.steps.buildDesc'), target: '[data-tour="build"]' },
        { title: t('guidedTour.steps.readyTitle'), description: t('guidedTour.steps.readyDesc') },
    ];

    const [currentStep, setCurrentStep] = useState(0);
    const [isVisible, setIsVisible] = useState(false);
    const [isFading, setIsFading] = useState(false);
    const [targetRect, setTargetRect] = useState<{ left: number; top: number; right: number; bottom: number; width: number; height: number } | null>(null);
    const [viewport, setViewport] = useState({ w: typeof window !== 'undefined' ? window.innerWidth : 1280, h: typeof window !== 'undefined' ? window.innerHeight : 800 });

    useEffect(() => {
        if (isActive) {
            setCurrentStep(0);
            requestAnimationFrame(() => setIsVisible(true));
        } else {
            setIsVisible(false);
        }
    }, [isActive]);

    const target = TOUR_STEPS[currentStep]?.target;
    useLayoutEffect(() => {
        if (!isActive || !isVisible) return;
        const measure = () => {
            setViewport({ w: window.innerWidth, h: window.innerHeight });
            const el = target ? document.querySelector(target) : null;
            const r = el?.getBoundingClientRect();
            setTargetRect(r && r.width > 0 && r.height > 0 ? { left: r.left, top: r.top, right: r.right, bottom: r.bottom, width: r.width, height: r.height } : null);
        };
        measure();
        window.addEventListener('resize', measure);
        return () => window.removeEventListener('resize', measure);
    }, [target, isActive, isVisible]);

    const completeTour = useCallback(() => {
        setIsFading(true);
        try {
            localStorage.setItem(STORAGE_KEY, 'true');
        } catch {}
        setTimeout(() => {
            setIsVisible(false);
            setIsFading(false);
            onComplete();
        }, 300);
    }, [onComplete]);

    const lastStep = TOUR_STEPS.length - 1;
    const handleNext = useCallback(() => {
        if (isFading) return;
        if (currentStep < lastStep) {
            setIsFading(true);
            setTimeout(() => {
                setCurrentStep(Math.min(currentStep + 1, lastStep));
                setIsFading(false);
            }, 200);
        } else {
            completeTour();
        }
    }, [currentStep, lastStep, isFading, completeTour]);

    const handleSkip = useCallback(() => {
        completeTour();
    }, [completeTour]);

    const dialogRef = useModalFocus(isActive && isVisible, handleSkip);
    const titleId = React.useId();

    if (!isActive || !isVisible) return null;

    const step = TOUR_STEPS[currentStep];
    const isLastStep = currentStep === TOUR_STEPS.length - 1;
    const placed = tourCardPosition(targetRect, viewport.w, viewport.h);
    const cardPosition: React.CSSProperties = placed
        ? { left: placed.left, top: placed.top, transform: isFading ? 'scale(0.95)' : 'scale(1)' }
        : { top: '50%', left: '50%', transform: isFading ? 'translate(-50%, -50%) scale(0.95)' : 'translate(-50%, -50%) scale(1)' };

    return (
        <div
            style={{
                position: 'fixed',
                inset: 0,
                zIndex: 9999,
                backgroundColor: targetRect ? 'transparent' : 'rgba(0,0,0,0.6)',
                transition: 'opacity 0.3s ease',
                opacity: isFading ? 0 : 1,
            }}
        >
            {targetRect && (
                <div
                    data-tour-spotlight
                    aria-hidden="true"
                    style={{
                        position: 'absolute',
                        left: targetRect.left - PAD,
                        top: targetRect.top - PAD,
                        width: targetRect.width + PAD * 2,
                        height: targetRect.height + PAD * 2,
                        borderRadius: 12,
                        border: '2px solid var(--accent-cyan, #7effff)',
                        boxShadow: '0 0 0 9999px rgba(0,0,0,0.6), 0 0 24px rgba(126,255,255,0.35)',
                        transition: 'left 0.25s ease, top 0.25s ease, width 0.25s ease, height 0.25s ease',
                        pointerEvents: 'none',
                    }}
                />
            )}
            <div data-editor-tour ref={dialogRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
                style={{
                    position: 'absolute',
                    ...cardPosition,
                    width: CARD_W,
                    maxWidth: 'calc(100vw - 32px)',
                    background: 'var(--bg-secondary, #1e1b2e)',
                    border: '1px solid var(--accent-pink, #ff7eb3)',
                    borderRadius: 12,
                    padding: '24px',
                    boxShadow: '0 8px 32px rgba(0,0,0,0.5), 0 0 20px rgba(255,126,179,0.15)',
                    transition: 'opacity 0.2s ease, transform 0.2s ease, left 0.25s ease, top 0.25s ease',
                    opacity: isFading ? 0 : 1,
                }}
            >
                <div
                    style={{
                        fontSize: 11,
                        fontWeight: 600,
                        color: 'var(--accent-cyan, #7effff)',
                        textTransform: 'uppercase',
                        letterSpacing: '0.08em',
                        marginBottom: 8,
                    }}
                >
                    {t('guidedTour.stepCounter', { current: currentStep + 1, total: TOUR_STEPS.length })}
                </div>

                <h3 id={titleId} tabIndex={-1} data-modal-initial-focus
                    style={{
                        margin: '0 0 8px 0',
                        fontSize: 20,
                        fontWeight: 700,
                        color: 'var(--text-primary, #f1f5f9)',
                        background: 'linear-gradient(135deg, var(--accent-pink, #ff7eb3), var(--accent-cyan, #7effff))',
                        WebkitBackgroundClip: 'text',
                        WebkitTextFillColor: 'transparent',
                    }}
                >
                    {step.title}
                </h3>

                <p
                    style={{
                        margin: '0 0 20px 0',
                        fontSize: 14,
                        lineHeight: 1.6,
                        color: 'var(--text-secondary, #94a3b8)',
                    }}
                >
                    {step.description}
                </p>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 12 }}>
                    <button
                        onClick={handleSkip}
                        style={{
                            background: 'none',
                            border: 'none',
                            color: 'var(--text-secondary, #94a3b8)',
                            fontSize: 13,
                            cursor: 'pointer',
                            padding: '6px 12px',
                            borderRadius: 6,
                            transition: 'color 0.2s, background 0.2s',
                        }}
                        onMouseEnter={e => {
                            e.currentTarget.style.color = 'var(--text-primary, #f1f5f9)';
                            e.currentTarget.style.background = 'rgba(255,255,255,0.05)';
                        }}
                        onMouseLeave={e => {
                            e.currentTarget.style.color = 'var(--text-secondary, #94a3b8)';
                            e.currentTarget.style.background = 'none';
                        }}
                    >
                        {t('guidedTour.skip')}
                    </button>

                    <button
                        onClick={handleNext}
                        style={{
                            background: 'linear-gradient(135deg, var(--accent-pink, #ff7eb3), var(--accent-cyan, #7effff))',
                            border: 'none',
                            color: '#0a0612',
                            fontSize: 14,
                            fontWeight: 700,
                            cursor: 'pointer',
                            padding: '8px 24px',
                            borderRadius: 8,
                            transition: 'transform 0.15s, box-shadow 0.15s',
                            boxShadow: '0 2px 12px rgba(255,126,179,0.3)',
                        }}
                        onMouseEnter={e => {
                            e.currentTarget.style.transform = 'scale(1.05)';
                            e.currentTarget.style.boxShadow = '0 4px 20px rgba(255,126,179,0.5)';
                        }}
                        onMouseLeave={e => {
                            e.currentTarget.style.transform = 'scale(1)';
                            e.currentTarget.style.boxShadow = '0 2px 12px rgba(255,126,179,0.3)';
                        }}
                    >
                        {isLastStep ? t('guidedTour.getStarted') : t('guidedTour.next')}
                    </button>
                </div>

                <div style={{ display: 'flex', justifyContent: 'center', gap: 6, marginTop: 16 }}>
                    {TOUR_STEPS.map((_, i) => (
                        <div
                            key={i}
                            style={{
                                width: i === currentStep ? 20 : 8,
                                height: 8,
                                borderRadius: 4,
                                background: i === currentStep
                                    ? 'linear-gradient(135deg, var(--accent-pink, #ff7eb3), var(--accent-cyan, #7effff))'
                                    : 'rgba(255,255,255,0.15)',
                                transition: 'all 0.3s ease',
                            }}
                        />
                    ))}
                </div>
            </div>
        </div>
    );
};

export default GuidedTour;
