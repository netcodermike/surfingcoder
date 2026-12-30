import { polygon } from './art.js'

const palettes = {
  'Sunset': ['#243553','#f4b074','#e87572','#f7e4b8'],
  'Tidepool': ['#17334c','#7fbdb1','#4f83ae','#e0e9be'],
  'Berry': ['#36224b','#b26fbc','#ef829e','#f9d6bc'],
}

export function mount({ context, surface, choice, range, button, pointer, detail, exportAs }) {
  let palette = 'Sunset', count = 6, cells = [], seams = true
  const quilt = surface(600,600)
  const ctx = quilt.getContext('2d')
  const history=[]
  let mode='One block'
  function reset() {
    history.length=0
    undo.disabled=true
    cells = Array.from({ length: count * count }, (_, index) => {
      const x = index % count, y = Math.floor(index / count)
      return (x < count / 2 ? 0 : 1) + (y < count / 2 ? 0 : 2) + (x + y) % 2
    })
    draw()
  }
  function draw() {
    const size = 600 / count
    const colors = palettes[palette]
    ctx.fillStyle = colors[0]
    ctx.fillRect(0, 0, quilt.width, quilt.height)
    cells.forEach((turn, index) => {
      const x = index % count, y = Math.floor(index / count)
      ctx.save()
      ctx.translate((x + .5) * size, (y + .5) * size)
      ctx.rotate(turn * Math.PI / 2)
      ctx.fillStyle = colors[(x + y) % 2]
      ctx.fillRect(-size / 2, -size / 2, size, size)
      polygon(ctx, colors[2 + ((x + y) % 2)], [[-size/2,-size/2],[size/2,-size/2],[-size/2,size/2]])
      ctx.strokeStyle = '#0c112749'
      ctx.lineWidth = 1
      if (seams) ctx.strokeRect(-size/2,-size/2,size,size)
      ctx.restore()
    })
    context.fillStyle = '#191828'
    context.fillRect(0,0,1000,640)
    context.drawImage(quilt,200,20)
    detail(`${count} × ${count} blocks · 600 px square`)
  }
  const fabric = choice('Fabric palette', Object.keys(palettes), palette, value => { palette = value; draw() })
  const blocks = range('Blocks per side', 4, 10, count, value => { count = value; reset() })
  const rotate=choice('Rotate',['One block','Whole row','Whole column'],mode,value=>{mode=value})
  const undo=button('Undo turn',()=>{
    if(!history.length)return
    cells=history.pop()
    undo.disabled=!history.length
    draw()
  })
  button('Reset layout', reset)
  const guide = button('Seam guides', () => {
    seams = !seams
    guide.setAttribute('aria-pressed', String(seams))
    draw()
  })
  guide.setAttribute('aria-pressed', 'true')
  pointer((x,y) => {
    if (x < 200 || x >= 800 || y < 20 || y >= 620) return
    const index = Math.floor((y - 20) * count / 600) * count + Math.floor((x - 200) * count / 600)
    history.push(cells.slice())
    if(history.length>50) history.shift()
    undo.disabled=false
    cells=cells.map((v,i)=>{
      const turn=mode==='Whole row' ? Math.floor(index/count)===Math.floor(i/count) :
        mode==='Whole column' ? index%count===i%count : i===index
      return turn?(v+1)%4:v
    })
    draw()
  })
  exportAs(() => quilt)
  reset()
  return ({ update, clickCanvas, assert }) => {
    update(blocks, '7')
    update(fabric, 'Berry')
    guide.click()
    const first = quilt.toDataURL()
    update(fabric, 'Tidepool')
    update(fabric, 'Berry')
    assert(quilt.toDataURL() === first, 'Fractional cell edges retained previous palette')
    guide.click()
    assert(quilt.toDataURL() !== first, 'Seam guide did not affect export')
    const before = cells[0]
    clickCanvas(235,55)
    assert(cells[0] === (before + 1) % 4, 'Quilt block did not rotate')
    for (const value of ['Whole row','Whole column']) {
      update(rotate,value)
      const old=cells.slice()
      clickCanvas(235,55)
      assert(cells.filter((v,i)=>v!==old[i]).length===count,'Incorrect turn count')
      undo.click()
      assert(old.join()===cells.join(),'Group undo failed')
    }
  }
}
