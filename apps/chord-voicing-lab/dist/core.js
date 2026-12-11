export const qualities = {
    Major: [
        0,
        4,
        7
    ],
    Minor: [
        0,
        3,
        7
    ],
    Dominant7: [
        0,
        4,
        7,
        10
    ],
    Major7: [
        0,
        4,
        7,
        11
    ],
    Minor7: [
        0,
        3,
        7,
        10
    ],
    Dominant9: [
        0,
        4,
        7,
        10,
        14
    ],
    Diminished: [
        0,
        3,
        6
    ],
    Sus4: [
        0,
        5,
        7
    ]
};
export function chord(root, quality, inversion = 0) {
    if (!Number.isInteger(root) || root < 0 || root > 11 || !Object.hasOwn(qualities, quality) || !Number.isInteger(inversion) || inversion < 0 || inversion >= qualities[quality].length) {
        throw new RangeError('Choose a root, chord quality, and available inversion.');
    }
    const notes = qualities[quality].map((interval)=>48 + root + interval);
    for(let index = 0; index < inversion; index++){
        let lowest = notes.shift() + 12;
        while(lowest <= notes.at(-1))lowest += 12;
        notes.push(lowest);
    }
    return notes;
}
export function motion(from, to) {
    return Array.from({
        length: Math.max(from.length, to.length)
    }, (_, index)=>{
        const start = from[index] ?? null, end = to[index] ?? null;
        return {
            from: start,
            to: end,
            semitones: start === null || end === null ? null : end - start
        };
    });
}
