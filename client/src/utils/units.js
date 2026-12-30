export const UNIT_GROUPS = [
  {
    group: 'Count & Packaging',
    units: [
      { value: 'PCS', label: 'PCS — Pieces' },
      { value: 'NOS', label: 'NOS — Numbers' },
      { value: 'UNIT', label: 'UNIT — Units' },
      { value: 'PAIR', label: 'PAIR — Pairs' },
      { value: 'SET', label: 'SET — Sets' },
      { value: 'DOZ', label: 'DOZ — Dozen (12)' },
      { value: 'PKT', label: 'PKT — Packet' },
      { value: 'BOX', label: 'BOX — Box' },
      { value: 'CTN', label: 'CTN — Carton' },
      { value: 'CASE', label: 'CASE — Case' },
      { value: 'BAG', label: 'BAG — Bag' },
      { value: 'BTL', label: 'BTL — Bottle' },
      { value: 'CAN', label: 'CAN — Can' },
      { value: 'TIN', label: 'TIN — Tin' },
      { value: 'JAR', label: 'JAR — Jar' },
      { value: 'TUBE', label: 'TUBE — Tube' },
      { value: 'STRIP', label: 'STRIP — Strip' },
      { value: 'TAB', label: 'TAB — Tablets' },
      { value: 'CAP', label: 'CAP — Capsules' },
      { value: 'SHEET', label: 'SHEET — Sheet' },
      { value: 'REAM', label: 'REAM — Ream' },
      { value: 'PAD', label: 'PAD — Pad' },
      { value: 'BOOK', label: 'BOOK — Book' },
      { value: 'BUNDLE', label: 'BUNDLE — Bundle' },
      { value: 'ROLL', label: 'ROLL — Roll' },
      { value: 'DRUM', label: 'DRUM — Drum' },
    ],
  },
  {
    group: 'Weight',
    units: [
      { value: 'KG', label: 'KG — Kilogram' },
      { value: 'GM', label: 'GM — Gram' },
      { value: 'MG', label: 'MG — Milligram' },
      { value: 'QTL', label: 'QTL — Quintal' },
      { value: 'TON', label: 'TON — Metric Ton' },
    ],
  },
  {
    group: 'Volume',
    units: [
      { value: 'LTR', label: 'LTR — Litre' },
      { value: 'ML', label: 'ML — Millilitre' },
      { value: 'CBM', label: 'CBM — Cubic Metre' },
    ],
  },
  {
    group: 'Length & Area',
    units: [
      { value: 'MTR', label: 'MTR — Metre' },
      { value: 'CM', label: 'CM — Centimetre' },
      { value: 'MM', label: 'MM — Millimetre' },
      { value: 'FEET', label: 'FEET — Feet' },
      { value: 'INCH', label: 'INCH — Inch' },
      { value: 'SQFT', label: 'SQFT — Square Feet' },
      { value: 'SQM', label: 'SQM — Square Metre' },
    ],
  },
  {
    group: 'Service & Time',
    units: [
      { value: 'HRS', label: 'HRS — Hours' },
      { value: 'DAY', label: 'DAY — Days' },
      { value: 'MON', label: 'MON — Months' },
      { value: 'YR', label: 'YR — Years' },
      { value: 'JOB', label: 'JOB — Job / Task' },
      { value: 'SVC', label: 'SVC — Service' },
    ],
  },
];

export const UNIT_OPTIONS = UNIT_GROUPS.flatMap((g) =>
  g.units.map((u) => ({ ...u, group: g.group }))
);

export const UNIT_CODES = new Set(UNIT_OPTIONS.map((u) => u.value));

export const SECONDARY_UNIT_OPTIONS = [
  { value: '', label: 'None (No secondary unit)' },
  ...UNIT_OPTIONS,
];
