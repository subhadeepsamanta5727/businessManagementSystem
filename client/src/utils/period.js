export const BUSINESS_TYPE_OPTIONS = [
  { value: 'proprietorship', label: 'Sole Proprietorship' },
  { value: 'partnership', label: 'Partnership Firm' },
  { value: 'llp', label: 'LLP (Limited Liability Partnership)' },
  { value: 'pvt_ltd', label: 'Private Limited Company (Pvt. Ltd.)' },
  { value: 'public_ltd', label: 'Public Limited Company' },
  { value: 'opc', label: 'One Person Company (OPC)' },
  { value: 'other', label: 'HUF / Trust / Other' },
];

export const BUSINESS_TYPE_LABELS = Object.fromEntries(
  BUSINESS_TYPE_OPTIONS.map((o) => [o.value, o.label])
);

const SHORT_MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

export function formatYMD(date) {
  const y = date.getFullYear();
  const m = String(date.getMonth() + 1).padStart(2, '0');
  const d = String(date.getDate()).padStart(2, '0');
  return `${y}-${m}-${d}`;
}

export function getFyStartYear(date = new Date()) {
  return date.getMonth() >= 3 ? date.getFullYear() : date.getFullYear() - 1;
}

export function getFyQuarter(date = new Date()) {
  return Math.floor(((date.getMonth() + 9) % 12) / 3) + 1;
}

export function getMonthsInFy(fyStart, currentMonthKey) {
  return Array.from({ length: 12 }, (_, idx) => {
    const calMonth = (3 + idx) % 12;
    const calYear = idx < 9 ? fyStart : fyStart + 1;
    const key = `${calYear}-${String(calMonth + 1).padStart(2, '0')}`;
    return {
      value: key,
      label: `${SHORT_MONTHS[calMonth]} ${calYear}${key === currentMonthKey ? ' (This Month)' : ''}`,
      from: formatYMD(new Date(calYear, calMonth, 1)),
      to: formatYMD(new Date(calYear, calMonth + 1, 0)),
    };
  });
}

export function getQuartersInFy(fyStart, currentFyStart, currentQ) {
  const defs = [
    { q: 1, title: `Q1 (Apr – Jun ${fyStart})`, startMonth: 3, startYear: fyStart, endMonth: 5, endYear: fyStart },
    { q: 2, title: `Q2 (Jul – Sep ${fyStart})`, startMonth: 6, startYear: fyStart, endMonth: 8, endYear: fyStart },
    { q: 3, title: `Q3 (Oct – Dec ${fyStart})`, startMonth: 9, startYear: fyStart, endMonth: 11, endYear: fyStart },
    { q: 4, title: `Q4 (Jan – Mar ${fyStart + 1})`, startMonth: 0, startYear: fyStart + 1, endMonth: 2, endYear: fyStart + 1 },
  ];
  return defs.map((d) => ({
    value: d.q,
    label: `${d.title}${fyStart === currentFyStart && d.q === currentQ ? ' (This Quarter)' : ''}`,
    from: formatYMD(new Date(d.startYear, d.startMonth, 1)),
    to: formatYMD(new Date(d.endYear, d.endMonth + 1, 0)),
  }));
}

export function getYearPresets(currentFyStart, currentCalYear) {
  const fyItems = [currentFyStart + 1, currentFyStart, currentFyStart - 1, currentFyStart - 2, currentFyStart - 3].map((fy) => ({
    value: `FY:${fy}`,
    label: `FY ${fy}-${String((fy + 1) % 100).padStart(2, '0')} (Apr ${fy} – Mar ${fy + 1})${fy === currentFyStart ? ' (This Year)' : ''}`,
    from: `${fy}-04-01`,
    to: `${fy + 1}-03-31`,
  }));
  const cyItems = [currentCalYear, currentCalYear - 1, currentCalYear - 2].map((cy) => ({
    value: `CY:${cy}`,
    label: `Calendar Year ${cy} (Jan – Dec ${cy})${cy === currentCalYear ? ' (Current CY)' : ''}`,
    from: `${cy}-01-01`,
    to: `${cy}-12-31`,
  }));
  return [...fyItems, ...cyItems];
}
