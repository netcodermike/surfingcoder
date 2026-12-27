import { mount } from './tool.js'
import { project } from './project.js'

const select = id => document.getElementById(id)
const canvas = document.querySelector('canvas')
const context = canvas.getContext('2d', { willReadFrequently: true })
const controls = select('controls')
const status = message => { select('status').textContent = message }
const detail = message => { select('detail').textContent = message }
const clamp = (value, min, max) => Math.min(max, Math.max(min, value))
let activeExport = () => canvas
let format = 'png'

document.title = project.title
document.querySelector('h1').textContent = project.title
select('subtitle').textContent = project.subtitle
select('hint').textContent = project.hint
select('view-label').textContent = project.view
select('tool-label').textContent = project.tools
document.documentElement.style.setProperty('--accent', project.accent)

function button(label, callback, parent = controls, primary = false) {
  const element = document.createElement('button')
  element.type = 'button'
  element.textContent = label
  if (primary) element.className = 'primary'
  element.addEventListener('click', async () => {
    try { await callback() } catch (error) { status(error.message || 'Action failed') }
  })
  parent.append(element)
  return element
}

function group(parent = controls) {
  const row = document.createElement('div')
  row.className = 'button-row'
  parent.append(row)
  return row
}

function field(label, element) {
  const wrapper = document.createElement('label')
  wrapper.className = 'field'
  const name = document.createElement('span')
  name.textContent = label
  wrapper.append(name, element)
  controls.append(wrapper)
  return wrapper
}

function range(label, min, max, initial, callback, step = 1) {
  const input = document.createElement('input')
  Object.assign(input, { type: 'range', min, max, value: initial, step })
  const output = document.createElement('output')
  output.textContent = initial
  const wrapper = field(label, input)
  wrapper.insertBefore(output, input)
  input.addEventListener('input', () => {
    output.textContent = input.value
    callback(Number(input.value))
  })
  return input
}

function choice(label, options, initial, callback) {
  const input = document.createElement('select')
  for (const option of options) input.add(new Option(option, option))
  input.value = initial
  field(label, input)
  input.addEventListener('change', () => callback(input.value))
  return input
}

function color(label, value, callback) {
  const input = document.createElement('input')
  Object.assign(input, { type: 'color', value })
  field(label, input)
  input.addEventListener('input', () => callback(input.value))
  return input
}

function photo(callback) {
  let loadRevision = 0
  const input = document.createElement('input')
  Object.assign(input, { type: 'file', accept: 'image/png,image/jpeg,image/webp,image/gif,image/avif' })
  input.hidden = true
  document.body.append(input)
  button('Open image', () => input.click(), select('actions'))
  input.addEventListener('change', async () => {
    const file = input.files[0]
    input.value = ''
    if (!file) return
    const revision = ++loadRevision
    if (file.size > 25 * 1024 * 1024) return status('Choose an image smaller than 25 MB.')
    try {
      const bitmap = await createImageBitmap(file)
      try {
        const scale = Math.min(1, 2400 / Math.max(bitmap.width, bitmap.height))
        const image = surface(Math.max(1, Math.round(bitmap.width * scale)), Math.max(1, Math.round(bitmap.height * scale)))
        image.getContext('2d').drawImage(bitmap, 0, 0, image.width, image.height)
        if (revision === loadRevision) callback(image, file.name)
      } finally {
        bitmap.close()
      }
    } catch {
      if (revision === loadRevision) status('Could not open that image.')
    }
  })
}

function surface(width = 1000, height = 640) {
  const result = document.createElement('canvas')
  Object.assign(result, { width, height })
  return result
}

function point(event) {
  const bounds = canvas.getBoundingClientRect()
  const scale = Math.min(bounds.width / canvas.width, bounds.height / canvas.height)
  return [
    clamp((event.clientX - bounds.left - (bounds.width - canvas.width * scale) / 2) / scale, 0, canvas.width - 1),
    clamp((event.clientY - bounds.top - (bounds.height - canvas.height * scale) / 2) / scale, 0, canvas.height - 1),
  ]
}

