export function hoopLayout({ diameter, margin, width, height, columns, rows, gap, offsetX = 0, offsetY = 0 }) {
  if (![diameter, margin, width, height, gap, offsetX, offsetY].every(Number.isFinite) ||
      diameter <= 0 || margin < 0 || margin >= diameter / 2 || width <= 0 || height <= 0 || gap < 0 ||
      ![columns, rows].every(value => Number.isInteger(value) && value >= 1))
    throw new RangeError('Use a positive hoop and motif size, a margin below the radius, and whole motif counts.');
  const totalWidth = width * columns + gap * (columns - 1);
  const totalHeight = height * rows + gap * (rows - 1);
  const usableRadius = diameter / 2 - margin;
  const farX = Math.abs(offsetX) + totalWidth / 2;
  const farY = Math.abs(offsetY) + totalHeight / 2;
  const requiredRadius = Math.hypot(farX, farY);
  if (!Number.isFinite(2 * (requiredRadius + margin))) throw new RangeError('Layout dimensions exceed numeric range.');
  const clearance = usableRadius - requiredRadius;
  return { totalWidth, totalHeight, usableRadius, clearance, fits: clearance >= -1e-9,
    farX, farY, minimumDiameter: 2 * (requiredRadius + margin) };
}

if (typeof document !== 'undefined') {
  const context = document.querySelector('canvas').getContext('2d');
  const settings = document.querySelector('#settings');
  const inputs = [...settings.querySelectorAll('input[type="range"]')];

  function render() {
    const options = Object.fromEntries(inputs.map(input => [input.id, Number(input.value)]));
    const { diameter, width, height, columns, rows, gap, offsetX, offsetY } = options;
    const layout = hoopLayout(options);
    const scale = 350 / Math.max(diameter, 2 * layout.farX + 14, 2 * layout.farY + 14);
    const cx = context.canvas.width / 2, cy = context.canvas.height / 2;
    context.clearRect(0, 0, context.canvas.width, context.canvas.height);
    const ring = (radius, color, dashes) => {
      context.setLineDash(dashes);
      context.strokeStyle = color;
      context.lineWidth = 2;
      context.beginPath();
      context.arc(cx, cy, radius * scale, 0, 2 * Math.PI);
      context.stroke();
    };
    ring(diameter / 2, '#edbee8', []);
    ring(layout.usableRadius, '#8d76ac', [7, 6]);
    context.setLineDash([]);
    const left = cx + (offsetX - layout.totalWidth / 2) * scale;
    const top = cy + (offsetY - layout.totalHeight / 2) * scale;
    context.fillStyle = layout.fits ? '#8ce0c478' : '#ff899a80';
    context.strokeStyle = layout.fits ? '#a9e9d5' : '#ff9ba6';
    for (let row = 0; row < rows; row++) {
      for (let column = 0; column < columns; column++) {
        const x = left + column * (width + gap) * scale;
        const y = top + row * (height + gap) * scale;
        context.fillRect(x, y, width * scale, height * scale);
        context.strokeRect(x, y, width * scale, height * scale);
      }
    }
    for (const input of inputs) document.querySelector(`#${input.id}-value`).textContent = input.value;
    document.querySelector('#reading').textContent = layout.fits
      ? `Fits · ${Math.max(0, layout.clearance).toFixed(1)} mm clearance`
      : `Exceeds stitch area by ${Math.abs(layout.clearance).toFixed(1)} mm`;
    document.querySelector('#footprint').textContent = `${layout.totalWidth} × ${layout.totalHeight} mm · ${rows * columns} motifs`;
    document.querySelector('#minimum').textContent = 'Minimum hoop diameter · ' + Math.ceil(layout.minimumDiameter - 1e-9) + ' mm';
  }

  settings.addEventListener('input', render);
  document.querySelector('#center').addEventListener('click', () => {
    document.querySelector('#offsetX').value = document.querySelector('#offsetY').value = 0;
    render();
  });
  render();
}
