'use strict';

function choose(n,k) {
  if(k<0||k>n)return 0
  let count=1
  for(let i=1;i<=Math.min(k,n-k);i++)count=count*(n-i+1)/i
  return Math.round(count)
}
function analyze({cards,marked,draw,target}) {
  if (![cards,marked,draw,target].every(Number.isInteger)||cards<1||cards>52||
      marked<0||marked>cards||draw<0||draw>cards||target<0||target>draw)
    throw new Error('Deck and draw counts are out of range')
  const allHands=choose(cards,draw)
  const distribution = Array.from({length:draw+1}, (_, count) => {
    const ways = choose(marked,count)*choose(cards-marked,draw-count)
    return {count,ways,probability:ways/allHands}
  })
  const ways = distribution[target].ways
  const atLeastWays = distribution.slice(target).reduce((sum, row) => sum + row.ways, 0)
  return {ways,allHands,probability:ways/allHands,atLeastWays,atLeastProbability:atLeastWays/allHands,distribution}
}

if (typeof module !== 'undefined') module.exports = analyze;
