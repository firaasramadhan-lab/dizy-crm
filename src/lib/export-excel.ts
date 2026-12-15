export type CustomerExcelRow = {
  nama: string
  phone_e164: string
  status: string
  consent_whatsapp: boolean
  catatan: string
  created_at: string
}

const escapeXml = (value: string) => value
  .replace(/&/g, '&amp;')
  .replace(/</g, '&lt;')
  .replace(/>/g, '&gt;')
  .replace(/"/g, '&quot;')
  .replace(/'/g, '&apos;')

const cell = (value: string | number | boolean, style = '') => {
  const text = String(value)
  const type = typeof value === 'number' ? 'Number' : 'String'
  return `<Cell${style ? ` ss:StyleID="${style}"` : ''}><Data ss:Type="${type}">${escapeXml(text)}</Data></Cell>`
}

export function downloadCustomerExcel(rows: CustomerExcelRow[]) {
  const headers = ['Nama Pelanggan', 'Nomor Telepon', 'Status', 'Izin WhatsApp', 'Catatan', 'Tanggal Ditambahkan']
  const xmlRows = [
    `<Row>${headers.map((header) => cell(header, 'Header')).join('')}</Row>`,
    ...rows.map((row) => `<Row>${[
      cell(row.nama),
      cell(`+${row.phone_e164}`),
      cell(row.status),
      cell(row.consent_whatsapp ? 'Ya' : 'Belum'),
      cell(row.catatan),
      cell(row.created_at),
    ].join('')}</Row>`),
  ]

  const xml = `<?xml version="1.0"?><?mso-application progid="Excel.Sheet"?>
<Workbook xmlns="urn:schemas-microsoft-com:office:spreadsheet"
 xmlns:o="urn:schemas-microsoft-com:office:office"
 xmlns:x="urn:schemas-microsoft-com:office:excel"
 xmlns:ss="urn:schemas-microsoft-com:office:spreadsheet">
 <Styles>
  <Style ss:ID="Default" ss:Name="Normal"><Alignment ss:Vertical="Bottom"/><Borders/><Font/><Interior/><NumberFormat/><Protection/></Style>
  <Style ss:ID="Header"><Interior ss:Color="#8064BD" ss:Pattern="Solid"/><Font ss:Color="#FFFFFF" ss:Bold="1"/><Alignment ss:Vertical="Center"/></Style>
 </Styles>
 <Worksheet ss:Name="Database Pelanggan"><Table>
  <Column ss:Width="180"/><Column ss:Width="145"/><Column ss:Width="110"/><Column ss:Width="120"/><Column ss:Width="280"/><Column ss:Width="150"/>
  ${xmlRows.join('\n')}
 </Table></Worksheet>
</Workbook>`

  const blob = new Blob(['\\ufeff', xml], { type: 'application/vnd.ms-excel;charset=utf-8' })
  const url = URL.createObjectURL(blob)
  const anchor = document.createElement('a')
  anchor.href = url
  anchor.download = `dizy-database-pelanggan-${new Date().toISOString().slice(0, 10)}.xls`
  document.body.appendChild(anchor)
  anchor.click()
  anchor.remove()
  URL.revokeObjectURL(url)
}
