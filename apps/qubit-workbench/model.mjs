const inverseRootTwo = 1 / Math.sqrt(2);
const radiansPerDegree = Math.PI / 180;

export const presetAngles = Object.freeze({
  tilted: [62, 55],
  zero: [0, 0],
  one: [180, 0],
  plus: [90, 0],
  minus: [90, 180],
  plusI: [90, 90],
  minusI: [90, 270],
});

const add = (a, b) => [a[0] + b[0], a[1] + b[1]];
const scale = (value, factor) => value.map(part => part * factor);
const multiply = ([a, b], [c, d]) => [a * c - b * d, a * d + b * c];
const polar = (radians, radius = 1) => [radius * Math.cos(radians), radius * Math.sin(radians)];
const normSquared = ([real, imaginary]) => real ** 2 + imaginary ** 2;

export function fromAngles(theta, phi) {
  if (!Number.isFinite(theta) || !Number.isFinite(phi) || theta < 0 || theta > 180) {
    throw new RangeError('Use a polar angle from 0° to 180° and a finite azimuth.');
  }
  if (theta === 0) return [[1, 0], [0, 0]];
  if (theta === 180) return [[0, 0], [1, 0]];
  const halfPolar = theta * radiansPerDegree / 2;
  return [[Math.cos(halfPolar), 0], polar((phi % 360) * radiansPerDegree, Math.sin(halfPolar))];
}

export function applyGate([a, b], gate) {
  switch (gate) {
    case 'X': return [b, a];
    case 'Y': return [multiply([0, -1], b), multiply([0, 1], a)];
    case 'Z': return [a, scale(b, -1)];
    case 'H': return [scale(add(a, b), inverseRootTwo), scale(add(a, scale(b, -1)), inverseRootTwo)];
    case 'S': return [a, multiply([0, 1], b)];
    case 'T': return [a, multiply(polar(Math.PI / 4), b)];
    default: throw new RangeError('Unknown gate ' + gate);
  }
}

export function bloch([a, b]) {
  const [real, imaginary] = multiply([a[0], -a[1]], b);
  const z = normSquared(a) - normSquared(b);
  return [2 * real, 2 * imaginary, z];
}

export function stateAngles(state) {
  const [x, y, z] = bloch(state);
  return {
    theta: Math.atan2(Math.hypot(x, y), z) / radiansPerDegree,
    phi: Math.hypot(x, y) < 1e-12 ? null : ((Math.atan2(y, x) / radiansPerDegree) + 360) % 360,
  };
}

export function canonicalState([a, b]) {
  const reference = normSquared(a) > 1e-20 ? a : b;
  const rotation = polar(-Math.atan2(reference[1], reference[0]));
  return [multiply(a, rotation), multiply(b, rotation)];
}

export function probabilities([a, b], basis) {
  // Compute both projections directly to retain small probabilities near an eigenstate.
  const relative = basis === 'Y' ? multiply([0, -1], b) : b;
  let weights;
  switch (basis) {
    case 'Z': weights = [normSquared(a), normSquared(b)]; break;
    case 'X':
    case 'Y': weights = [normSquared(add(a, relative)), normSquared(add(a, scale(relative, -1)))]; break;
    default: throw new RangeError('Unknown measurement basis ' + basis);
  }
  const total = weights[0] + weights[1];
  if (!Number.isFinite(total) || total <= 0) throw new RangeError('Invalid qubit amplitudes');
  return weights.map(weight => weight / total);
}

export function probability(state, basis) {
  return probabilities(state, basis)[0];
}

export function sample(state, basis, shots, random = Math.random) {
  if (!Number.isInteger(shots) || shots < 0 || shots > 1_000_000) {
    throw new RangeError('Use a whole shot count from 0 to 1,000,000.');
  }
  const chance = probability(state, basis);
  let positive = 0;
  for (let index = 0; index < shots; index++) {
    if (random() < chance) positive++;
  }
  return [positive, shots - positive];
}
