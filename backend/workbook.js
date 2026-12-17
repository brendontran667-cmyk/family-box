import { zipSync, strToU8 } from 'fflate'
const esc = (value) =>
  String(value ?? '')
    .replace(/[\x00-\x08\x0b-\x1f]/g, '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
export function workbook(rows) {
  const ns = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main'
  const rel = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships'
  const links = (type, target) =>
    '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="' +
    rel +
    '/' +
    type +
    '" Target="' +
    target +
    '"/></Relationships>'
  const types = 'application/vnd.openxmlformats-officedocument.spreadsheetml.'
  const table = rows
    .map(
      (row) =>
        '<row>' +
        row
          .map((v) =>
            Number.isFinite(v)
              ? '<c><v>' + v + '</v></c>'
              : '<c t="inlineStr"><is><t>' + esc(v) + '</t></is></c>',
          )
          .join('') +
        '</row>',
    )
    .join('')
  const files = {
    '[Content_Types].xml':
      '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="' +
      types +
      'sheet.main+xml"/><Override PartName="/xl/worksheets/sheet1.xml" ContentType="' +
      types +
      'worksheet+xml"/></Types>',
    '_rels/.rels': links('officeDocument', 'xl/workbook.xml'),
    'xl/_rels/workbook.xml.rels': links('worksheet', 'worksheets/sheet1.xml'),
    'xl/workbook.xml':
      '<workbook xmlns="' +
      ns +
      '" xmlns:r="' +
      rel +
      '"><sheets><sheet name="Doanh thu" sheetId="1" r:id="rId1"/></sheets></workbook>',
    'xl/worksheets/sheet1.xml':
      '<worksheet xmlns="' +
      ns +
      '"><cols><col min="1" max="15" width="23" customWidth="1"/></cols><sheetData>' +
      table +
      '</sheetData></worksheet>',
  }
  return zipSync(Object.fromEntries(Object.entries(files).map(([k, v]) => [k, strToU8(v)])))
}
