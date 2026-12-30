import { landscape, fit } from './art.js'

export function histogram(data) {
  const bins = Array.from({ length: 3 }, () => new Uint32Array(64))
  for (let i = 0; i < data.length; i += 4) {
    if (data[i + 3] === 0) continue
    bins[0][data[i] >> 2]++
    bins[1][data[i + 1] >> 2]++
    bins[2][data[i + 2] >> 2]++
  }
  return bins
}

export function mount({ context, surface, range, photo, button, group, detail, status, exportAs }) {
  let source = landscape(surface), name = 'Sample landscape'
  const initial = { brightness: 104, contrast: 109, saturation: 119, warmth: 0 }
  const values = { ...initial }
  let compare = true, split = 50, clipping = false
  const mask = surface()
  const report = document.createElement('p')
  report.setAttribute('role','status')
  report.hidden=true
  const edited = surface()

  function draw() {
    edited.width = source.width
    edited.height = source.height
    const output = edited.getContext('2d', { willReadFrequently: true })
    output.filter = `brightness(${values.brightness}%) contrast(${values.contrast}%) saturate(${values.saturation}%) sepia(${values.warmth}%)`
    output.drawImage(source, 0, 0)
    context.fillStyle = '#151523'
    context.fillRect(0, 0, 1000, 640)
    const box = fit(context, edited, 1000, 520)
    if (compare) {
      const divide = box.w * split / 100
      context.save()
      context.beginPath()
      context.rect(box.x, box.y, divide, box.h)
      context.clip()
      context.drawImage(source, box.x, box.y, box.w, box.h)
      context.restore()
      context.fillStyle = '#f8e8ff'
      context.fillRect(box.x + divide - 1, box.y, 2, box.h)
    }
    const data = output.getImageData(0, 0, edited.width, edited.height).data
    if (clipping) {
      mask.width=edited.width
      mask.height=edited.height
      const overlay=mask.getContext('2d')
      const pixels=overlay.createImageData(mask.width,mask.height)
      let shadows=0,lights=0,visible=0
      for(let i=0;i<data.length;i+=4){
        if (!data[i+3]) continue
        visible++
        const low=Math.min(data[i],data[i+1],data[i+2])===0
        const high=Math.max(data[i],data[i+1],data[i+2])===255
        if(low) shadows++
        if(high) lights++
        if(low||high) {
          pixels.data[i]=high?255:40
          pixels.data[i+1]=60
          pixels.data[i+2]=low?255:60
          pixels.data[i+3]=220
        }
      }
      overlay.putImageData(pixels,0,0)
      context.save()
      const offset=compare?box.w*split/100:0
      context.beginPath()
      context.rect(box.x+offset,box.y,box.w-offset,box.h)
      context.clip()
      context.drawImage(mask,box.x,box.y,box.w,box.h)
      context.restore()
      report.textContent='Full edit · '+visible+' visible pixels · blue shadows '+shadows+' · red highlights '+lights+' · pink counts in both'
    }
    const bins = histogram(data)
    const peak = Math.max(1, ...bins[0], ...bins[1], ...bins[2])
    for (let channel = 0; channel < 3; channel++) {
      context.beginPath()
      bins[channel].forEach((count, i) => context.lineTo(32 + i * 14.8, 612 - count / peak * 68))
      context.lineWidth = 2.6
      context.strokeStyle = ['#ff859a','#8ce8ba','#89b7ff'][channel]
      context.stroke()
    }
    detail(`${source.width} × ${source.height} · ${compare ? split + '% before' : 'Edited'}`)
  }

  const inputs = Object.fromEntries(Object.keys(values).map(key => [
    key, range(key[0].toUpperCase() + key.slice(1), key === 'warmth' ? 0 : 30, key === 'warmth' ? 100 : 200,
      values[key], value => { values[key] = value; draw() }),
  ]))
  const divider = range('Before image (%)', 5, 95, split, value => { split = value; draw() })
  const actions = group()
  const toggle = button('Hide comparison', () => {
    compare = !compare
    divider.disabled = !compare
    toggle.textContent = compare ? 'Hide comparison' : 'Show comparison'
    draw()
  }, actions)
  const check=button('Clipping check',()=>{
    clipping=!clipping
    check.setAttribute('aria-pressed',String(clipping))
    report.hidden=!clipping
    draw()
  },actions)
  check.setAttribute('aria-pressed','false')
  actions.after(report)
  const reset=button('Reset', () => {
    if(!compare) toggle.click()
    if(clipping) check.click()
    for (const [key, input] of Object.entries(inputs)) {
      input.value = initial[key]
      input.previousElementSibling.textContent = initial[key]
    }
    Object.assign(values, initial)
    split = 50
    divider.value = split
    divider.previousElementSibling.textContent = split
    draw()
  }, actions)
  photo((image, filename) => { source = image; name = filename; status(name); draw() })
  exportAs(() => edited)
  status(name)
  draw()
  return ({ update, assert }) => {
    update(inputs.saturation, 42)
    assert(values.saturation === 42 && edited.width === source.width, 'Tone update failed')
    update(divider, 65)
    assert(split === 65, 'Comparison divider did not move')
    const original=edited.toDataURL()
    check.click()
    assert(!report.hidden && report.textContent.includes('visible pixels') && original===edited.toDataURL(),'Clipping changed export')
    toggle.click()
    reset.click()
    assert(compare && !clipping && !divider.disabled,'Reset lost comparison')
    update(inputs.saturation,53)
  }
}
