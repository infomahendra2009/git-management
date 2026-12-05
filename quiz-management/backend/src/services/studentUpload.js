import ExcelJS from 'exceljs';
import { parse as parseCsv } from 'csv-parse/sync';

const normalizeHeader = (value) => String(value ?? '').trim().toLowerCase().replace(/[\s_-]/g, '');

function readCell(cell) {
  const value = cell.value;
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.toISOString();
  if (typeof value === 'object') {
    if ('formula' in value || 'sharedFormula' in value) {
      throw new Error(`Formulas are not supported (cell ${cell.address})`);
    }
    if (Array.isArray(value.richText)) return value.richText.map((part) => part.text).join('');
    if (value.text !== undefined) return String(value.text);
    if (value.result !== undefined) return String(value.result);
    throw new Error(`Unsupported value in cell ${cell.address}`);
  }
  return String(value);
}

function csvRecords(buffer) {
  let headers = [];
  const rows = parseCsv(buffer.toString('utf8'), {
    columns: (columns) => {
      headers = columns.map(normalizeHeader);
      return headers;
    },
    skip_empty_lines: true,
    bom: true,
  });
  return {
    headers,
    records: rows.map((record, index) => ({
      data: Object.fromEntries(Object.entries(record).map(([header, value]) => [
        header,
        header === 'password' ? value : String(value ?? '').trim(),
      ])),
      rowNumber: index + 2,
    })),
  };
}

async function xlsxRecords(buffer) {
  const workbook = new ExcelJS.Workbook();
  await workbook.xlsx.load(buffer);
  const worksheet = workbook.worksheets[0];
  if (!worksheet) throw new Error('The workbook contains no worksheets');

  const headerRow = worksheet.getRow(1);
  const headers = Array.from({ length: headerRow.cellCount }, (_, index) => normalizeHeader(readCell(headerRow.getCell(index + 1))));
  if (!headers.some(Boolean)) throw new Error('The first worksheet must contain a header row');

  const records = [];
  for (let rowNumber = 2; rowNumber <= worksheet.rowCount; rowNumber++) {
    const row = worksheet.getRow(rowNumber);
    const data = {};
    headers.forEach((header, index) => {
      if (header) {
        const value = readCell(row.getCell(index + 1));
        data[header] = header === 'password' ? value : value.trim();
      }
    });
    if (Object.values(data).some((value) => value !== '')) records.push({ data, rowNumber });
  }
  return { headers, records };
}

export async function parseStudentUpload(filename, buffer) {
  const extension = String(filename).toLowerCase().split('.').pop();
  if (extension === 'csv') return csvRecords(buffer);
  if (extension === 'xlsx') return xlsxRecords(buffer);
  throw new Error('Choose a CSV or XLSX file');
}

export function rollNoFromRecord(record) {
  const rollNos = [record.rollno, record.rollnumber, record.usercode]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);
  const unique = [...new Set(rollNos)];
  if (unique.length > 1) return { error: 'rollNo and userCode contain different values' };
  return { rollNo: unique[0] };
}

export function parseMustChangePassword(value) {
  const normalized = String(value ?? '').trim().toLowerCase();
  if (['yes', 'y', 'true', '1'].includes(normalized)) return true;
  if (['no', 'n', 'false', '0'].includes(normalized)) return false;
  return undefined;
}

export async function buildStudentTemplate() {
  const workbook = new ExcelJS.Workbook();
  const worksheet = workbook.addWorksheet('Students');
  worksheet.columns = [
    { header: 'name', key: 'name', width: 26 },
    { header: 'email', key: 'email', width: 32 },
    { header: 'phone', key: 'phone', width: 22, style: { numFmt: '@' } },
    { header: 'rollNo', key: 'rollNo', width: 18, style: { numFmt: '@' } },
    { header: 'password', key: 'password', width: 22, style: { numFmt: '@' } },
  ];
  worksheet.getRow(1).font = { bold: true };
  worksheet.addRow({
    name: 'Aarav Sharma',
    email: 'aarav@example.com',
    phone: '+919876543210',
    rollNo: 'STU0001',
    password: '',
  });
  worksheet.views = [{ state: 'frozen', ySplit: 1 }];
  return Buffer.from(await workbook.xlsx.writeBuffer());
}
