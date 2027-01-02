export function analyze({pattern,runs}, includeCounts=false) {
  if(typeof pattern!=='string'||!/^[?#.]{1,18}$/.test(pattern)||!Array.isArray(runs)||
     runs.length>18||Array.from(runs).some(n=>!Number.isInteger(n)||n<1||n>18))
    throw new Error('Invalid row or clue')
  const n=pattern.length
  const solutions=[]
  function place(i,prefix) {
    if(i===runs.length) {
      const row=prefix.padEnd(n,'.')
      if([...pattern].every((c,j)=>c==='?'||c===row[j]))solutions.push(row)
      return
    }
    const remaining=runs.slice(i).reduce((a,b)=>a+b,0)+runs.length-i-1
    const width=runs[i]
    for(let start=prefix.length;start+remaining<=n;start++) {
      const next=prefix.padEnd(start,'.')+'#'.repeat(width)+(i+1<runs.length?'.':'')
      if([...next].every((c,j)=>pattern[j]==='?'||pattern[j]===c))place(i+1,next)
    }
  }
  place(0,'')
  const forced=solutions.length?[...solutions[0]].map((c,i)=>solutions.every(row=>row[i]===c)?c:'?').join(''):null
  const result={count:solutions.length,forced,examples:solutions.slice(0,5)}
  if(includeCounts)result.filled=[...pattern].map((_,i)=>solutions.reduce((n,row)=>n+Number(row[i]==='#'),0))
  return result
}
