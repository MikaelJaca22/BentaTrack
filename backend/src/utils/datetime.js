// SQLite stores datetime('now') values in UTC as "YYYY-MM-DD HH:MM:SS" with no
// zone marker. The API exposes them as ISO 8601 UTC ("...:SSZ") so clients can
// parse them unambiguously and render the viewer's local time. Without the
// marker, JavaScript would interpret the string as local time and show the
// wrong instant (for example, a PHT user would see acceptance 8 hours early).
export function toIsoUtc(value) {
  if (value === null || value === undefined || value === '') return null;
  const s = String(value).trim();
  if (/^\d{4}-\d{2}-\d{2} \d{2}:\d{2}:\d{2}(?:\.\d+)?$/.test(s)) {
    return `${s.replace(' ', 'T')}Z`;
  }
  return s;
}
