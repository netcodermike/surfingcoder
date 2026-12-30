import { polygon } from './art.js'

export function mount({ context, surface, choice, range, color, button, detail, exportAs }) {
  let motif = 'Petals', repeats = 4, turn = 18, ink = '#ffbe83', ground = '#28314d'
  let guides = false, layout = 'Straight repeat'
  const source = surface(360, 360)
  const tile = surface(360, 360)
  const ctx = tile.getContext('2d')
  function mark(x, y, size, secondary) {
    ctx.save()
    ctx.translate(x,y)
    ctx.rotate(turn * Math.PI / 180)
    const fill = secondary ? '#83dcc3' : ink
    if (motif === 'Diamonds') {
      polygon(ctx, fill, [[0,-size], [size*.53,0], [0,size], [-size*.53,0]])
      polygon(ctx, ground, [[0,-size*.45], [size*.25,0], [0,size*.45], [-size*.25,0]])
    } else if (motif === 'Arches') {
      ctx.lineWidth = size * .12
      ctx.strokeStyle = fill
      for (const radius of [.35,.58,.82,1]) {
        ctx.beginPath()
        ctx.arc(0, 12, size * radius, Math.PI, 0)
        ctx.stroke()
      }
    } else {
      for (let i = 0; i < 4; i++) {
        ctx.rotate(Math.PI / 2)
        ctx.fillStyle = fill
        ctx.beginPath()
        ctx.ellipse(0, size * .56, size * .21, size * .46, 0, 0, Math.PI * 2)
        ctx.fill()
      }
      ctx.fillStyle = '#faf0be'
      ctx.beginPath(); ctx.arc(0,0,size*.12,0,Math.PI*2); ctx.fill()
    }
    ctx.restore()
  }
  function draw() {
    ctx.fillStyle = ground
    ctx.fillRect(0,0,360,360)
    for (const x of [0,360]) for (const y of [0,360]) mark(x,y,94,true)
    mark(180,180,112,false)
    ctx.fillStyle = '#f8eac188'
    for (const x of [90,270]) for (const y of [90,270]) {
      ctx.beginPath(); ctx.arc(x,y,6,0,Math.PI*2); ctx.fill()
    }
    if (layout === 'Reflected repeat') {
      source.getContext('2d').drawImage(tile,0,0)
      for (const x of [1,-1]) for (const y of [1,-1]) {
        ctx.save()
        ctx.translate(x < 0 ? 360 : 0, y < 0 ? 360 : 0)
        ctx.scale(x,y)
        ctx.drawImage(source,0,0,180,180)
        ctx.restore()
      }
    }
    const boundary = index => Math.round(index * context.canvas.width / repeats)
    const rows = Math.ceil(context.canvas.height * repeats / context.canvas.width)
    for (let col = 0; col < repeats; col++) {
      for (let row = 0; row < rows; row++) {
        const x = boundary(col), y = boundary(row)
        context.drawImage(tile, x, y, boundary(col + 1) - x, boundary(row + 1) - y)
      }
    }
    if (guides) {
      context.strokeStyle = '#fff7d4a0'
      context.setLineDash([7, 5])
      context.beginPath()
      for (let col = 1; col < repeats; col++) {
        const x = boundary(col) + .5
        context.moveTo(x, 0); context.lineTo(x, context.canvas.height)
      }
      for (let row = 1; row < rows; row++) {
        const y = boundary(row) + .5
        context.moveTo(0, y); context.lineTo(context.canvas.width, y)
      }
      context.stroke()
      context.setLineDash([])
    }
    detail(`${repeats} tiles across · 360 × 360 px master`)
  }
  const kind = choice('Motif', ['Petals','Diamonds','Arches'], motif, value => { motif = value; draw() })
  const mode = choice('Repeat layout', ['Straight repeat','Reflected repeat'],layout,value=>{ layout=value; draw() })
  const count = range('Repeats across', 2, 8, repeats, value => { repeats = value; draw() })
  range('Motif rotation', 0, 90, turn, value => { turn = value; draw() })
  color('Motif color', ink, value => { ink = value; draw() })
  color('Background', ground, value => { ground = value; draw() })
  const toggle = button('Tile boundaries', () => {
    guides = !guides
    toggle.setAttribute('aria-pressed', String(guides))
    draw()
  })
  toggle.setAttribute('aria-pressed', 'false')
  exportAs(() => tile)
  draw()
  return ({ update, assert }) => {
    update(kind, 'Arches')
    update(count, '6')
    const png = tile.toDataURL()
    const pixel = context.getImageData(167, 100, 1, 1).data.join()
    assert(pixel === [...ctx.getImageData(0, 216, 1, 1).data].join(), 'Tile boundary blended with the preview background')
    toggle.click()
    assert(toggle.getAttribute('aria-pressed') === 'true' && tile.toDataURL() === png, 'Guides changed the exported tile')
    update(mode,'Reflected repeat')
    assert(tile.toDataURL() !== png,'Reflected export did not change')
    const pixelAt = (x,y)=>ctx.getImageData(x,y,1,1).data.join()
    for (let x=10;x<180;x+=13) assert(pixelAt(x,70) === pixelAt(359-x,289),'Broken mirror symmetry')
    update(mode,'Straight repeat')
    assert(tile.toDataURL() === png,'Original motif did not return')
  }
}
