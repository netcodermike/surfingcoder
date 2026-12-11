const TAU = 2 * Math.PI;
const HALF_PI = Math.PI / 2;
const components = { R: ['R'], RL: ['R', 'L'], RC: ['R', 'C'], RLC: ['R', 'L', 'C'] };
const positive = value => Number.isFinite(value) && value > 0;

function validateCircuit(circuit) {
  const { topology, output, volts } = circuit;
  if (!Object.hasOwn(components, topology) || !components[topology].includes(output)) {
    throw new RangeError('Choose an output across a component in the selected circuit.');
  }
  if (!positive(volts) || !components[topology].every(key => positive(circuit[key]))) {
    throw new RangeError('Source voltage and all component values must be positive and finite.');
  }
}

export function acResponse(circuit, frequency) {
  validateCircuit(circuit);
  if (!positive(frequency)) throw new RangeError('Frequency must be positive and finite.');
  const { topology, output, R, L, C, volts } = circuit;
  const omega = TAU * frequency;
  const inductive = topology.includes('L') ? omega * L : 0;
  const capacitive = topology.includes('C') ? 1 / (omega * C) : 0;
  const netReactance = inductive - capacitive;
  const impedance = Math.hypot(R, netReactance);
  if (!Number.isFinite(impedance)) throw new RangeError('Impedance is outside the numeric range.');
  const currentPhase = -Math.atan2(netReactance, R) || 0;
  const outputImpedance = { R, L: inductive, C: capacitive }[output];
  const componentPhase = output === 'L' ? HALF_PI : output === 'C' ? -HALF_PI : 0;
  return {
    gain: outputImpedance / impedance,
    phase: currentPhase + componentPhase,
    impedance,
    current: volts / impedance,
    currentPhase,
  };
}

function secondOrder(R, L, C) {
  const natural = 1 / Math.sqrt(L) / Math.sqrt(C);
  const alpha = (R / 2) / L;
  const gap = alpha - natural;
  const boundary = 8 * Number.EPSILON * Math.max(alpha, natural);
  const damping = Math.abs(gap) <= boundary ? 'critical' : gap < 0 ? 'underdamped' : 'overdamped';
  const rate = damping === 'critical' ? 0 : Math.sqrt(Math.abs(gap)) * Math.sqrt(alpha + natural);
  // The slow overdamped root avoids cancellation when R is large.
  const slow = damping === 'overdamped' ? natural * (natural / (alpha + rate)) : alpha;
  if (!positive(slow) || !positive(natural) || !Number.isFinite(rate)) {
    throw new RangeError('The circuit time scales are outside the numeric range.');
  }
  return { natural, alpha, rate, slow, damping };
}

export function characteristics(circuit) {
  validateCircuit(circuit);
  const { topology, R, L, C } = circuit;
  const result = { resonance: null, cutoff: null, tau: null, quality: null, damping: null, halfPower: null, timeSpan: .01 };
  if (topology === 'R') return result;
  if (topology !== 'RLC') {
    result.tau = topology === 'RC' ? R * C : L / R;
    result.cutoff = 1 / (TAU * result.tau);
    result.timeSpan = 5 * result.tau;
  } else {
    const { natural, alpha, rate, slow, damping } = secondOrder(R, L, C);
    result.resonance = natural / TAU;
    result.quality = natural / (2 * alpha);
    const offset = 1 / (2 * result.quality);
    const factor = Math.hypot(1, offset) + offset;
    result.halfPower = {
      lower: result.resonance / factor,
      upper: result.resonance * factor,
      bandwidth: R / (L * TAU),
    };
    result.damping = damping;
    result.tau = 1 / slow;
    // Very high Q can pack thousands of oscillations into five decay times.
    const cycles = damping === 'underdamped' ? 10 * TAU / rate : Infinity;
    result.timeSpan = Math.min(5 * result.tau, cycles);
  }
  if (!positive(result.timeSpan) || !positive(result.tau)) {
    throw new RangeError('The circuit time scales are outside the numeric range.');
  }
  return result;
}

function secondOrderStep(circuit, time) {
  const { R, L, C, volts } = circuit;
  const { natural, alpha, rate, slow, damping } = secondOrder(R, L, C);
  const scaledTime = slow * time;
  const decay = Math.exp(-scaledTime);
  if (decay === 0) return { R: 0, L: 0, C: volts, current: 0 };

  let impulse, inductor, charge;
  if (damping === 'overdamped') {
    const fast = alpha + rate;
    const gap = 2 * rate;
    impulse = decay * (-Math.expm1(-gap * time) / gap);
    inductor = decay - fast * impulse;
    charge = -Math.expm1(-scaledTime) - slow * impulse;
  } else {
    const phase = rate * time;
    impulse = decay * (damping === 'critical' ? time : Math.sin(phase) / rate);
    const cosine = decay * Math.cos(phase);
    inductor = cosine - alpha * impulse;
    charge = 1 - cosine - alpha * impulse;
  }

  const a = alpha * time;
  const w = natural * time;
  // Near zero, the charge is quadratic. Its Taylor form avoids subtracting nearly equal numbers.
  if (Math.max(a, w) < .001) {
    const a2 = a * a, w2 = w * w;
    charge = w2 * (.5 - a / 3 + (4 * a2 - w2) / 24 + a * (4 * w2 - 8 * a2) / 120);
  }

  const current = (volts / L) * impulse;
  return { R: R * current, L: volts * inductor, C: volts * charge, current };
}

export function dcResponse(circuit, time) {
  validateCircuit(circuit);
  if (!Number.isFinite(time) || time < 0) throw new RangeError('Time must be nonnegative and finite.');
  const { topology, output, R, L, C, volts } = circuit;
  let response;
  switch (topology) {
    case 'R':
      response = { R: volts, L: 0, C: 0, current: volts / R };
      break;
    case 'RL': {
      const step = -time / (L / R);
      const drop = -volts * Math.expm1(step);
      response = { R: drop, L: volts * Math.exp(step), C: 0, current: drop / R };
      break;
    }
    case 'RC': {
      const step = -time / (R * C);
      const drop = volts * Math.exp(step);
      response = { R: drop, L: 0, C: -volts * Math.expm1(step), current: drop / R };
      break;
    }
    case 'RLC':
      response = secondOrderStep(circuit, time);
      break;
  }
  return { ...response, output: response[output] };
}
