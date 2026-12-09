function checkBaseline(baseline) {
  if (!Number.isFinite(baseline) || baseline <= 0 || baseline > 2) throw new RangeError('Choose a baseline above 0 and at most 2 AU.');
}

export function observe(distancePc, baseline = 2) {
  if (!Number.isFinite(distancePc) || distancePc <= 0) throw new Error("Enter a positive distance in parsecs.");
  checkBaseline(baseline);
  const angle = 1 / distancePc;
  const separation = baseline / distancePc, lightYears = 3.262 * distancePc;
  if (![angle, separation, lightYears].every(Number.isFinite) || separation === 0) throw new RangeError('Distance is outside the measurable numeric range.');
  return {angle, separation, lightYears, first: -separation / 2, second: separation / 2};
}

export function inferDistance(separation, baseline = 2) {
  if (!Number.isFinite(separation) || separation <= 0) throw new Error("Enter a positive apparent separation.");
  checkBaseline(baseline);
  const distance = baseline / separation;
  if (!Number.isFinite(distance) || distance === 0) throw new RangeError('Separation is outside the measurable numeric range.');
  return distance;
}

if (typeof document !== "undefined") {
  const distance = document.querySelector("#distance");
  const reading = document.querySelector("#reading");
  const distanceOutput = document.querySelector("#distance-label");
  const baseline = document.querySelector('#baseline');
  const shift = document.querySelector("#shift");
  const result = document.querySelector("#inference");
  function draw() {
    const pc = Number(distance.value);
    const {angle, separation, lightYears, first, second} = observe(pc, baseline.valueAsNumber);
    distanceOutput.value = pc + " pc";
    document.querySelector('#baseline-label').value = baseline.value + ' AU';
    for (const [id, position] of [["first", first], ["second", second]]) {
      document.querySelector("#" + id).setAttribute("transform", "translate(" + (400 + position * 160) + " 152)");
    }
    reading.textContent = angle.toFixed(3) + " arcsec parallax · " + separation.toFixed(3) +
      " arcsec across the two dates · " + lightYears.toFixed(2) + " light-years";
  }
  function estimate() {
    try {
      result.textContent = inferDistance(shift.valueAsNumber, baseline.valueAsNumber).toFixed(2) + " pc from the apparent shift";
    } catch (error) {
      result.textContent = error.message;
    }
  }
  distance.addEventListener("input", draw);
  baseline.addEventListener('input', () => { draw(); estimate(); });
  document.querySelector('#use-shift').addEventListener('click', () => {
    shift.value = observe(distance.valueAsNumber, baseline.valueAsNumber).separation;
    estimate();
  });
  shift.addEventListener("input", estimate);
  draw();
  estimate();
}
