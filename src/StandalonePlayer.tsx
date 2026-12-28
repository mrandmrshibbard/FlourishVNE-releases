import React, { useState, useEffect, useRef } from 'react';
import ReactDOM from 'react-dom/client';
import { VNProject } from './types/project';
import LivePreview from './components/LivePreview';
import ErrorBoundary from './components/ErrorBoundary';
import { ProjectProvider } from './contexts/ProjectContext';
import { ToastProvider } from './contexts/ToastContext';
import { useAnyPadButton } from './features/gamepad/useAnyPadButton';
// @ts-ignore - Importing logo as base64
import flourishLogo from '../public/Flourish.png';

interface StandalonePlayerProps {
    project: VNProject;
}

const PlayerCrashScreen: React.FC<{ boot?: VNProject['buildOptions'] }> = ({ boot }) => (
    <div style={{
        width: '100%', height: '100%', display: 'flex', flexDirection: 'column',
        alignItems: 'center', justifyContent: 'center', gap: 18,
        background: '#000', color: '#fff', textAlign: 'center', padding: 24,
        fontFamily: 'system-ui, sans-serif',
    }}>
        <div style={{ fontSize: 40 }}>😵‍💫</div>
        <div style={{ fontSize: 20, fontWeight: 600 }}>{boot?.crashTitle || 'Something went wrong'}</div>
        <p style={{ maxWidth: 460, opacity: 0.75, lineHeight: 1.5, margin: 0 }}>
            {boot?.crashMessage || 'The game ran into a problem and had to stop. Your saved games are safe — reloading will take you back to the title screen, and you can carry on from your last save.'}
        </p>
        <button
            onClick={() => window.location.reload()}
            style={{
                padding: '10px 22px', borderRadius: 8, border: '1px solid rgba(255,255,255,0.25)',
                background: 'rgba(255,255,255,0.1)', color: '#fff', fontSize: 15, cursor: 'pointer',
            }}
        >
            {boot?.crashReloadLabel || 'Reload the game'}
        </button>
    </div>
);

