export const intervals = [
    'Unison',
    'Minor 2nd',
    'Major 2nd',
    'Minor 3rd',
    'Major 3rd',
    'Perfect 4th',
    'Tritone',
    'Perfect 5th',
    'Minor 6th',
    'Major 6th',
    'Minor 7th',
    'Major 7th',
    'Octave'
];
export const pools = {
    full: [
        1,
        2,
        3,
        4,
        5,
        6,
        7,
        8,
        9,
        10,
        11,
        12
    ],
    foundations: [
        3,
        4,
        5,
        7,
        12
    ],
    seconds: [
        1,
        2,
        3,
        4
    ]
};
const validDraw = (value)=>Number.isFinite(value) && value >= 0 && value < 1;
export function question(seed = Math.random(), pitchSeed = Math.random(), pool = pools.full) {
    if (!validDraw(seed) || !validDraw(pitchSeed) || !pool.length || pool.some((interval)=>!Number.isInteger(interval) || interval < 1 || interval > 12)) {
        throw new RangeError('Choose a valid question pool and random draws.');
    }
    return {
        root: 48 + Math.floor(pitchSeed * 18),
        interval: pool[Math.floor(seed * pool.length)]
    };
}
export function notesFor({ root, interval }, mode) {
    if (![
        'Ascending',
        'Descending',
        'Harmonic'
    ].includes(mode)) throw new RangeError('Choose a valid playback mode.');
    return [
        {
            midi: root,
            delay: 0
        },
        {
            midi: root + (mode === 'Descending' ? -interval : interval),
            delay: mode === 'Harmonic' ? 0 : .78
        }
    ];
}
export function score(correct, total) {
    return total ? Math.round(100 * correct / total) : 0;
}
