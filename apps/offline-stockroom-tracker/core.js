const isSku = (value         )                  => typeof value === 'string' && /^\d{1,16}$/.test(value);

export function validate(items        )       {
  if (!Array.isArray(items) || items.length > 2000) throw Error('Use at most 2000 items');
  const ids = new Set        ();
  for (const item of items) {
    if (!item || !isSku(item.sku) || ids.has(item.sku) || typeof item.name !== 'string' ||
        !item.name.trim() || item.name.length > 100 ||
        ![item.qty, item.minimum].every(n => Number.isInteger(n) && n >= 0 && n <= 1000000))
      throw Error('Invalid or duplicate stock item. Use a quoted numeric SKU in JSON.');
    ids.add(item.sku);
  }
  return structuredClone(items);
}
const digit=['101000111011101','111010001010111','101110001010111','111011100010101','101000111010111','111010001110101','101110001110101','101000101110111','111010001011101','101110001011101'];
export function barcode(sku       )       {if(!isSku(sku))throw Error('Numeric SKU text required');const edge='100010111011101';return '0000000000'+[edge,...sku.split('').map(d=>digit[+d]),edge].join('0')+'0000000000';}
export function adjust(items       ,sku       ,delta       )       {const next=structuredClone(items),item=next.find(i=>i.sku===sku);if(!item)throw Error('Unknown SKU');item.qty+=delta;return validate(next);}

export function filterItems(items       , query       , reorderOnly        )       {
  const term = query.trim().toLowerCase();
  return items.filter(item => (!reorderOnly || item.qty < item.minimum) &&
    (item.sku.includes(term) || item.name.toLowerCase().includes(term)));
}

export function restock(matches       ){
  const lines=matches.filter(i=>i.minimum>i.qty)
    .map(({sku,name,minimum,qty})=>({sku,name,order:minimum-qty}))
    .sort((a,b)=>b.order-a.order);
  return {lines,units:lines.reduce((total,line)=>total+line.order,0)};
}
