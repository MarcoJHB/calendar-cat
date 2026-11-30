// Reads one or more Google Calendar "secret iCal" links and returns the
// timed events between two dates, with recurring events expanded.
const fs = require('fs');
const IcalExpander = require('ical-expander');

async function loadIcs(source) {
  // Local files are only used for testing (CAT_ICS).
  if (process.env.CAT_ICS) {
    if (source.startsWith('file://')) return fs.readFileSync(new URL(source), 'utf8');
    if (!/^(https?|webcal):\/\//i.test(source)) return fs.readFileSync(source, 'utf8');
  }
  const url = source.replace(/^webcal:\/\//i, 'https://');
  let res;
  try {
    res = await fetch(url, { headers: { 'User-Agent': 'CalendarCat/1.0' } });
  } catch (_) {
    throw new Error("Couldn't reach your calendar. Check your internet connection.");
  }
  if (res.status === 404 || res.status === 403 || res.status === 401) {
    throw new Error("Google doesn't recognise that link any more. Copy the secret address again from Google Calendar settings.");
  }
  if (!res.ok) throw new Error(`Your calendar didn't load (error ${res.status}). I'll try again in 5 minutes.`);
  const text = await res.text();
  if (!text.includes('BEGIN:VCALENDAR')) {
    throw new Error('That link isn\'t a calendar. Use the "Secret address in iCal format" from Google Calendar settings.');
  }
  return text;
}

function isCancelled(component) {
  const status = component.getFirstPropertyValue('status');
  return status && String(status).toUpperCase() === 'CANCELLED';
}

function expand(icsText, start, end) {
  const expander = new IcalExpander({ ics: icsText, maxIterations: 2000 });
  const { events, occurrences } = expander.between(start, end);
  const out = [];
  for (const e of events) {
    if (isCancelled(e.component) || e.startDate.isDate) continue; // skip all-day + cancelled
    out.push({ title: e.summary || '(no title)', start: e.startDate.toJSDate(), end: e.endDate.toJSDate() });
  }
  for (const o of occurrences) {
    if (isCancelled(o.item.component) || o.startDate.isDate) continue;
    out.push({ title: o.item.summary || '(no title)', start: o.startDate.toJSDate(), end: o.endDate.toJSDate() });
  }
  return out;
}

async function getEvents(sources, start, end) {
  const all = [];
  const errors = [];
  for (const src of sources) {
    try {
      all.push(...expand(await loadIcs(src), start, end));
    } catch (err) {
      errors.push(err.message || String(err));
    }
  }
  all.sort((a, b) => a.start - b.start);
  // Drop exact duplicates (same block in two calendars).
  const seen = new Set();
  const events = all.filter((e) => {
    const key = `${e.title}|${+e.start}|${+e.end}`;
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
  return { events, errors };
}

module.exports = { getEvents };
