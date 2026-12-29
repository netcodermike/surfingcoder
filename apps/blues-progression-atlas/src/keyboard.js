import { voicing, pitch } from './core.js?v=genres1';

export const keyboards = {
  piano: 'Piano',
  electric: 'Electric piano',
  organ: 'Organ'
};

// Suggested root-position fingering. Black-key roots use the middle
// finger for the optional single bass note, white keys use the little finger.
export function fingering({root,quality}, bass=true) {
  const tones = voicing(root,quality);
  const fingers = tones.length === 4 ? [1,2,3,5] :
    tones.length === 2 ? [1,5] : quality === 'sus4' ? [1,4,5] : [1,3,5];
  return {
    right:tones.map((midi,i)=>({ midi:midi+12, finger:fingers[i] })),
    left:bass ? { midi:36+root, finger:isBlack(root) ? 3 : 5 } : null
  };
}

export function isBlack(midi) {
  return [1,3,6,8,10].includes(midi%12);
}

export function fingerText({midi,finger},entry,chord) {
  return pitch(midi,entry,chord)+' ('+finger+')';
}

export function keyboardText(chart,name,bass) {
  const lines = ['Finger numbers in parentheses · 1 thumb to 5 little finger', ''];
  for (const entry of chart) {
    const {right,left} = fingering(entry,bass);
    lines.push([entry.bar+'. '+name(entry), 'RH '+right.map(t=>fingerText(t,entry,name(entry))).join('  '),
      ...(left ? ['LH '+fingerText(left,entry,name(entry))] : [])].join('  |  '));
  }
  return lines.join('\n');
}
