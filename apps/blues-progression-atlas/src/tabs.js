// Compact chord grips in physical string order, starting with the highest
// numbered string. Each row runs chromatically from C to B.
const guitar = {
  '': 'x32010 x46664 xx0232 xx1343 022100 133211 244322 320003 466544 x02220 x13331 x24442',
  m: 'x35543 x46654 xx0231 xx1342 022000 133111 244222 355333 466444 x02210 x13321 x24432',
  '5': 'x355xx x466xx x577xx x688xx 022xxx 133xxx 244xxx 355xxx 466xxx x022xx x133xx x244xx',
  sus4: 'x33011 x46674 xx0233 xx1344 022200 133311 244422 330013 466644 x02230 x13341 x24452',
  maj7: 'x32000 x46564 xx0222 xx1333 021100 xx3210 243322 320002 465544 x02120 x13231 x24342',
  m7b5: 'x3434x x4545x xx0111 xx1222 01203x 1x110x 2x221x 3x332x 4x443x x0101x x1212x x2323x',
  '7': 'x35353 x46464 xx0212 xx1323 020100 131211 242322 320001 464544 x02020 x13131 x21202',
  m7: 'x35343 x46454 xx0211 xx1322 020000 131111 242222 353333 464444 x02010 x13121 x24232',
  dim7: 'x3424x x4535x x2313x'
};

const banjo = {
  '': '2012 3123 0234 5345 2102 3213 4324 0000 1111 2222 0333 4444',
  m: '1011 2122 0233 4344 2002 3113 4224 5330 1101 2212 3323 0404',
  '5': 'x01x x12x 0230 1341 2402 3563 4674 0030 1141 2252 3363 4404',
  sus4: '3013 4124 0087 6346 2202 3313 4424 0010 1121 0232 3343 2404',
  maj7: '2505 3526 0224 0345 2101 3212 4323 0004 6545 7656 8767 1304',
  m7b5: '1314 2425 0113 1224 0355 3101 4212 5323 0104 7545 8656 0203',
  '7': '2315 3426 0214 1325 2100 3211 4322 0003 1114 2225 3336 1204',
  m7: '1315 2426 0213 1324 2000 3111 4222 5333 6444 7555 8666 0204',
  dim7: '1214 2325 0103'
};

const mandolin = {
  '': '0230 1341 2002 0113 1220 2331 3442 0023 1134 2240 3011 4122',
  m: '0133 6640 2001 3112 0220 1331 2442 0013 1124 2230 3341 4022',
  '5': '5533 6644 200x x11x x220 x33x x44x 005x x66x 2200 3311 4422',
  sus4: '0333 6444 0003 1114 2220 3331 4442 0033 1144 2000 3111 4420',
  maj7: '4233 5344 2042 0066 1120 2330 3342 0022 1133 2244 2011 3122',
  m7b5: '3132 4540 1031 2142 0010 1121 2232 3343 1022 2133 3244 2021',
  '7': '3233 4344 2032 3143 1020 2131 3440 0021 1132 2243 1011 2122',
  m7: '3133 4244 2031 3142 0020 1131 2440 0011 1122 2233 3344 2022',
  dim7: '2132 3243 1021'
};

const ukulele = {
  '': '0003 1114 2220 0331 4442 2010 3121 0232 5343 2100 3211 4322',
  m: '0333 1104 2210 3321 0402 1013 2120 0231 4342 2000 3111 4222',
  '5': '0033 1144 2250 3366 440x x01x x12x 023x x34x x400 x56x x67x',
  sus4: '0013 1124 0230 1341 4400 3011 4122 0233 1344 2200 3311 4422',
  maj7: '0002 1113 2224 3335 1302 5500 3524 0222 0343 1100 2211 3322',
  m7b5: '3323 0102 1213 2324 0201 1312 5600 0111 1222 2333 1101 2212',
  '7': '0001 1112 2223 3334 1202 2313 3424 0212 1323 0100 1211 2322',
  m7: '3333 1102 2213 3324 0202 1313 6600 0211 1322 0000 1111 2222',
  dim7: '2323 0101 1212'
};

export const instruments = {
  guitar: { label:'Guitar · 6 strings', midi:[40,45,50,55,59,64], strings:'EADGBe', shapes:guitar,
    hint:'Lowercase e is the high E.' },
  banjo: { label:'Banjo · 5 strings', midi:[67,50,55,59,62], strings:'gDGBD', shapes:banjo,
    hint:'Open G. Skip the short fifth string.' },
  mandolin: { label:'Mandolin · 4 courses', midi:[55,62,69,76], strings:'GDAE', shapes:mandolin,
    hint:'Fret each pair together.' },
  ukulele: { label:'Ukulele · high G', midi:[67,60,64,69], strings:'gCEA', shapes:ukulele,
    hint:'Reentrant tuning with a high G.' },
  baritone: { label:'Baritone ukulele', midi:[50,55,59,64], strings:'DGBE', shapes:ukulele, transpose:5,
    hint:'Tuned like the top four guitar strings.' },
  twelve: { label:'Guitar · 12 strings', midi:[40,45,50,55,59,64], strings:'EADGBe', shapes:guitar,
    hint:'Fret each pair together. The four lower pairs sound in octaves.' }
};

export function tabFor(instrument, {root,quality}) {
  const model = instruments[instrument];
  if (!Object.hasOwn(instruments,instrument) || !Number.isInteger(root) ||
      root < 0 || root > 11 || !Object.hasOwn(model.shapes,quality)) throw Error('Invalid chord or instrument');
  // Diminished sevenths repeat every three semitones.
  // Baritone ukulele shapes sound a fourth below standard ukulele.
  const index = (root+(model.transpose ?? 0)) % (quality === 'dim7' ? 3 : 12);
  const shape = model.shapes[quality].split(' ')[index];
  return [...(instrument === 'banjo' ? 'x' : '') + shape].reverse();
}

export function tabText(instrument, chart, name) {
  const model = instruments[instrument];
  const rows = [model.label + ' · ' + [...model.strings].join(' '), '0 = open   x = mute', ''];
  for (let i=0; i<chart.length; i+=4) {
    const bars = chart.slice(i,i+4);
    const line = fn => bars.map(fn).join('|') + '|';
    rows.push('  ' + line(bar => name(bar).padEnd(9)));
    [...model.strings].reverse().forEach((string,index) => {
      rows.push(string+'|' + line(bar => '----'+tabFor(instrument,bar)[index]+'----'));
    });
    rows.push('');
  }
  return rows.join('\n');
}

export function tabNotes(instrument, entry) {
  const grip = tabFor(instrument, entry).reverse();
  return instruments[instrument].midi.flatMap((open,i) => {
    if (grip[i] === 'x') return [];
    const midi = open + Number(grip[i]);
    return instrument === 'twelve' ? [midi, midi+(i < 4 ? 12 : 0)] : [midi];
  });
}
