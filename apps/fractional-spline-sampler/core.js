'use strict';

function blend(low, high, alpha) {
  if(alpha===0||low===high) return low;
  if(alpha===1) return high;
  const difference=high-low;
  return Number.isFinite(difference) ? low+alpha*difference : (1-alpha)*low+alpha*high;
}

function spanAt(t, knots, degree, count, end) {
  let left = degree, right = count - 1;
  if (t === end) {
    while (knots[right] === end) right--;
    return right;
  }
  while (left < right) {
    const mid = Math.floor((left + right + 1) / 2);
    if (knots[mid] <= t) left = mid;
    else right = mid - 1;
  }
  return left;
}
function evaluate(t, points, knots, degree, end) {
  const span = spanAt(t, knots, degree, points.length, end);
  const work = points.slice(span - degree, span + 1);
  for (let step = 1; step <= degree; step++) {
    for (let j = degree; j >= step; j--) {
      const index = span - degree + j;
      const low = knots[index], high = knots[index + degree - step + 1];
      const scale = Number.isFinite(high - low) ? 1 : .5;
      const alpha = (t * scale - low * scale) / (high * scale - low * scale);
      work[j] = work[j].map((value, axis) => blend(work[j - 1][axis], value, alpha));
    }
  }
  return work[degree];
}
function analyze({degree, points, knots, parameters, sampleCount}) {
  if (!Number.isInteger(degree) || degree < 0 || !Array.isArray(points) || degree >= points.length ||
      !Array.isArray(points[0]) || !points[0].length ||
      !points.every(point => Array.isArray(point) && point.length === points[0].length && point.every(Number.isFinite)) ||
      !Array.isArray(knots) || knots.length !== points.length + degree + 1 ||
      !knots.every((knot, i) => Number.isFinite(knot) && (i === 0 || knot >= knots[i - 1])) ||
      (sampleCount === undefined ? !Array.isArray(parameters) : parameters !== undefined))
    throw Error('Check degree, numeric control points, ordered knots, and sample parameters');
  let repeats = 1;
  for (let i = 1; i < knots.length; i++) {
    repeats = knots[i] === knots[i - 1] ? repeats + 1 : 1;
    if (repeats > degree + 1) throw Error('Knot multiplicity may not exceed degree plus one');
  }
  const domain = [knots[degree], knots[points.length]];
  if (domain[0] >= domain[1]) throw Error('The active knot domain must have positive width');
  if (sampleCount !== undefined) {
    if (!Number.isInteger(sampleCount) || sampleCount < 2 || sampleCount > 10000)
      throw Error('sampleCount must be an integer from 2 through 10000');
    parameters=Array.from({length:sampleCount},(_,i)=>blend(...domain,i/(sampleCount-1)));
    if(parameters.some((t,i)=>i>0 && t<=parameters[i-1]))
      throw Error('The active knot domain is too narrow for that many distinct samples');
  }
  return {domain, samples: parameters.map(t => {
    if (!Number.isFinite(t) || t < domain[0] || t > domain[1])
      throw Error('Parameter outside the active knot domain: ' + t);
    return {t, point: evaluate(t, points, knots, degree, domain[1])};
  })};
}

if (typeof module !== 'undefined') module.exports = analyze;
