export type ImportRow = Record<string, string>
export type ImportIssue = { row: number; message: string }

const aliases: Record<string, string[]> = {
  nama: ['nama pelanggan', 'nama', 'customer', 'pelanggan'],
  telepon: ['nomor telepon', 'nomer telepon', 'nomor hp', 'no telepon', 'phone', 'telepon'],
  workshop: ['nama workshop', 'wrorkshop', 'workshop', 'terbuka kolaboratif bertumbuh'],
  tanggal: ['tanggal workshop', 'tanggal', 'date'],
  lokasi: ['lokasi workshop', 'lokasi', 'tempat'],
  product: ['product workshop', 'produk workshop', 'product', 'produk'],
  harga: ['harga workshop', 'harga', 'price'],
  catatan: ['kolom 1', 'catatan', 'notes'],
  status_asal: ['status pelanggan', 'status'],
}

const normalizeHeader = (value: string) => value.toLocaleLowerCase('id-ID').normalize('NFD').replace(/[\u0300-\u036f]/g, '').replace(/[^a-z0-9 ]/g, ' ').trim().replace(/\s+/g, ' ')

export function suggestMapping(headers: string[]) {
  return Object.fromEntries(Object.entries(aliases).map(([field, names]) => {
    const index = headers.findIndex((header) => names.includes(normalizeHeader(header)))
    return [field, index < 0 ? '' : headers[index]]
  })) as Record<string, string>
}

export function normalizePhone(input: string): string | null {
  const digits = input.trim().replace(/[\s()+.-]/g, '')
  if (!/^\d+$/.test(digits)) return null
  let normalized = digits
  if (normalized.startsWith('0')) normalized = `62${normalized.slice(1)}`
  else if (normalized.startsWith('8')) normalized = `62${normalized}`
  else if (normalized.startsWith('0062')) normalized = normalized.slice(2)
  if (!/^62\d{8,13}$/.test(normalized)) return null
  return normalized
}

const months: Record<string, string> = { januari: '01', februari: '02', maret: '03', april: '04', mei: '05', juni: '06', juli: '07', agustus: '08', september: '09', oktober: '10', november: '11', desember: '12' }
export function parseIndonesianDate(input: string): string | null {
  const value = input.trim().toLocaleLowerCase('id-ID')
  let match = value.match(/^(\d{1,2})\s+([a-z]+)\s+(\d{4})$/)
  if (match && months[match[2]]) return `${match[3]}-${months[match[2]]}-${match[1].padStart(2, '0')}`
  match = value.match(/^(\d{1,2})[/-](\d{1,2})[/-](\d{4})$/)
  if (match) {
    const [, day, month, year] = match
    const date = new Date(Number(year), Number(month) - 1, Number(day))
    if (date.getFullYear() === Number(year) && date.getMonth() === Number(month) - 1 && date.getDate() === Number(day)) return `${year}-${month.padStart(2, '0')}-${day.padStart(2, '0')}`
  }
  if (/^\d{4}-\d{2}-\d{2}$/.test(value) && !Number.isNaN(Date.parse(`${value}T00:00:00`))) return value
  return null
}

export function validateImportRows(rows: ImportRow[], mapping: Record<string, string>) {
  const seenPhones = new Set<string>()
  const issues: ImportIssue[] = []
  const valid: Array<ImportRow & { phone_e164: string; date_iso: string }> = []
  rows.forEach((row, index) => {
    // Повторные страницы-заголовки игнорируем, реальные пустые строки тоже.
    if (Object.values(row).every((value) => !value?.trim())) return
    const normalizedValues = Object.values(row).map(normalizeHeader)
    if (normalizedValues.includes('nama pelanggan') && normalizedValues.some((value) => value.includes('telepon'))) return
    const nama = row[mapping.nama]?.trim()
    const phone = normalizePhone(row[mapping.telepon] ?? '')
    const date = parseIndonesianDate(row[mapping.tanggal] ?? '')
    const rowIssues: string[] = []
    if (!nama) rowIssues.push('Nama pelanggan wajib diisi.')
    if (!phone) rowIssues.push('Nomor telepon tidak valid; periksa formatnya, nomor tidak diperbaiki otomatis.')
    else if (seenPhones.has(phone)) rowIssues.push('Nomor telepon duplikat di dalam file.')
    if (!date) rowIssues.push('Tanggal workshop tidak dikenali; gunakan format 21 Desember 2025 atau 21/12/2025.')
    if (!row[mapping.workshop]?.trim()) rowIssues.push('Nama workshop wajib dipetakan dan diisi.')
    if (phone) seenPhones.add(phone)
    if (rowIssues.length) issues.push({ row: index + 2, message: rowIssues.join(' ') })
    else valid.push({ ...row, phone_e164: phone!, date_iso: date! })
  })
  return { valid, issues }
}
