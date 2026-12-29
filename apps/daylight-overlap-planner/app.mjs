import { mountNotebook } from './notebook.mjs';
export function clockMinute(time) {
  if (!/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(time)) throw new RangeError('Use times between 00:00 and 23:59.');
  return Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
}
const dayMinute = 1440;
const createClock = zone => new Intl.DateTimeFormat('en-GB', { hour: '2-digit', minute: '2-digit', hourCycle: 'h23', timeZone: zone });
function utcTime(date) {
  const value = Date.parse(date + 'T00:00:00Z');
  if (!Number.isFinite(value) || new Date(value).toISOString().slice(0, 10) !== date)
    throw new RangeError('Choose a valid UTC date.');
  return value;
}
const contains = (minute, start, end) => start < end ? minute >= start && minute < end : minute >= start || minute < end;
export function windowSlots(date, zone, from, to) {
  const midnight = utcTime(date);
  const formatter = createClock(zone);
  const start = clockMinute(from), end = clockMinute(to);
  if (start === end) return Array(dayMinute).fill(false);
  return Array.from({ length: dayMinute }, (_, slot) => {
    const local = formatter.format(midnight + slot * 60000);
    return contains(clockMinute(local), start, end);
  });
}
export function ranges(slots) {
  const result = [];
  let start = -1;
  for (let index = 0; index <= slots.length; index++) {
    if (slots[index] && start < 0) start = index;
    if (!slots[index] && start >= 0) {
      result.push([start, index]);
      start = -1;
    }
  }
  return result;
}
const fmtUtc = minute => String(Math.floor(minute / 60)).padStart(2, '0') + ':' + String(minute % 60).padStart(2, '0');

export function localRange(date, zone, [start, end]) {
  const format = new Intl.DateTimeFormat('en-GB', { month: 'short', day: 'numeric', hour: '2-digit',
    minute: '2-digit', hourCycle: 'h23', timeZone: zone, timeZoneName: 'shortOffset' });
  const midnight = utcTime(date);
  const a = midnight + start * 60000, b = midnight + end * 60000;
  return format.format(a) + ' – ' + format.format(b);
}

if (typeof document !== 'undefined') {
  const get = id => document.getElementById(id);
  const zones = ['America/New_York', 'America/Chicago', 'America/Los_Angeles', 'America/Halifax', 'America/Sao_Paulo',
    'Europe/London', 'Europe/Paris', 'Africa/Johannesburg', 'Asia/Dubai', 'Asia/Kolkata', 'Asia/Kathmandu',
    'Asia/Singapore', 'Asia/Tokyo', 'Australia/Sydney', 'Pacific/Auckland', 'UTC'];
  for (const [id, value] of [['zone-a', zones[0]], ['zone-b', 'Europe/Paris']]) {
    get(id).append(...zones.map(zone => new Option(zone.replaceAll('_', ' '), zone)));
    get(id).value = value;
  }
  function update() {
    const date = get('date').value;
    if (!date || !get('settings').checkValidity()) {
      delete get('reading').dataset.minutes;
      get('reading').textContent = 'Choose a UTC date and set start and end times for both windows.';
      for (const id of ['row-a', 'row-b', 'shared']) get(id).replaceChildren();
      get('overlap-list').replaceChildren();
      return;
    }
    const zoneA = get('zone-a').value, zoneB = get('zone-b').value;
    const a = windowSlots(date, zoneA, get('from-a').value, get('to-a').value);
    const b = windowSlots(date, zoneB, get('from-b').value, get('to-b').value);
    const shared = a.map((value, index) => value && b[index]);
    for (const [id, data] of [['row-a', a], ['row-b', b], ['shared', shared]]) {
      const track = get(id);
      track.replaceChildren(...ranges(data).map(([start, end]) => {
        const bar = document.createElement('span');
        bar.style.left = (100 * start / dayMinute) + '%';
        bar.style.width = (100 * (end - start) / dayMinute) + '%';
        return bar;
      }));
    }
    const total = shared.filter(Boolean).length;
    get('reading').dataset.minutes = total;
    get('reading').textContent = total ? Math.floor(total / 60) + ' h ' + total % 60 + ' min together' : 'No overlap on this UTC date';
    get('overlap-list').replaceChildren(...ranges(shared).map(([start, end]) => {
      const item = document.createElement('li');
      item.textContent = fmtUtc(start) + '–' + fmtUtc(end) + ' UTC';
      for (const zone of [zoneA, zoneB]) {
        const local = document.createElement('span');
        local.textContent = zone.replaceAll('_', ' ') + ' · ' + localRange(date, zone, [start, end]);
        item.append(local);
      }
      return item;
    }));
  }
  get('today').addEventListener('click', () => {
    get('date').value = new Date().toISOString().slice(0, 10);
    update();
  });
  get('settings').addEventListener('input', update);
  get('settings').addEventListener('submit', event => event.preventDefault());
  update();
}

if (typeof document !== 'undefined') {
  mountNotebook("Overlap planner log", "Compare a pair of working windows on different dates, including daylight saving transitions.", "daylight-overlap-planner", () => {
    const fields = {};
    const labels = {
      "UTC date": "date",
      "Zone A": "zone-a",
      "Start A": "from-a",
      "End A": "to-a",
      "Zone B": "zone-b",
      "Start B": "from-b",
      "End B": "to-b",
      "Together": "reading",
      "Local windows": "overlap-list"
    };
    for (const [name,id] of Object.entries(labels)) {
      const node = document.getElementById(id);
      if (!node) continue;
      if (node.matches('input,textarea') && !node.disabled && (!node.validity.valid || (node.type === 'number' && !node.value))) return null;
      fields[name] = node.tagName === 'SELECT' ? node.selectedOptions[0]?.textContent ?? '—'
        : (node.value ?? node.innerText).trim();
    }
    const statsPanel = document.querySelector('#stats,#metrics');
    if (statsPanel) {
      for (const term of statsPanel.querySelectorAll('dt')) {
        fields[term.textContent.trim()] = term.nextElementSibling.textContent.trim();
      }
      if (!statsPanel.querySelector('dt')) return null;
    }
    fields['Overlap minutes'] = document.getElementById('reading').dataset.minutes;
    if (!fields['Overlap minutes']) return null;
    return Object.fromEntries(Object.entries(fields).map(([label,value]) => [label,String(value)]));
  });
}
