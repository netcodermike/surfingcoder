import { landscape, fit } from './art.js'

const toHex = rgb => '#' + rgb.map(channel => channel.toString(16).padStart(2, '0')).join('')
const distance = (left, right) => left.reduce((total, channel, index) => total + (channel - right[index]) ** 2, 0)

export function sampleSize(width, height) {
  const scale = Math.min(1, 160 / Math.max(width, height))
  return [Math.max(1, Math.round(width * scale)), Math.max(1, Math.round(height * scale))]
}

export function extractPalette(bytes, count) {
  const bins = new Map()
  for (let i = 0; i < bytes.length; i += 4) {
    if (bytes[i + 3] < 128) continue
    const rgb = [bytes[i], bytes[i + 1], bytes[i + 2]]
    const key = rgb.map(channel => channel >> 4).join('/')
    const entry = bins.get(key) ?? { count: 0, sum: [0, 0, 0] }
    entry.count++
    rgb.forEach((channel, index) => { entry.sum[index] += channel })
    bins.set(key, entry)
  }
  const ranked = [...bins.values()].sort((a, b) => b.count - a.count)
    .map(item => ({ rgb: item.sum.map(channel => Math.round(channel / item.count)), count: item.count }))
  const colors = []
  for (const { rgb } of ranked) {
    if (colors.every(other => distance(other, rgb) >= 38 ** 2)) colors.push(rgb)
    if (colors.length === count) break
  }
  for (const { rgb } of ranked) {
    if (colors.length === count) break
    if (colors.every(other => distance(other, rgb) > 0)) colors.push(rgb)
  }
  const totals = colors.map(() => 0)
  let pixels = 0
  for (const { rgb, count: frequency } of ranked) {
    let nearest = 0
    for (let index = 1; index < colors.length; index++) {
      if (distance(colors[index], rgb) < distance(colors[nearest], rgb)) nearest = index
    }
    totals[nearest] += frequency
    pixels += frequency
  }
  return colors.map((rgb, index) => ({ hex: toHex(rgb), share: totals[index] / pixels }))
}

export function contrast(a,b) {
  function luminance(hex) {
    if (!/^#[a-f0-9]{6}$/i.test(hex)) throw Error('Use six-digit hex colors')
    const channels = hex.slice(1).match(/../g).map(pair => {
      const x = parseInt(pair,16)/255
      return x <= .04045 ? x/12.92 : ((x+.055)/1.055)**2.4
    })
    return channels[0]*.2126 + channels[1]*.7152 + channels[2]*.0722
  }
  const x=luminance(a), y=luminance(b)
  return (Math.max(x,y)+.05)/(Math.min(x,y)+.05)
}

export function mount({ context, surface, range, photo, button, controls, detail, status, exportAs, copyColor }) {
  let source = landscape(surface), count = 6, palette = []
  const list = document.createElement('div')
  list.className = 'swatch-list'
  const colors = range('Palette size', 3, 9, count, value => { count = value; draw() })
  const sampleText=document.createElement('div')
  sampleText.id='contrast-preview'
  sampleText.style.cssText='padding:14px;border-radius:9px;font-size:19px;font-weight:bold'
  sampleText.textContent='Morning light'
  const score=document.createElement('output')
  score.id='contrast-score'
  const [ink,paper]=['Text','Background'].map(label=>{
    const field=document.createElement('label')
    field.className='field'
    const select=document.createElement('select')
    field.append(label,select)
    controls.append(field)
    select.onchange=preview
    return select
  })
  controls.append(sampleText,score,list)

  function preview(){
    sampleText.hidden=!palette.length
    if(!palette.length){ score.textContent=''; return }
    sampleText.style.color=ink.value
    sampleText.style.background=paper.value
    const ratio=contrast(ink.value,paper.value)
    const grade=ratio>=4.5?'AA normal text':ratio>=3?'AA large text only':'Below AA text thresholds'
    score.textContent=ratio.toFixed(2)+':1 · '+grade
  }

  function draw() {
    const [width, height] = sampleSize(source.width, source.height)
    const sample = surface(width, height)
    const ctx = sample.getContext('2d', { willReadFrequently: true })
    ctx.imageSmoothingEnabled = false
    ctx.drawImage(source, 0, 0, width, height)
    palette = extractPalette(ctx.getImageData(0, 0, width, height).data, count)
    context.fillStyle = '#161623'
    context.fillRect(0,0,1000,640)
    fit(context, source, 1000, 485)
    for(const select of [ink,paper]){
      select.replaceChildren(...palette.map(({hex})=>new Option(hex.toUpperCase(),hex)))
      select.disabled=!palette.length
    }
    if(palette.length)paper.value=palette.reduce((best,{hex})=>
      contrast(ink.value,hex)>contrast(ink.value,best)?hex:best,ink.value)
    preview()
    list.replaceChildren()
    palette.forEach(({ hex, share }, index) => {
      const width = 1000 / palette.length
      context.fillStyle = hex
      context.fillRect(width * index, 499, width + 1, 141)
      const item = button(hex.toUpperCase() + ' · ' + (share * 100).toFixed(1) + '%', async () => {
        await copyColor(hex)
        status(`Copied ${hex.toUpperCase()}`)
      }, list)
      const marker = document.createElement('i')
      marker.style.background = hex
      item.prepend(marker)
    })
    detail(palette.length ? `${palette.length} distinct swatches` : 'No opaque pixels to sample')
  }
  photo((image, filename) => { source = image; status(filename); draw() })
  exportAs(() => [':root {', ...palette.map(({ hex }, i) => `  --photo-color-${i + 1}: ${hex};`), '}', ''].join('\n'), 'css')
  status('Sample landscape')
  draw()
  return ({ update, assert }) => {
    update(colors, 4)
    assert(list.childElementCount === 4 && palette.length === 4, 'Wrong palette size')
  }
}
