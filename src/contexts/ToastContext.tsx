import React, { createContext, useContext, useState, useCallback, useRef, useEffect, useMemo } from 'react';

export type ToastType = 'success' | 'error' | 'warning' | 'info';

export interface Toast {
    id: string;
    message: string;
    type: ToastType;
    duration?: number;
    action?: {
        label: string;
        onClick: () => void;
    };
}

export const readingTime = (message: string, type: ToastType): number => {
    const base = Math.min(12000, Math.max(3000, message.length * 65));
    return type === 'error' || type === 'warning' ? Math.min(12000, Math.max(5000, base)) : base;
};

interface ToastContextValue {
    addToast: (message: string, type?: ToastType, options?: { duration?: number; action?: Toast['action'] }) => string;
    updateToast: (id: string, message: string) => void;
    removeToast: (id: string) => void;
    success: (message: string, options?: { duration?: number; action?: Toast['action'] }) => string;
    error: (message: string, options?: { duration?: number; action?: Toast['action'] }) => string;
    warning: (message: string, options?: { duration?: number; action?: Toast['action'] }) => string;
    info: (message: string, options?: { duration?: number; action?: Toast['action'] }) => string;
}

const ToastContext = createContext<ToastContextValue | null>(null);

export const useToast = () => {
    const context = useContext(ToastContext);
    if (!context) {
        throw new Error('useToast must be used within a ToastProvider');
    }
    return context;
};

const CheckIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
    </svg>
);

const ErrorIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
);

const WarningIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z" />
    </svg>
);

const InfoIcon = () => (
    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M13 16h-1v-4h-1m1-4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
    </svg>
);

const CloseIcon = () => (
    <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
    </svg>
);

const TOAST_STYLES: Record<ToastType, { bg: string; border: string; icon: string; iconComponent: React.FC }> = {
    success: {
        bg: 'bg-emerald-900/95',
        border: 'border-emerald-500',
        icon: 'text-emerald-400',
        iconComponent: CheckIcon,
    },
    error: {
        bg: 'bg-red-900/95',
        border: 'border-red-500',
        icon: 'text-red-400',
        iconComponent: ErrorIcon,
    },
    warning: {
        bg: 'bg-amber-900/95',
        border: 'border-amber-500',
        icon: 'text-amber-400',
        iconComponent: WarningIcon,
    },
    info: {
        bg: 'bg-sky-900/95',
        border: 'border-sky-500',
        icon: 'text-sky-400',
        iconComponent: InfoIcon,
    },
};

const ToastItem: React.FC<{ toast: Toast; onRemove: (id: string) => void }> = ({ toast, onRemove }) => {
    const [isExiting, setIsExiting] = useState(false);
    const style = TOAST_STYLES[toast.type];
    const IconComponent = style.iconComponent;

    const handleRemove = useCallback(() => {
        setIsExiting(true);
        setTimeout(() => onRemove(toast.id), 200);
    }, [toast.id, onRemove]);

    useEffect(() => {
        if (toast.duration !== 0) {
            const timer = setTimeout(handleRemove, toast.duration || readingTime(toast.message, toast.type));
            return () => clearTimeout(timer);
        }
    }, [toast.duration, toast.message, toast.type, handleRemove]);

    return (
        <div
            className={`
                flex items-start gap-3 px-4 py-3 rounded-lg border shadow-lg backdrop-blur-sm
                ${style.bg} ${style.border}
                transform transition-all duration-200 ease-out
                ${isExiting ? 'opacity-0 translate-x-4' : 'opacity-100 translate-x-0'}
            `}
            role="alert"
        >
            <span className={`flex-shrink-0 ${style.icon}`}>
                <IconComponent />
            </span>
            <div className="flex-1 min-w-0">
                <p className="text-sm text-white">{toast.message}</p>
                {toast.action && (
                    <button
                        onClick={() => {
                            toast.action?.onClick();
                            handleRemove();
                        }}
                        className="mt-1 text-xs font-medium text-sky-300 hover:text-sky-200 underline"
                    >
                        {toast.action.label}
                    </button>
                )}
            </div>
            <button
                onClick={handleRemove}
                className="flex-shrink-0 text-slate-400 hover:text-white transition-colors"
                aria-label="Dismiss"
            >
                <CloseIcon />
            </button>
        </div>
    );
};

