export const forms = {
  'Twelve-bar dominant': [0,0,0,0,5,5,0,0,7,5,0,7],
  'Quick change': [0,5,0,0,5,5,0,0,7,5,0,7],
  'Minor blues': [0,0,0,0,5,5,0,0,8,7,0,7],
  'Jazz turnaround': [0,5,0,0,5,6,0,9,2,7,0,7],
};
const intervals = { '7': [0,4,7,10], m7: [0,3,7,10], dim7: [0,3,6,9] };

export function progression(key, form) {
  if (!Number.isInteger(key) || key < 0 || key > 11 || !Object.hasOwn(forms, form))
    throw Error('Choose a valid key and form');
  return forms[form].map((offset, index) => {
    let quality = '7';
    if (form === 'Minor blues' && [0,5].includes(offset)) quality = 'm7';
    if (form === 'Jazz turnaround' && index === 5) quality = 'dim7';
    if (form === 'Jazz turnaround' && index === 8) quality = 'm7';
    return { bar: index + 1, root: (key + offset) % 12, quality };
  });
}

export function voicing(root, quality) {
  if (!Number.isInteger(root) || root < 0 || root > 11 || !Object.hasOwn(intervals, quality))
    throw Error('Choose a valid note and chord quality');
  return intervals[quality].map(interval => 48 + root + interval);
}
