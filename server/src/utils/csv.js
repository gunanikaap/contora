// RFC 4180 CSV serialisation. Small helper — avoids pulling in a csv-stringify
// dependency for what amounts to ~20 lines of quoting logic.
//
// - Fields containing ",", '"', "\r", or "\n" are wrapped in double quotes
// - Embedded double quotes become ""
// - Lines end with CRLF per the spec (Excel-friendly)
// - A UTF-8 BOM (﻿) is prepended by default so Excel on Windows opens
//   unicode rows (accented chars, em dashes, emoji) without mojibake

function serialiseField(value) {
  if (value === null || value === undefined) return '';
  const s = typeof value === 'string' ? value : String(value);
  if (/[",\r\n]/.test(s)) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

export function toCsv(rows, { headers, bom = true } = {}) {
  if (!Array.isArray(rows)) throw new TypeError('toCsv expects an array of rows');
  const cols = headers ?? (rows[0] ? Object.keys(rows[0]) : []);
  const out = [];
  out.push(cols.map(serialiseField).join(','));
  for (const row of rows) {
    out.push(cols.map((c) => serialiseField(row[c])).join(','));
  }
  const body = out.join('\r\n');
  return (bom ? '﻿' : '') + body + '\r\n';
}
