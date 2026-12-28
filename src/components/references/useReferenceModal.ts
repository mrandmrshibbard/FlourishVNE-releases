import { useModalFocus } from '../ui/useModalFocus';
export function useReferenceModal(onCancel: () => void) {
    return useModalFocus(true, onCancel);
}
