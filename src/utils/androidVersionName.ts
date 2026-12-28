const NAMES: Record<number, string> = { 21: '5', 22: '5.1', 23: '6', 24: '7', 25: '7.1', 26: '8', 27: '8.1', 28: '9', 29: '10', 30: '11', 31: '12', 32: '12L' };

export function androidVersionName(apiLevel: number): string {
    if (NAMES[apiLevel]) return NAMES[apiLevel];
    return apiLevel >= 33 ? String(apiLevel - 20) : String(apiLevel);
}
