// Educational harmony patterns. One space-separated degree per bar.
// Degrees are relative to the selected tonic. Case selects major or minor.
const catalog = {
  Blues: {
    'Twelve-bar dominant': 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7',
    'Quick change': 'I7 IV7 I7 I7 IV7 IV7 I7 I7 V7 IV7 I7 V7',
    'Minor blues': 'i7 i7 i7 i7 iv7 iv7 i7 i7 bVI7 V7 i7 V7',
    'Jazz turnaround': 'I7 IV7 I7 I7 IV7 #ivdim7 I7 VI7 ii7 V7 I7 V7',
    'Eight-bar blues': 'I7 V7 IV7 IV7 I7 V7 I7 V7',
    'Sixteen-bar blues': 'I7 I7 I7 I7 IV7 IV7 I7 I7 V7 IV7 V7 IV7 I7 IV7 I7 V7'
  },
  Bluegrass: {
    'Two-chord break': 'I I V I',
    'Mountain cadence': 'I IV I V I IV V I',
    'Flat seventh': 'I bVII I I IV I V I',
    'Circle turnaround': 'I VI7 II7 V7 I IV V7 I',
    'Minor breakdown': 'i bVII i V i iv V i'
  },
  Country: {
    'Three-chord verse': 'I I IV I V IV I V',
    'Five to one': 'I IV V7 I',
    'Relative minor lift': 'I I vi vi IV I V I',
    'Dominant pickup': 'I III7 vi IV I II7 V7 I',
    'Honky-tonk changes': 'I I7 IV IV I V7 I I'
  },
  Electronic: {
    'Minor build': 'i bVI bIII bVII',
    'Modal rise': 'bVI bVII i i',
    'Suspended loop': 'I Vsus4 vi IV',
    'Descending bass': 'i bVII bVI v',
    'House sevenths': 'i7 iv7 bVIImaj7 bIIImaj7'
  },
  Folk: {
    'Open-string cadence': 'I V IV I',
    'Modal refrain': 'I bVII I IV',
    'Minor ballad': 'i iv bVII bIII bVI iv V i',
    'Suspended return': 'I IV Isus4 I',
    'Long way home': 'I iii IV I vi ii V I'
  },
  Funk: {
    'Dominant vamp': 'I7 IV7',
    'Dorian groove': 'i7 IV7',
    'Minor side step': 'i7 bii7 i7 i7',
    'Chromatic approach': 'I7 I7 bV7 IV7',
    'Minor pocket': 'i7 i7 iv7 V7'
  },
  Gospel: {
    'Plagal return': 'I IV I I',
    'Minor four': 'I IV iv I',
    'Passing diminished': 'I #idim7 ii7 V7',
    'Three to six': 'iii7 VI7 ii7 V7 I IV I I',
    'Suspended cadence': 'I vi7 ii7 V7 IV Vsus4 V7 I'
  },
  'Hip-hop': {
    'Minor exchange': 'i7 iv7',
    'Two major sevenths': 'bVImaj7 bVIImaj7',
    'Minor descent': 'i7 bVII bVImaj7 V7',
    'Dark half step': 'i bII i i',
    'Seventh cycle': 'i7 bIIImaj7 iv7 v7'
  },
  Jazz: {
    'Major ii–V–I': 'ii7 V7 Imaj7 Imaj7',
    'Minor ii–V–i': 'iiø7 V7 i7 i7',
    'Rhythm turnaround': 'Imaj7 VI7 ii7 V7',
    'Backdoor cadence': 'iv7 bVII7 Imaj7 Imaj7',
    'Circle of fifths': 'Imaj7 IVmaj7 viiø7 iii7 vi7 ii7 V7 Imaj7',
    'Tritone substitution': 'ii7 bII7 Imaj7 Imaj7'
  },
  Latin: {
    'Minor montuno': 'i iv V7 iv',
    'Major montuno': 'I IV V IV',
    'Bossa turnaround': 'Imaj7 VI7 ii7 V7 iii7 VI7 ii7 V7',
    'Andalusian descent': 'i bVII bVI V',
    'Minor circle': 'iv7 bVII7 bIIImaj7 bVImaj7 iiø7 V7 i7 i7'
  },
  Metal: {
    'Power cadence': 'I5 bVI5 bVII5 I5',
    'Phrygian step': 'I5 bII5 I5 bVII5',
    'Tritone contrast': 'I5 bV5 IV5 bIII5',
    'Minor climb': 'I5 bIII5 IV5 V5',
    'Pedal return': 'I5 bVII5 I5 bVI5 I5 IV5 bII5 I5'
  },
  Pop: {
    'Four chords': 'I V vi IV',
    'Doo-wop': 'I vi IV V',
    'Minor opening': 'vi IV I V',
    'Lift to the chorus': 'IV V vi I',
    'Suspended ending': 'I V vi IV ii IV Vsus4 V',
    'Major turnaround': 'I vi ii V'
  },
  'R&B and Soul': {
    'Soul turnaround': 'Imaj7 vi7 ii7 V7',
    'Minor four to one': 'IVmaj7 iv7 Imaj7 Imaj7',
    'Descending sevenths': 'IVmaj7 iii7 ii7 Imaj7',
    'Secondary dominant': 'Imaj7 III7 vi7 V7',
    'Two-set resolution': 'iii7 VI7 ii7 V7 Imaj7 vi7 IVmaj7 V7'
  },
  Reggae: {
    'One-drop changes': 'I V I IV',
    'Two-chord sway': 'I IV',
    'Minor offbeat': 'i bVII',
    'Island turnaround': 'I iii IV V',
    'Roots minor': 'i iv i v'
  },
  Rock: {
    'Three-chord riff': 'I I IV V',
    'Double plagal': 'I bVII IV I',
    'Minor power loop': 'I5 bIII5 bVII5 IV5',
    'Descending rock': 'I bVII bVI V',
    'Suspended riff': 'I Isus4 I bVII',
    'Garage turnaround': 'I bIII IV bVII'
  }
};