const StandalonePlayer: React.FC<StandalonePlayerProps> = ({ project }) => {
    const [isReady, setIsReady] = useState(false);
    const [showSplash, setShowSplash] = useState(true);
    const [splashFadingOut, setSplashFadingOut] = useState(false);

    useEffect(() => {
        console.log('[Standalone Player] Loaded project:', project.title);
        setIsReady(true);

        const preventContextMenu = (e: MouseEvent) => {
            e.preventDefault();
        };
        document.addEventListener('contextmenu', preventContextMenu);

        return () => {
            document.removeEventListener('contextmenu', preventContextMenu);
        };
    }, [project]);

    const splashLeavingRef = useRef(false);
    const handleSplashClick = () => {
        if (splashLeavingRef.current) return;
        splashLeavingRef.current = true;
        setSplashFadingOut(true);
        setTimeout(() => {
            setShowSplash(false);
        }, 800);
    };

    useEffect(() => {
        if (!isReady || !showSplash) return;
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'Tab' || e.repeat) return; handleSplashClick(); };
        window.addEventListener('keydown', onKey);
        return () => window.removeEventListener('keydown', onKey);
    }, [isReady, showSplash]);
    useAnyPadButton(isReady && showSplash, handleSplashClick);

    if (!isReady) {
        return (
            <div style={{
                width: '100vw',
                height: '100vh',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                background: '#1a1a2e',
                color: '#fff'
            }}>
                <div>{project.buildOptions?.initializingText || 'Initializing game...'}</div>
            </div>
        );
    }

    if (showSplash) {
        return (
            <div
                onClick={handleSplashClick}
                style={{
                    width: '100vw',
                    height: '100vh',
                    display: 'flex',
                    flexDirection: 'column',
                    alignItems: 'center',
                    justifyContent: 'center',
                    background: '#000',
                    cursor: 'pointer',
                    opacity: splashFadingOut ? 0 : 1,
                    transition: 'opacity 0.8s ease-in-out'
                }}
            >
                <div style={{ textAlign: 'center' }}>
                    <p style={{
                        color: '#fff',
                        fontSize: '1.5rem',
                        fontFamily: 'sans-serif',
                        marginBottom: '2rem',
                        letterSpacing: '0.2em',
                        fontWeight: '300',
                        animation: splashFadingOut ? 'none' : 'splashWordmark 1.1s ease-out 0.15s both',
                    }}>
                        MADE USING
                    </p>
                    <div style={{
                        position: 'relative',
                        display: 'inline-block',
                        lineHeight: 0,
                        animation: splashFadingOut ? 'none' : 'splashLogoIn 1s cubic-bezier(0.16, 1.02, 0.3, 1) 0.7s both',
                    }}>
                        <img
                            src={flourishLogo}
                            alt="Flourish"
                            style={{
                                maxWidth: '400px',
                                width: '80vw',
                                height: 'auto',
                                animation: 'splashGlowIn 1.2s ease-out 1.7s both, splashGlow 4s linear 2.9s infinite',
                            }}
                        />
                    </div>
                    <p style={{
                        color: '#888',
                        fontSize: '0.9rem',
                        fontFamily: 'sans-serif',
                        marginTop: '3rem',
                        fontStyle: 'italic',
                        animation: splashFadingOut ? 'none' : 'splashIn 0.9s ease-out 2.4s both',
                    }}>
                        {project.buildOptions?.splashContinueText || 'Click to continue'}
                    </p>
                </div>
                <style>{`
                    @keyframes splashIn {
                        from { opacity: 0; transform: translateY(10px); }
                        to { opacity: 1; transform: translateY(0); }
                    }
                    @keyframes splashWordmark {
                        from { opacity: 0; letter-spacing: 0.6em; }
                        to { opacity: 1; letter-spacing: 0.2em; }
                    }
                    @keyframes splashLogoIn {
                        from { opacity: 0; transform: scale(0.9); }
                        to { opacity: 1; transform: scale(1); }
                    }
                    /* 🔴 ONE hue at a time, cycling — not four stacked at once.
                       drop-shadows chain: each is cast from the RESULT of the previous, so
                       overlapping halos in different colours composite additively and wash out to
                       white, which is exactly what four simultaneous hues did. A single hue that
                       travels the spectrum reads unmistakably as a rainbow and can never
                       desaturate. The two layers are the SAME colour — a tight core and a wide
                       falloff — which is what makes it soft rather than a hard rim.
                       Being drop-shadows, they trace the artwork's silhouette, not its box. */
                    @keyframes splashGlowIn {
                        from {
                            filter:
                                drop-shadow(0 0 0 rgba(255, 80, 180, 0))
                                drop-shadow(0 0 0 rgba(255, 80, 180, 0));
                        }
                        to {
                            filter:
                                drop-shadow(0 0 10px rgba(255, 80, 180, 0.75))
                                drop-shadow(0 0 24px rgba(255, 80, 180, 0.45));
                        }
                    }
                    @keyframes splashGlow {
                        0%, 100% {
                            filter:
                                drop-shadow(0 0 10px rgba(255, 80, 180, 0.75))
                                drop-shadow(0 0 24px rgba(255, 80, 180, 0.45));
                        }
                        20% {
                            filter:
                                drop-shadow(0 0 10px rgba(170, 110, 255, 0.75))
                                drop-shadow(0 0 24px rgba(170, 110, 255, 0.45));
                        }
                        40% {
                            filter:
                                drop-shadow(0 0 10px rgba(90, 170, 255, 0.75))
                                drop-shadow(0 0 24px rgba(90, 170, 255, 0.45));
                        }
                        60% {
                            filter:
                                drop-shadow(0 0 10px rgba(80, 230, 175, 0.75))
                                drop-shadow(0 0 24px rgba(80, 230, 175, 0.45));
                        }
                        80% {
                            filter:
                                drop-shadow(0 0 10px rgba(255, 195, 85, 0.75))
                                drop-shadow(0 0 24px rgba(255, 195, 85, 0.45));
                        }
                    }
                `}</style>
            </div>
        );
    }

    return (
        <div style={{
            width: '100vw',
            height: '100vh',
            background: '#000',
            overflow: 'hidden'
        }}>
            <style>{`
                body {
                    user-select: none;
                    -webkit-user-select: none;
                    -moz-user-select: none;
                    -ms-user-select: none;
                }
                input, textarea, [contenteditable="true"] {
                    user-select: text;
                    -webkit-user-select: text;
                    -moz-user-select: text;
                    -ms-user-select: text;
                }
            `}</style>
            <ToastProvider>
                <ProjectProvider initialProject={project} authoring={false}>
                    <ErrorBoundary fallback={<PlayerCrashScreen boot={project.buildOptions} />}>
                        <LivePreview onClose={() => {}} hideCloseButton={true} autoStartMusic={true} isStandalone={true} />
                    </ErrorBoundary>
                </ProjectProvider>
            </ToastProvider>
        </div>
    );
};

export const GameEngine = {
    mount: (container: HTMLElement, projectData: VNProject) => {
        if (!container) {
            throw new Error('Container element not found');
        }

        if (!projectData) {
            throw new Error('Project data is required');
        }

        const root = ReactDOM.createRoot(container);
        root.render(
            <React.StrictMode>
                <StandalonePlayer project={projectData} />
            </React.StrictMode>
        );
    },

    version: __APP_VERSION__,

    isReady: () => {
        return typeof React !== 'undefined' && typeof ReactDOM !== 'undefined';
    }
};

if (typeof window !== 'undefined') {
    (window as any).GameEngine = GameEngine;
}

export default StandalonePlayer;
