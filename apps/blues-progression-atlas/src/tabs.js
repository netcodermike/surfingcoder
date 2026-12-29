// Compact chord grips in physical string order, starting with the highest
// numbered string. Each row runs chromatically from C to B.
export const instruments = {
  guitar: {
    midi: [40, 45, 50, 55, 59, 64], label: 'Guitar · 6 strings', strings: ['E','A','D','G','B','e'],
    shapes: {
      '7': 'x35353 x46464 xx0212 xx1323 020100 131211 242322 320001 464544 x02020 x13131 x21202',
      m7: 'x35343 x46454 xx0211 xx1322 020000 131111 242222 353333 464444 x02010 x13121 x24232',
      dim7: 'x3424x x4535x x2313x'
    }
  },
  banjo: {
    midi: [67, 50, 55, 59, 62], label: 'Banjo · 5 strings', strings: ['g','D','G','B','D'],
    shapes: {
      '7': '2315 3426 0214 1325 2100 3211 4322 0003 1114 2225 3336 1204',
      m7: '1315 2426 0213 1324 2000 3111 4222 5333 6444 7555 8666 0204',
      dim7: '1214 2325 0103'
    }
  },
  mandolin: {
    midi: [55, 62, 69, 76], label: 'Mandolin · 4 courses', strings: ['G','D','A','E'],
    shapes: {
      '7': '3233 4344 2032 6566 1020 2131 3440 0021 1132 2243 1011 2122',
      m7: '3133 4244 2031 3142 0020 1131 2440 0011 1122 2233 3344 2022',
      dim7: '2132 3243 1021'
    }
  }
};

export function tabFor(instrument, {root,quality}) {
  const model = instruments[instrument];
  if (!Object.hasOwn(instruments,instrument) || !Number.isInteger(root) ||
      root < 0 || root > 11 || !Object.hasOwn(model.shapes,quality)) throw Error('Invalid chord or instrument');
  // Diminished sevenths repeat every three semitones.
  const shape = model.shapes[quality].split(' ')[quality === 'dim7' ? root % 3 : root];
  return [...(instrument === 'banjo' ? 'x' : '') + shape].reverse();
}

export function tabText(instrument, chart, name) {
  const model = instruments[instrument];
  const rows = [model.label + ' · ' + model.strings.join(' '), '0 = open   x = mute', ''];
  for (let i=0; i<chart.length; i+=4) {
    const bars = chart.slice(i,i+4);
    const line = fn => bars.map(fn).join('|') + '|';
    rows.push('  ' + line(bar => name(bar).padEnd(9)));
    model.strings.slice().reverse().forEach((string,index) => {
      rows.push(string+'|' + line(bar => '----'+tabFor(instrument,bar)[index]+'----'));
    });
    rows.push('');
  }
  return rows.join('\n');
}

export function tabNotes(instrument, entry) {
  const grip = tabFor(instrument, entry).reverse();
  return instruments[instrument].midi.flatMap((open,i) =>
    grip[i] === 'x' ? [] : [open + Number(grip[i])]);
}
