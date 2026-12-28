import type { VNConfirmVariantStyle } from '../features/ui/types';
export const CONFIRM_STYLE_KEYS: (keyof VNConfirmVariantStyle)[] = ['backgroundColor','backgroundOpacity','borderRadius','overlayColor','overlayImage','overlayImageSizeMode','overlayBlur','titleFont','messageFont','buttonFont','confirmButtonColor','cancelButtonColor','backgroundImage','backgroundSizeMode','backgroundSlice','borderImage','borderPadding','dialogWidth','dialogWidthPct','dialogHeightPct','dialogPadding','confirmButtonImage','cancelButtonImage','confirmHoverImage','cancelHoverImage','confirmHoverColor','cancelHoverColor','buttonPadding','buttonBorderRadius','buttonSizeMode','buttonSlice','frame','buttonFrame','buttonHoverTextColor','independentLayout','boxRect','confirmRect','cancelRect'];
export function resetConfirmStyleField<T extends Record<string,unknown>>(style:T,key:keyof VNConfirmVariantStyle):T {
    const next={...style};delete next[key];return next;
}
