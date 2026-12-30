import * as XLSX from 'xlsx';

export function exportRowsToSheet(rows, columns, filename = 'export', format = 'xlsx') {
  const cleanData = rows.map((row, idx) => {
    const out = { '#': idx + 1 };
    for (const col of columns) {
      if (col.exportable === false) continue;
      const val = typeof col.exportValue === 'function' ? col.exportValue(row) : row[col.key];
      out[col.label] = val ?? '';
    }
    return out;
  });

  const ws = XLSX.utils.json_to_sheet(cleanData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  if (format === 'csv') {
    XLSX.writeFile(wb, `${filename}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${filename}.xlsx`);
  }
}
