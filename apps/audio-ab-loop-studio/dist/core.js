export function loopBounds(a, b, duration) {
    if (![
        a,
        b,
        duration
    ].every(Number.isFinite) || duration <= 0 || a < 0 || b <= a || b > duration) {
        throw new RangeError('Use 0 ≤ A < B ≤ recording duration.');
    }
    return {
        a,
        b
    };
}
export function formatTime(seconds) {
    if (!Number.isFinite(seconds) || seconds < 0) return '—';
    const centiseconds = Math.round(seconds * 100);
    const remainder = (centiseconds % 6000 / 100).toFixed(2).padStart(5, '0');
    return Math.floor(centiseconds / 6000) + ':' + remainder;
}
export function initialMarkers(duration) {
    if (!Number.isFinite(duration) || duration <= 0) throw new RangeError('Recording duration is unavailable.');
    return loopBounds(0, Math.min(10, duration), duration);
}
