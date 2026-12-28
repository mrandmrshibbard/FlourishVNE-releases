import type { RuntimeOwner } from './types';

export const isRecord = (value: unknown): value is Record<string, any> => !!value && typeof value === 'object' && !Array.isArray(value);
export const validIdentity = (value: unknown): value is string => typeof value === 'string' && value.length > 0 && value.length <= 512
    && !['__proto__', 'constructor', 'prototype'].includes(value);
export const validOpenOwner = (value: unknown): value is RuntimeOwner => isRecord(value)
    && (value.kind === 'scene' || value.kind === 'screen') && validIdentity(value.id) && validIdentity(value.visitId) && value.phase === undefined;
export const openOwnerKey = (owner: RuntimeOwner) => JSON.stringify([owner.kind, owner.id, owner.visitId]);
