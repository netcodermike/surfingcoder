'use strict';

function geometry(points, includeGeometry) {
  if (!Array.isArray(points) || points.length < 3 || points.length > 1000 ||
      points.some(point => !Array.isArray(point) || point.length !== 2 ||
        point.some(value => !Number.isFinite(value) || Math.abs(value) > 1e7)))
    throw new Error('Provide 3 to 1,000 finite [x,y] vertices with magnitude at most 1e7');
  const [originX,originY]=points[0];
  let twice=0,momentX=0,momentY=0;
  for(let i=0;i<points.length;i++) {
    const [x,y]=points[i], [nextX,nextY]=points[(i+1)%points.length];
    const ax=x-originX, ay=y-originY, bx=nextX-originX, by=nextY-originY;
    const cross=ax*by-ay*bx;
    twice+=cross;
    if(includeGeometry) { momentX+=(ax+bx)*cross; momentY+=(ay+by)*cross; }
  }
  const area=Math.abs(twice)/2;
  if(!includeGeometry || !area) return {area};
  const xs=points.map(([x])=>x), ys=points.map(([,y])=>y);
  return {area,centroid:[originX+momentX/(3*twice),originY+momentY/(3*twice)],
    bounds:{min:[Math.min(...xs),Math.min(...ys)],max:[Math.max(...xs),Math.max(...ys)]}};
}

function analyze(data) {
  const {pieces, tolerance = 1e-6, includeGeometry = false} = data;
  if (typeof includeGeometry !== 'boolean') throw new Error('includeGeometry must be a boolean');
  const target = geometry(data.target,includeGeometry);
  const targetArea = target.area;
  if (!targetArea || !Array.isArray(pieces) || !pieces.length || pieces.length > 1000 ||
      !Number.isFinite(tolerance) || tolerance < 0) throw new Error('Provide a nondegenerate target and one to 1,000 pieces');
  const breakdown = pieces.map(piece => {
    if (typeof piece.name !== 'string' || !piece.name.trim()) throw new Error('Each piece needs a name');
    const measured = geometry(piece.points,includeGeometry);
    const pieceArea = measured.area;
    if (!pieceArea) throw new Error('Piece has zero area');
    return {name: piece.name, ...measured, percentOfTarget: Number((100 * pieceArea / targetArea).toFixed(3))};
  });
  const combinedArea = breakdown.reduce((sum, piece) => sum + piece.area, 0);
  const difference = combinedArea - targetArea;
  const result={targetArea, combinedArea, difference, matches: Math.abs(difference) <= tolerance, breakdown};
  if(includeGeometry) result.targetGeometry=target;
  return result;
}

if (typeof module !== 'undefined') module.exports = analyze;
