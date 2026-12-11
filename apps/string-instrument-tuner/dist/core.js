export function estimatePitch(samples, rate) {
    if (!Number.isFinite(rate) || rate <= 0 || samples.length < 8) return null;
    let sum = 0;
    for (const value of Array.from(samples)){
        if (!Number.isFinite(value)) return null;
        sum += value;
    }
    const mean = sum / samples.length;
    const centered = Float64Array.from(samples, (value)=>value - mean);
    let energy = 0;
    for (const value of centered)energy += value * value;
    if (energy / centered.length < .000015) return null;
    function similarity(lag) {
        let dot = 0, left = 0, right = 0;
        for(let i = 0; i < centered.length - lag; i++){
            const a = centered[i], b = centered[i + lag];
            dot += a * b;
            left += a * a;
            right += b * b;
        }
        return dot / Math.sqrt(left * right || 1);
    }
    const start = Math.max(1, Math.floor(rate / 1400));
    const end = Math.min(Math.floor(rate / 24), Math.floor(centered.length / 2));
    let best = 0, lag = 0, dipped = false;
    for(let offset = start; offset <= end; offset++){
        const score = similarity(offset);
        if (score < 0) dipped = true;
        if (dipped && score > .88 && score > best) {
            best = score;
            lag = offset;
        }
        if (lag && offset > lag + 3 && score < best - .03) break;
    }
    if (!lag) return null;
    const left = similarity(lag - 1), right = similarity(lag + 1);
    const shift = .5 * (left - right) / (left - 2 * best + right || 1);
    return rate / (lag + Math.max(-.5, Math.min(.5, shift)));
}
export function pitchInfo(frequency, reference = 440, target) {
    if (!Number.isFinite(frequency) || frequency <= 0 || !Number.isFinite(reference) || reference <= 0 || target !== undefined && !Number.isInteger(target)) throw new RangeError('Use finite positive frequencies and a whole MIDI note.');
    const pitch = 69 + 12 * (Math.log2(frequency) - Math.log2(reference));
    const midi = target ?? Math.round(pitch);
    return {
        midi,
        cents: 100 * (pitch - midi),
        frequency
    };
}
export function parseTuning(text) {
    const parts = text.split(',').map((item)=>item.trim());
    const notes = parts.map(Number);
    if (parts.some((item)=>!item) || notes.some((note)=>!Number.isInteger(note) || note < 12 || note > 108)) {
        throw new RangeError('Custom notes must be whole MIDI numbers from 12 to 108, separated by commas.');
    }
    return notes;
}
export const tunings = {
    Guitar: [
        40,
        45,
        50,
        55,
        59,
        64
    ],
    Bass: [
        28,
        33,
        38,
        43
    ],
    Violin: [
        55,
        62,
        69,
        76
    ],
    Viola: [
        48,
        55,
        62,
        69
    ],
    Cello: [
        36,
        43,
        50,
        57
    ],
    DoubleBass: [
        28,
        33,
        38,
        43
    ],
    Ukulele: [
        67,
        60,
        64,
        69
    ],
    Mandolin: [
        55,
        62,
        69,
        76
    ],
    Banjo: [
        67,
        50,
        55,
        59,
        62
    ]
};