export const windowIsOpen = (): boolean => Array.from(document.querySelectorAll<HTMLElement>('.fixed.inset-0, [aria-modal="true"], [data-editor-modal]')).some(el => {
    if (el.hidden || el.closest('.flourish-toasts')) return false;
    const style = getComputedStyle(el);
    if (style.display === 'none' || style.visibility === 'hidden' || style.pointerEvents === 'none') return false;
    return el.matches('[aria-modal="true"], [data-editor-modal]') || (Number.parseInt(style.zIndex, 10) || 0) >= 40;
});

export const ToastProvider: React.FC<{ children: React.ReactNode; stepAside?: boolean }> = ({ children, stepAside = false }) => {
    const [toasts, setToasts] = useState<Toast[]>([]);
    const toastIdRef = useRef(0);
    const toastsRef = useRef<Toast[]>([]);
    toastsRef.current = toasts;
    const lasting = toasts.some(toast => toast.duration === 0);
    const [aside, setAside] = useState(false);
    useEffect(() => {
        if (!stepAside || !lasting) { setAside(false); return; }
        const look = () => setAside(windowIsOpen());
        look();
        const timer = window.setInterval(look, 400);
        return () => window.clearInterval(timer);
    }, [stepAside, lasting]);

    const removeToast = useCallback((id: string) => {
        toastsRef.current = toastsRef.current.filter((t) => t.id !== id);
        setToasts((prev) => prev.filter((t) => t.id !== id));
    }, []);

    const updateToast = useCallback((id: string, message: string) => {
        setToasts((prev) => prev.some((t) => t.id === id && t.message !== message) ? prev.map((t) => t.id === id ? { ...t, message } : t) : prev);
    }, []);

    const addToast = useCallback(
        (message: string, type: ToastType = 'info', options?: { duration?: number; action?: Toast['action'] }) => {
            const same = options?.duration === 0 ? toastsRef.current.find(t => t.duration === 0 && t.type === type && t.message === message) : undefined;
            if (same) return same.id;
            const id = `toast-${++toastIdRef.current}`;
            const newToast: Toast = {
                id,
                message,
                type,
                duration: options?.duration,
                action: options?.action,
            };
            setToasts((prev) => [...prev, newToast]);
            toastsRef.current = [...toastsRef.current, newToast];
            return id;
        },
        []
    );

    const success = useCallback(
        (message: string, options?: { duration?: number; action?: Toast['action'] }) => addToast(message, 'success', options),
        [addToast]
    );

    const error = useCallback(
        (message: string, options?: { duration?: number; action?: Toast['action'] }) => addToast(message, 'error', { duration: 5000, ...options }),
        [addToast]
    );

    const warning = useCallback(
        (message: string, options?: { duration?: number; action?: Toast['action'] }) => addToast(message, 'warning', { duration: 4000, ...options }),
        [addToast]
    );

    const info = useCallback(
        (message: string, options?: { duration?: number; action?: Toast['action'] }) => addToast(message, 'info', options),
        [addToast]
    );

    const value = useMemo(() => ({ addToast, updateToast, removeToast, success, error, warning, info }), [addToast, updateToast, removeToast, success, error, warning, info]);

    return (
        <ToastContext.Provider value={value}>
            {children}
            <div
                className="flourish-toasts fixed bottom-4 right-4 z-[9999] flex flex-col gap-2 max-w-sm w-full pointer-events-none"
                aria-live="polite"
                aria-label="Notifications"
            >
                {toasts.map((toast) => (
                    <div key={toast.id} className={aside && toast.duration === 0 ? 'hidden' : 'pointer-events-auto'} data-lasting={toast.duration === 0 ? '' : undefined}>
                        <ToastItem toast={toast} onRemove={removeToast} />
                    </div>
                ))}
            </div>
        </ToastContext.Provider>
    );
};

export default ToastContext;
