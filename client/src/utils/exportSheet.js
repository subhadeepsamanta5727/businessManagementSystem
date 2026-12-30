export async function exportRowsToSheet(rows, columnsOrFilename, filenameOrFormat = 'export', format = 'xlsx') {
  const hasColumns = Array.isArray(columnsOrFilename);
  const resolvedFilename = hasColumns ? filenameOrFormat : columnsOrFilename || 'export';
  const resolvedFormat = hasColumns ? format : filenameOrFormat || 'xlsx';

  const cleanData = hasColumns
    ? rows.map((row, idx) => {
        const out = { '#': idx + 1 };
        for (const col of columnsOrFilename) {
          if (col.exportable === false) continue;
          const val = typeof col.exportValue === 'function' ? col.exportValue(row) : row[col.key];
          out[col.label] = val ?? '';
        }
        return out;
      })
    : rows;

  const XLSX = await import('xlsx');
  const ws = XLSX.utils.json_to_sheet(cleanData);
  const wb = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(wb, ws, 'Sheet1');
  if (resolvedFormat === 'csv') {
    XLSX.writeFile(wb, `${resolvedFilename}.csv`, { bookType: 'csv' });
  } else {
    XLSX.writeFile(wb, `${resolvedFilename}.xlsx`);
  }
}
