import { createContext } from 'react';
import type { VNUIAction } from '../../../types/shared';
export const ScreenActionTargetsContext = createContext<Map<string, (action: VNUIAction) => void> | null>(null);