const intervals = {
  '': [0,4,7], m: [0,3,7], '5': [0,7], sus4: [0,5,7],
  '7': [0,4,7,10], m7: [0,3,7,10], maj7: [0,4,7,11],
  dim7: [0,3,6,9], m7b5: [0,3,6,10]
};
const scale = ['I','II','III','IV','V','VI','VII'];
const steps = [0,2,4,5,7,9,11];
const suffixes = { 'ø7':'m7b5', dim7:'dim7', maj7:'maj7', sus4:'sus4', '5':'5' };

function parseDegree(token) {
  const match = /^([b#]?)([IV]+|[iv]+)(maj7|dim7|ø7|sus4|5|7)?$/.exec(token);
  if (!match) throw Error('Invalid degree '+token);
  const [,accidental,numeral,suffix=''] = match;
  const degree = scale.indexOf(numeral.toUpperCase());
  if (degree < 0) throw Error('Invalid degree '+token);
  const offset = (steps[degree] + ({b:-1,'#':1,'':0})[accidental] + 12) % 12;
  const quality = suffixes[suffix] ?? ((numeral === scale[degree] ? '' : 'm') + suffix);
  return { offset, quality, degree, label:token.replace('b','♭').replace('#','♯') };
}

export const genres = Object.fromEntries(Object.entries(catalog).map(([name,group]) => [name,Object.keys(group)]));
export const forms = Object.create(null);
for (const group of Object.values(catalog)) {
  for (const [name,pattern] of Object.entries(group)) {
    if (Object.hasOwn(forms,name)) throw Error('Duplicate progression '+name);
    forms[name] = pattern.split(' ').map(parseDegree);
  }
}

export function progression(key, form) {
  if (!Number.isInteger(key) || key < 0 || key > 11 || !Object.hasOwn(forms, form))
    throw Error('Choose a valid key and form');
  return forms[form].map(({offset,quality},index) =>
    ({ bar:index+1, root:(key+offset)%12, quality }));
}

export function voicing(root, quality) {
  if (!Number.isInteger(root) || root < 0 || root > 11 || !Object.hasOwn(intervals,quality))
    throw Error('Choose a valid note and chord quality');
  return intervals[quality].map(interval => 48 + root + interval);
}

// Use the letter of the scale degree, so e.g. the fourth of F reads Bb.
export const keys = ['C','D♭','D','E♭','E','F','F♯','G','A♭','A','B♭','B'];
const letters = 'CDEFGAB';
function spell(index,pc) {
  const delta = (pc-steps[index]+12)%12;
  if (delta===0) return letters[index];
  if (delta===1) return letters[index]+'♯';
  if (delta===11) return letters[index]+'♭';
  return keys[pc]; // Keep double accidentals readable on narrow tabs.
}

export function chordName(key,form,entry) {
  const {degree} = forms[form][entry.bar-1];
  const index = (letters.indexOf(keys[key][0])+degree)%7;
  return spell(index,entry.root)+entry.quality;
}

// Spell thirds, fourths, fifths and sevenths from the named chord root.
// E.g. G♯m7♭5 starts on G♯, and a B♯ sounds in the next C octave.
export function pitch(midi,entry,chord) {
  const pc = midi%12;
  let label = keys[pc];
  if (entry && chord) {
    const interval = (pc-entry.root+12)%12;
    const stepsUp = {0:0,3:2,4:2,5:3,6:4,7:4,9:6,10:6,11:6}[interval];
    label = spell((letters.indexOf(chord[0])+stepsUp)%7,pc);
  }
  const octave = Math.floor(midi/12)-1;
  return label+(octave+(label==='C♭'?1:label==='B♯'?-1:0));
}
