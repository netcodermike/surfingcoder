import { landscape, fit } from './art.js'

const ratios = { 'Square · 1:1': 1, 'Landscape · 16:9': 16 / 9, 'Portrait · 4:5': 4 / 5, 'Classic · 3:2': 3 / 2 }

export const outputSize = (width, height, border) =>
  [Math.max(1, Math.round(width)) + 2 * border, Math.max(1, Math.round(height)) + 2 * border]

export function frameEdges([x, y, width, height], inset) {
  if (inset <= 0) return []
  return [
    [x - inset, y - inset, width + 2 * inset, inset],
    [x - inset, y + height, width + 2 * inset, inset],
    [x - inset, y, inset, height],
    [x + width, y, inset, height],
  ]
}

export function mount({ context, surface, choice, color, range, photo, pointer, button, group, detail, status, clamp, exportAs }) {
  let source = landscape(surface), ratio = 1, zoom = 1.18, border = 12, borderColor = '#f5dfc0'
  let center = [.55, .5], layout, guides = true

  const anchors=['Free','Top left','Top','Top right','Left','Center','Right','Bottom left','Bottom','Bottom right']
  let anchor='Free'
  function crop() {
    const w = Math.min(source.width, source.height * ratio) / zoom
    const h = w / ratio
    if (anchor!=='Free') {
      const index=anchors.indexOf(anchor)-1
      return [(source.width-w)*(index%3)/2,(source.height-h)*Math.floor(index/3)/2,w,h]
    }
    return [clamp(center[0] * source.width - w / 2, 0, source.width - w),
      clamp(center[1] * source.height - h / 2, 0, source.height - h), w, h]
  }
  function draw() {
    context.fillStyle = '#151523'
    context.fillRect(0, 0, 1000, 640)
    layout = fit(context, source, 1000, 640)
    const [x, y, w, h] = crop()
    const scale = layout.w / source.width
    const box = [layout.x + x * scale, layout.y + y * scale, w * scale, h * scale]
    context.fillStyle = '#110c1bb5'
    context.beginPath()
    context.rect(0, 0, 1000, 640)
    context.rect(...box)
    context.fill('evenodd')
    context.fillStyle = borderColor
    for (const edge of frameEdges(box, border * scale)) context.fillRect(...edge)
    if (guides) {
      context.strokeStyle = '#fff9'
      context.lineWidth = 1
      if (!border) context.strokeRect(...box)
      for (const t of [1 / 3, 2 / 3]) {
        context.beginPath()
        context.moveTo(box[0] + box[2] * t, box[1])
        context.lineTo(box[0] + box[2] * t, box[1] + box[3])
        context.moveTo(box[0], box[1] + box[3] * t)
        context.lineTo(box[0] + box[2], box[1] + box[3] * t)
        context.stroke()
      }
    }
    detail(outputSize(w, h, border).join(' × ') + ' export')
  }
  const aspect = choice('Crop ratio', Object.keys(ratios), 'Square · 1:1', value => { ratio = ratios[value]; draw() })
  range('Zoom (%)', 100, 300, 118, value => { zoom = value / 100; draw() })
  range('Frame (px)', 0, 55, border, value => { border = value; draw() })
  color('Frame color', borderColor, value => { borderColor = value; draw() })
  const position=choice('Crop anchor',anchors,anchor,value=>{
    const [x,y,w,h]=crop()
    center=[(x+w/2)/source.width,(y+h/2)/source.height]
    anchor=value
    draw()
  })
  const actions = group()
  button('Center crop', () => { center = [.5, .5]; anchor=position.value='Center'; draw() }, actions)
  const grid = button('Rule-of-thirds guides', () => {
    guides = !guides
    grid.setAttribute('aria-pressed', String(guides))
    draw()
  }, actions)
  grid.setAttribute('aria-pressed', 'true')
  const aim = (x, y) => {
    anchor=position.value='Free'
    center = [(x - layout.x) / layout.w, (y - layout.y) / layout.h]
    draw()
  }
  pointer(aim, aim, aim)
  photo((image, filename) => { source = image; anchor=position.value='Center'; center = [.5, .5]; status(filename); draw() })
  exportAs(() => {
    const [x,y,w,h] = crop()
    const [width, height] = outputSize(w, h, border)
    const output = surface(width, height)
    const ctx = output.getContext('2d')
    if (border) {
      ctx.fillStyle = borderColor
      ctx.fillRect(0, 0, output.width, output.height)
    }
    ctx.drawImage(source, x, y, w, h, border, border, width - 2 * border, height - 2 * border)
    return output
  })
  status('Sample landscape')
  draw()
  return ({ update, clickCanvas, assert }) => {
    update(aspect, 'Landscape · 16:9')
    clickCanvas(630, 310)
    const [, , w, h] = crop()
    assert(Math.abs(w / h - 16 / 9) < 1e-9, 'Incorrect crop ratio')
    update(position,'Bottom right')
    const [left,top,width,height]=crop()
    assert(Math.abs(left+width-source.width)<1e-6 && Math.abs(top+height-source.height)<1e-6,'Edge alignment failed')
    update(position,'Free')
    assert(Math.abs(crop()[0]-left)<1e-6,'Jump on release')
    update(position,'Top left')
    assert(crop()[0]===0 && crop()[1]===0,'Wrong origin')
  }
}
