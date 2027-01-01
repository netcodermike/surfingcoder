'use strict';

function analyze(input) {
  const parityBits = [1, 2, 4], dataSlots = [3, 5, 6, 7];
  const parity = (bits, check) => bits.reduce((value, bit, index) => (check & index) ? value ^ bit : value, 0);
  const isBits = (value, length) => typeof value === 'string' && value.length === length && !/[^01]/.test(value);
  const isOdd = bits => bits.reduce((value, bit) => value ^ bit, 0) === 1;
  const asText = bits => bits.slice(1).join('');
  if (!input || typeof input !== 'object' || Array.isArray(input)) throw new Error('Supply a JSON object');
  if (Object.hasOwn(input, 'extended') && typeof input.extended !== 'boolean')
    throw new Error('extended must be a boolean');
  const extended = input.extended === true;
  const size = extended ? 8 : 7;
  let codeword = null, received;
  const hasData = Object.hasOwn(input, 'dataBits');
  if (hasData === Object.hasOwn(input, 'received')) throw new Error('Supply either dataBits or received');
  if (hasData) {
    const bits = input.dataBits;
    if (!isBits(bits, 4)) throw new Error('dataBits must contain four bits');
    const encoded = Array(8).fill(0);
    dataSlots.forEach((slot, index) => { encoded[slot] = Number(bits[index]); });
    parityBits.forEach(slot => { encoded[slot] = parity(encoded, slot); });
    if (extended) encoded.push(Number(isOdd(encoded)));
    codeword = asText(encoded);
    if (Object.hasOwn(input, 'flip')) {
      if (!Number.isInteger(input.flip) || input.flip < 1 || input.flip > size)
        throw new Error('flip must be 1 through ' + size);
      encoded[input.flip] ^= 1;
    }
    received = asText(encoded);
  } else {
    received = input.received;
    if (!isBits(received, size) || Object.hasOwn(input, 'flip'))
      throw new Error('received must contain exactly ' + size + ' bits and cannot be used with flip');
  }
  const restored = [0, ...Array.from(received, Number)];
  const syndrome = parityBits.reduce((sum, slot) => sum + parity(restored, slot) * slot, 0);
  if (extended) {
    const overallParity = isOdd(restored) ? 'odd' : 'even';
    if (overallParity === 'even' && syndrome !== 0) {
      return {codeword, received, syndrome, corrected: null, decoded: null, overallParity, outcome: 'double_error'};
    }
    const changed = overallParity === 'odd';
    if (changed) restored[syndrome || 8] ^= 1;
    return {
      codeword, received, syndrome, corrected: asText(restored), decoded: dataSlots.map(slot => restored[slot]).join(''),
      overallParity, outcome: changed ? 'corrected' : 'no_error',
    };
  }
  if (syndrome) restored[syndrome] ^= 1;
  return {codeword, received, syndrome, corrected: asText(restored), decoded: dataSlots.map(slot => restored[slot]).join('')};
}

if (typeof module !== 'undefined') module.exports = analyze;
