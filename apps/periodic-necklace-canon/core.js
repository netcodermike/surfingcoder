'use strict';

function smallestRotation(s) {
  const twice = s + s;
  let a = 0, b = 1, offset = 0;
  while (a < s.length && b < s.length && offset < s.length) {
    const x = twice[a + offset], y = twice[b + offset];
    if (x === y) { offset++; continue; }
    if (x > y) { a += offset + 1; if (a === b) a++; }
    else { b += offset + 1; if (a === b) b++; }
    offset = 0;
  }
  const start = Math.min(a, b);
  return twice.slice(start, start + s.length);
}
function analyze({patterns, equivalence='rotation'}) {
  if (!Array.isArray(patterns) || patterns.some(s => typeof s !== 'string' || !/^[A-Z]+$/.test(s)))
    throw Error('Provide a list of nonempty uppercase bead patterns');
  if(!['rotation','dihedral'].includes(equivalence)) throw Error('equivalence must be rotation or dihedral');
  const groups = new Map();
  for (const pattern of patterns) {
    let canonical = smallestRotation(pattern);
    if(equivalence==='dihedral') {
      const mirror=smallestRotation([...pattern].reverse().join(''));
      if(mirror<canonical) canonical=mirror;
    }
    if (!groups.has(canonical)) {
      const period = (canonical + canonical).indexOf(canonical, 1);
      groups.set(canonical, {canonical, period, members: []});
    }
    groups.get(canonical).members.push(pattern);
  }
  return {groups: [...groups.keys()].sort().map(key => groups.get(key))};
}

if (typeof module !== 'undefined') module.exports = analyze;