function pointer(onDown, onMove = () => {}, onUp = () => {}) {
  let active
  canvas.classList.add('editable')
  canvas.addEventListener('pointerdown', event => {
    if (active !== undefined || event.button !== 0) return
    active = event.pointerId
    if (event.isTrusted) canvas.setPointerCapture(active)
    onDown(...point(event))
  })
  canvas.addEventListener('pointermove', event => {
    if (event.pointerId === active) onMove(...point(event))
  })
  for (const name of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    canvas.addEventListener(name, event => {
      if (event.pointerId !== active) return
      active = undefined
      onUp(...point(event))
    })
  }
}

function exportAs(callback, extension = 'png') {
  activeExport = callback
  format = extension
  select('format').textContent = `${extension.toUpperCase()} export`
}

function readExport() {
  const value = activeExport()
  if (typeof value === 'string') return Promise.resolve(new TextEncoder().encode(value))
  return new Promise((resolve, reject) => {
    value.toBlob(async blob => {
      if (!blob) return reject(new Error('Could not encode artwork'))
      resolve(new Uint8Array(await blob.arrayBuffer()))
    }, 'image/png')
  })
}

async function saveArtwork(filename, bytes) {
  if (window.desktop) return window.desktop.save(filename, bytes)
  const mime = format === 'css' ? 'text/css;charset=utf-8' : 'image/png'
  const url = URL.createObjectURL(new Blob([bytes], { type: mime }))
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.click()
  setTimeout(() => URL.revokeObjectURL(url), 1000)
  return true
}

async function copyColor(hex) {
  if (window.desktop) return window.desktop.copyColor(hex)
  if (!navigator.clipboard) throw new Error('Clipboard access requires HTTPS or localhost.')
  return navigator.clipboard.writeText(hex)
}

const save = button('Export PNG', async () => {
  const exported = await readExport()
  if (await saveArtwork(`${project.slug}.${format}`, exported)) status(window.desktop ? 'Export saved.' : 'Download started.')
}, select('actions'), true)
exportAs(() => canvas)
const test = mount({ canvas, context, controls, button, group, range, choice, color, photo, pointer, status, detail,
  surface, clamp, exportAs, copyColor })
save.textContent = `Export ${format.toUpperCase()}`

function checksum() {
  const pixels = context.getImageData(0, 0, canvas.width, canvas.height).data
  let hash = 2166136261
  for (let index = 0; index < pixels.length; index += 17) hash = Math.imul(hash ^ pixels[index], 16777619)
  return hash
}

function update(input, value) {
  input.value = value
  input.dispatchEvent(new Event(input.tagName === 'SELECT' ? 'change' : 'input', { bubbles: true }))
}

function clickCanvas(x, y) {
  const bounds = canvas.getBoundingClientRect()
  const scale = Math.min(bounds.width / canvas.width, bounds.height / canvas.height)
  const settings = { bubbles: true, pointerId: 1, button: 0,
    clientX: bounds.left + (bounds.width - canvas.width * scale) / 2 + x * scale,
    clientY: bounds.top + (bounds.height - canvas.height * scale) / 2 + y * scale }
  for (const name of ['pointerdown', 'pointerup']) canvas.dispatchEvent(new PointerEvent(name, settings))
}

window.desktopReady = new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(() => resolve(true))))
window.verifyDesktop = async () => {
  const assert = (value, message) => { if (!value) throw new Error(message) }
  assert(document.querySelector('h1').textContent === project.title, 'Incorrect desktop title')
  const before = checksum()
  await test({ update, clickCanvas, assert })
  assert(checksum() !== before, 'Artwork did not change')
  const bytes = await readExport()
  assert(bytes.length > 15 && (format !== 'png' || bytes[0] === 137 && bytes[1] === 80), 'Invalid export data')
  assert(await window.desktop.save(`${project.slug}.${format}`, bytes), 'Native export bridge failed')
  return 'editing interaction and export verified'
}

