export function safeStream(value) {
    const url = new URL(value.trim());
    if (![
        'https:',
        'http:'
    ].includes(url.protocol)) throw new RangeError('Use an HTTP(S) audio stream.');
    if (typeof location !== 'undefined' && location.protocol === 'https:' && url.protocol !== 'https:') {
        throw new RangeError('HTTPS pages need HTTPS streams.');
    }
    return url.href;
}
export function nextIndex(index, count, shuffle = false, random = Math.random()) {
    if (!Number.isInteger(count) || count < 1) return -1;
    if (!Number.isInteger(index) || index < 0 || index >= count) return 0;
    if (!shuffle || count === 1) return (index + 1) % count;
    if (!Number.isFinite(random) || random < 0 || random >= 1) throw new RangeError('Shuffle requires a random draw between zero and one.');
    return (index + 1 + Math.floor(random * (count - 1))) % count;
}
