import React from 'react';
import { createPortal } from 'react-dom';
import { useModalFocus } from './useModalFocus';
import { useTranslation } from 'react-i18next';

interface InfoModalProps {
    isOpen: boolean;
    onClose: () => void;
    title: string;
    children: React.ReactNode;
    closeLabel?: string;
}

const InfoModal: React.FC<InfoModalProps> = ({
    isOpen,
    onClose,
    title,
    children,
    closeLabel
}) => {
    const { t } = useTranslation('common');
    const titleId = React.useId();
    const modalRef = useModalFocus(isOpen, onClose);
    if (!isOpen) return null;

    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    return createPortal(
        <div 
            className="fixed inset-0 z-[50000] flex items-center justify-center bg-black/75 backdrop-blur-sm" 
            onClick={handleBackdropClick}
            style={{ animation: 'fade-in 0.2s ease-out' }}
        >
            <div ref={modalRef} role="dialog" aria-modal="true" aria-labelledby={titleId} tabIndex={-1}
                className="bg-gradient-to-b from-[var(--bg-tertiary)] to-[var(--bg-secondary)] text-[var(--text-primary)] rounded-xl shadow-2xl w-full max-w-md p-4 m-2 flex flex-col min-h-0 border border-[var(--border-default)]"
                style={{ 
                    maxHeight: 'calc(100dvh - 16px)',
                    animation: 'modal-enter 0.3s cubic-bezier(0.4, 0, 0.2, 1)',
                    boxShadow: '0 12px 40px rgba(0,0,0,0.4), 0 0 60px rgba(168, 85, 247, 0.1)'
                }}
            >
                <h2 id={titleId} className="text-lg font-semibold mb-4 text-[var(--text-primary)]">{title}</h2>
                <div className="text-[var(--text-secondary)] mb-4 overflow-y-auto min-h-0 whitespace-pre-wrap text-sm">
                    {children}
                </div>
                <div className="flex flex-wrap shrink-0 justify-end">
                    <button 
                        onClick={onClose} 
                        className="px-4 py-2 rounded-lg bg-gradient-to-r from-[var(--accent-purple)] to-[var(--accent-blue)] hover:shadow-lg hover:shadow-[var(--accent-purple)]/20 transition-all text-white font-medium"
                    >
                        {closeLabel || t('close')}
                    </button>
                </div>
            </div>
        </div>, document.body
    );
};

export default InfoModal;
