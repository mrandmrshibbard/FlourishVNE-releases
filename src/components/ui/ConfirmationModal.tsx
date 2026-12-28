import React from 'react';
import { useModalFocus } from './useModalFocus';
import { createPortal } from 'react-dom';
import { useTranslation } from 'react-i18next';

const ConfirmationModal: React.FC<{
    isOpen: boolean;
    onClose: () => void;
    onConfirm: () => void;
    title: string;
    children: React.ReactNode;
    confirmLabel?: string;
}> = ({ isOpen, onClose, onConfirm, title, children, confirmLabel }) => {
    const { t } = useTranslation(['components', 'common']);
    const titleId = React.useId();
    const modalRef = useModalFocus(isOpen, onClose);
    if (!isOpen) return null;

    const handleBackdropClick = (e: React.MouseEvent) => {
        if (e.target === e.currentTarget) {
            onClose();
        }
    };

    const modalContent = (
        <div 
            className="fixed inset-0 z-[50000] flex items-center justify-center bg-black/75 backdrop-blur-sm animate-fadeIn" 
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
                <div className="text-[var(--text-secondary)] mb-4 overflow-y-auto min-h-0 text-sm">
                    {children}
                </div>
                <div className="flex flex-wrap shrink-0 justify-end gap-3">
                    <button 
                        onClick={onClose} data-modal-initial-focus 
                        className="px-4 py-2 rounded-lg bg-[var(--bg-primary)] hover:bg-[var(--bg-elevated)] border border-[var(--border-subtle)] hover:border-[var(--border-default)] transition-all font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                    >
                        {t('common:cancel')}
                    </button>
                    <button
                        onClick={onConfirm}
                        className="px-4 py-2 rounded-lg bg-gradient-to-r from-[var(--accent-pink)] to-[var(--accent-purple)] hover:shadow-lg hover:shadow-[var(--accent-pink)]/20 transition-all text-white font-medium"
                    >
                        {confirmLabel || t('confirmationModal.confirmDelete')}
                    </button>
                </div>
            </div>
        </div>
    );

    return createPortal(modalContent, document.body);
};

export default ConfirmationModal;
