export function creditScrollDuration(distance: number, speed?: number, cap?: number, timing?: 'speed'): number {
    const natural = distance / (timing === 'speed' ? Math.max(1, speed ?? 60) : speed || 60);
    return timing === 'speed' ? natural : Math.min(natural, cap || 300);
}
