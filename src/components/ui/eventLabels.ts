import { createContext } from 'react';
import { CommandType, type LabelCommand, type VNCommand } from '../../features/scene/types';

export const EventLabelsContext = createContext<string[]>([]);

export const labelsIn = (commands: readonly VNCommand[] | undefined): string[] =>
    [...new Set((commands ?? []).filter((c): c is LabelCommand => c?.type === CommandType.Label).map(c => c.labelId).filter(Boolean))];
