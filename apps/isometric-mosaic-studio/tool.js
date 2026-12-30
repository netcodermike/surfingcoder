import { polygon } from './art.js'

const colors = {
  'Lagoon': ['#162943','#21b1a9','#f9a36c','#9e85ed','#ebdfb6'],
  'Marigold': ['#302444','#fe8f6c','#ffc85b','#f875a5','#fff0c1'],
  'Glacier': ['#1e2a44','#81a3ff','#59ceea','#b289de','#dce5f8'],
}

export function mount({ context, choice, button, pointer, detail, group }) {
  let theme = 'Lagoon', paint = 2
  const tiles = []
  for (let row = 0; row < 10; row++) {
    for (let col = 0; col < 12; col++) {
      const x = 62 + col * 80 + (row % 2) * 40, y = 51 + row * 60
      const distance = Math.hypot((x - 500) / 1.6, y - 312)
      tiles.push({ x, y, index: distance < 75 ? 3 : distance < 150 ? 2 : distance < 215 ? 1 : 0 })
    }
  }
  function draw() {
    context.fillStyle = '#171724'
    context.fillRect(0,0,1000,640)
    for (const {x,y,index} of tiles) {
      const palette = colors[theme]
      polygon(context,palette[index],[[x,y-39],[x+37,y],[x,y+39],[x-37,y]])
      polygon(context,'#0c0d2536',[[x,y-39],[x,y+39],[x-37,y]])
      polygon(context,'#f7f1ff27',[[x,y-39],[x+37,y],[x,y-8]])
    }
    detail(`${tiles.length} facets · ${theme}`)
  }
  const palette = choice('Palette', Object.keys(colors), theme, value => { theme = value; draw() })
  choice('Paint color', ['01','02','03','04','05'], '03', value => { paint = Number(value) - 1 })
  let mode='Brush', changed=false
  const paintMode=choice('Paint mode',['Brush','Replace matching'],mode,value=>{mode=value})
  const actions = group()
  let beforeEdit, previousPoint
  const takeSnapshot = () => tiles.map(tile => tile.index)
  function restore() {
    if (!beforeEdit) return
    tiles.forEach((tile, index) => { tile.index = beforeEdit[index] })
    beforeEdit = undefined
    undo.disabled = true
    draw()
  }
  const undo = button('Undo edit', restore, actions)
  undo.disabled = true
  function beginEdit() {
    beforeEdit = takeSnapshot()
    undo.disabled = false
  }
  button('Invert colors', () => { beginEdit(); for (const tile of tiles) tile.index = 4 - tile.index; draw() }, actions)
  button('Clear', () => { beginEdit(); for (const tile of tiles) tile.index = 0; draw() }, actions)
  const stamp = (x,y) => {
    const tile = tiles.find(item => Math.abs(x - item.x) / 37 + Math.abs(y - item.y) / 39 <= 1)
    if (!tile || tile.index === paint) return
    if (!changed) { beginEdit(); changed=true }
    if (mode === 'Replace matching') {
      const original=tile.index
      for (const item of tiles) if(item.index===original) item.index=paint
    } else tile.index = paint
  }
  const drag = (x, y) => {
    const [fromX, fromY] = previousPoint
    const steps = Math.max(1, Math.ceil(Math.hypot(x - fromX, y - fromY) / 12))
    for (let i = 1; i <= steps; i++) stamp(fromX + (x - fromX) * i / steps, fromY + (y - fromY) * i / steps)
    previousPoint = [x, y]
    draw()
  }
  pointer((x, y) => { changed=false; previousPoint = [x,y]; drag(x,y) }, (x,y)=>{ if(mode==='Brush') drag(x,y) })
  draw()
  return ({ update, clickCanvas, assert }) => {
    update(palette, 'Glacier')
    clickCanvas(62,51)
    assert(theme === 'Glacier' && tiles[0].index === 2, 'Mosaic paint failed')
    drag(222, 51)
    assert(tiles[1].index === 2 && tiles[2].index === 2, 'Fast drag skipped facets')
    undo.click()
    assert(tiles.slice(0, 3).every(tile => tile.index === 0), 'Undo failed to restore the whole drag')
    clickCanvas(62, 51)
    const saved=takeSnapshot()
    update(paintMode,'Replace matching')
    clickCanvas(142,51)
    assert(tiles.every(tile=>tile.index!==0),'Did not replace all matching facets')
    clickCanvas(0,0)
    undo.click()
    assert(takeSnapshot().join()===saved.join(),'Empty click lost undo')
  }
}
