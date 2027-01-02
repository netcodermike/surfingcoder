// Keep the solver's tolerance and sort without changing model row indices.
export function inspectLimits(rows, filter) {
  return rows.filter(r => filter === 'all' || Boolean(r.binding) === (filter === 'tight'))
    .sort((a,b) => Math.abs(b.dual) - Math.abs(a.dual));
}