// Freeze the rendered result rather than re-running a stochastic or animated model.
function mountComparison(title, suggestion, describe) {
  const plot = document.querySelector('main canvas');
  if (!plot) return;
  const host = document.createElement('section');
  host.setAttribute('aria-label', title);
  host.style.cssText = 'display:block;width:min(94%,68rem);margin:1rem auto 2rem;box-sizing:border-box';
  document.querySelector('main').after(host);
  const panel = host.attachShadow({mode:'open'});
  panel.innerHTML = `
    <style>
      :host{font:inherit}
      article{background:#211b2c;color:#faf6ff;border:1px solid #554569;border-radius:16px;padding:clamp(14px,2vw,24px)}
      h2{font-size:1.16rem;margin:0} p{margin:.5rem 0;color:#decfe9;line-height:1.5}
      nav,div{display:flex;gap:.65rem;flex-wrap:wrap;margin-top:.8rem}
      button{font:inherit;font-weight:650;cursor:pointer;min-height:44px;background:#d5acff;color:#211132;border:1px solid transparent;border-radius:9px;padding:.55rem 1rem}
      button+button{background:#93e8db}button:last-child{background:none;border-color:#806993;color:white}
      button:disabled{opacity:.45;cursor:default}button:focus-visible{outline:3px solid #ffe08e;outline-offset:3px}
      figure{flex:1 1 21rem;min-width:0;margin:0;background:#17131e;border-radius:10px;overflow:hidden}
      canvas{width:100%;height:auto;display:block}figcaption{padding:.8rem;overflow-wrap:anywhere;line-height:1.55;white-space:pre-line}
      b{color:#dfbaff}figure+figure b{color:#93e8db}
      output{display:block;margin-top:.7rem;font-size:.94em;overflow-wrap:anywhere}
    </style>
    <article><h2></h2><p></p>
      <nav aria-label="Capture controls"><button>Capture A</button><button disabled>Capture B</button><button disabled>Clear pair</button></nav>
      <output aria-live="polite"></output><div></div>
    </article>`;
  const find = selector => panel.querySelector(selector);
  find('h2').textContent = title;
  find('p').textContent = suggestion;
  const [first, second, clear] = panel.querySelectorAll('button');
  const results = find('div'), status = find('output');
  let baseline;
  function capture(slot) {
    const error = document.getElementById('error');
    if (error && error.textContent.trim() && !error.hidden) {
      status.textContent = 'Resolve the input error before capturing.';
      return;
    }
    const data = describe();
    const frame = document.createElement('canvas');
    frame.width = plot.width;
    frame.height = plot.height;
    frame.getContext('2d').drawImage(plot, 0, 0);
    frame.setAttribute('aria-hidden','true');
    const entry = document.createElement('figure');
    const caption = document.createElement('figcaption');
    const label = document.createElement('b');
    label.textContent = slot + '  ·  ' + data[0];
    caption.append(label, '\n' + data[1]);
    entry.append(frame, caption);
    if (slot === 'A') {
      baseline = data;
      results.replaceChildren(entry);
      second.disabled = clear.disabled = false;
      status.textContent = 'A saved. Change the experiment above, then capture B. A new A replaces both.';
    } else {
      if (results.children.length > 1) results.lastChild.remove();
      results.append(entry);
      const delta = data[2] - baseline[2];
      status.textContent = Number.isFinite(delta) && baseline[3] === data[3]
        ? 'B − A · ' + data[3] + ' ' + (delta > 0 ? '+' : '') + Number(delta.toPrecision(5))
        : 'Pair saved. Capture B again to try another variation.';
    }
  }
  first.onclick = () => capture('A');
  second.onclick = () => capture('B');
  clear.onclick = () => {
    results.replaceChildren();
    baseline = null;
    second.disabled = clear.disabled = true;
    status.textContent = 'Pair cleared. The active experiment is unchanged.';
  };
}

if (typeof document !== 'undefined') {
  const field = id => document.getElementById(id);
  const value = id => Number(field(id).value);
  const read = id => field(id).textContent.trim();
  mountComparison("Field proofs", "Keep a seed fixed and compare two palettes or flow patterns before exporting.", () => {
    const [seed,paths,bend] = [...field('controls').querySelectorAll('input[type=range]')].map(input => Number(input.value));
    return [read('detail'), 'Curvature ' + bend + ' · ' + [...field('controls').querySelectorAll('select')].map(input => input.value).join(' · '), paths, 'Paths'];
  });
}
