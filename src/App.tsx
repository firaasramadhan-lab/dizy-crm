import { useEffect, useState, type FormEvent } from 'react'
import { HashRouter, NavLink, Route, Routes, useLocation } from 'react-router-dom'
import { Activity, ArrowDownToLine, ArrowUpRight, Bell, CalendarDays, Check, ChevronDown, CircleHelp, ClipboardList, Gift, LayoutDashboard, LogOut, Menu, MessageCircle, MoreHorizontal, Plus, Search, Settings, ShieldCheck, Sparkles, Users, X } from 'lucide-react'
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts'
import Papa from 'papaparse'
import { readSheet } from 'read-excel-file/browser'
import { supabase, supabaseConfigured, type Customer, type Workshop } from './lib/supabase'
import { normalizePhone, suggestMapping, validateImportRows, type ImportRow } from './lib/import-utils'
import { downloadCustomerExcel } from './lib/export-excel'
import './App.css'

type Profile = { id: string; nama: string; role: 'admin' | 'staff' }
type Registration = { id: string; customer_id: string; workshop_id: string; workshops?: Workshop; customers?: Customer }
const menu = [
  { to: '/', label: 'Ringkasan', icon: LayoutDashboard, end: true },
  { to: '/customers', label: 'Pelanggan', icon: Users },
  { to: '/workshops', label: 'Workshop', icon: CalendarDays },
  { to: '/import', label: 'Impor data', icon: ArrowDownToLine },
  { to: '/whatsapp', label: 'WhatsApp', icon: MessageCircle },
]
const rupiah = (value: number | null) => value == null ? 'Belum diatur' : new Intl.NumberFormat('id-ID', { style: 'currency', currency: 'IDR', maximumFractionDigits: 0 }).format(value)
const formatDate = (value: string) => new Date(`${value}T00:00:00`).toLocaleDateString('id-ID', { day: 'numeric', month: 'short', year: 'numeric' })
const currentTimeMs = () => Date.now()

function LoginScreen({ onLogin, onPasswordReset }: { onLogin: (email: string, password: string) => Promise<void>; onPasswordReset: (email: string) => Promise<void> }) {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [error, setError] = useState('')
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => { event.preventDefault(); setBusy(true); setError(''); try { await onLogin(email, password) } catch (e) { setError(e instanceof Error ? e.message : 'Tidak dapat masuk. Periksa kembali akun Anda.') } finally { setBusy(false) } }
  const resetPassword = async () => {
    setError(''); setNotice('')
    if (!email.trim()) { setError('Masukkan email akun undangan terlebih dahulu.'); return }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) { setError('Masukkan alamat email yang valid.'); return }
    setBusy(true)
    try { await onPasswordReset(email.trim()); setNotice('Jika akun undangan cocok, tautan untuk mengatur kata sandi akan dikirim ke email tersebut.') } catch (e) { setError(e instanceof Error ? e.message : 'Tautan pengaturan kata sandi tidak dapat dikirim.') } finally { setBusy(false) }
  }
  return <main className="login-page"><div className="login-art"><div className="brand"><span className="brand-mark">d</span><span>dizy<span className="brand-dot">.</span>id</span></div><div className="art-copy"><span className="eyebrow">RUANG KERJA TIM</span><h1>Merawat hubungan,<br /><em>merangkai cerita.</em></h1><p>Semua relasi pelanggan dan perjalanan workshop dalam satu tempat.</p><div className="art-orbit orbit-one"/><div className="art-orbit orbit-two"/><div className="art-bead bead-one"/><div className="art-bead bead-two"/><div className="art-bead bead-three"/></div><span className="login-foot">CRM untuk komunitas kreatif</span></div><div className="login-form-wrap"><form className="login-form" onSubmit={submit}><span className="eyebrow">SELAMAT DATANG KEMBALI</span><h2>Masuk ke akun</h2><p className="muted">Gunakan akun tim yang sudah diundang admin.</p><label>Email<input type="email" autoComplete="username" required value={email} onChange={(e) => setEmail(e.target.value)} placeholder="nama@email.com" /></label><label>Kata sandi<input type="password" autoComplete="current-password" required value={password} onChange={(e) => setPassword(e.target.value)} placeholder="Masukkan kata sandi" /></label>{error && <div className="alert error">{error}</div>}{notice && <div className="alert info">{notice}</div>}<button className="button primary full" disabled={busy}>{busy ? 'Memeriksa akun…' : 'Masuk'}<ArrowUpRight size={17} /></button><button type="button" className="text-link" disabled={busy} onClick={() => void resetPassword()}>Belum punya atau lupa kata sandi? Atur ulang lewat email</button><div className="secure-note"><ShieldCheck size={16} /> Akses khusus anggota tim dizy.id</div></form></div></main>
}

function PasswordRecoveryScreen({ onSave, onComplete }: { onSave: (password: string) => Promise<void>; onComplete: () => void }) {
  const [password, setPassword] = useState('')
  const [confirm, setConfirm] = useState('')
  const [error, setError] = useState('')
  const [busy, setBusy] = useState(false)
  const submit = async (event: FormEvent) => {
    event.preventDefault()
    if (password !== confirm) { setError('Konfirmasi kata sandi belum sama.'); return }
    setBusy(true); setError('')
    try { await onSave(password); onComplete() } catch (e) { setError(e instanceof Error ? e.message : 'Kata sandi tidak dapat diperbarui.') } finally { setBusy(false) }
  }
  return <main className="login-page"><div className="login-art"><div className="brand"><span className="brand-mark">d</span><span>dizy<span className="brand-dot">.</span>id</span></div><div className="art-copy"><span className="eyebrow">AKUN TIM DIZY.ID</span><h1>Satu langkah lagi,<br /><em>lalu mulai bekerja.</em></h1><p>Buat kata sandi baru untuk mengakses ruang kerja CRM.</p></div><span className="login-foot">CRM untuk komunitas kreatif</span></div><div className="login-form-wrap"><form className="login-form" onSubmit={(event) => void submit(event)}><span className="eyebrow">PENGATURAN AKUN</span><h2>Buat kata sandi</h2><p className="muted">Gunakan sedikitnya 8 karakter.</p><label>Kata sandi baru<input type="password" autoComplete="new-password" minLength={8} required value={password} onChange={(e) => setPassword(e.target.value)} /></label><label>Ulangi kata sandi<input type="password" autoComplete="new-password" minLength={8} required value={confirm} onChange={(e) => setConfirm(e.target.value)} /></label>{error && <div className="alert error">{error}</div>}<button className="button primary full" disabled={busy}>{busy ? 'Menyimpan…' : 'Simpan kata sandi'}<ArrowUpRight size={17} /></button></form></div></main>
}

function AppShell({ profile, onLogout }: { profile: Profile; onLogout: () => void }) {
  const location = useLocation()
  const [mobileMenu, setMobileMenu] = useState(false)
  const title = menu.find((item) => item.to === location.pathname)?.label ?? (location.pathname.startsWith('/customers/') ? 'Detail pelanggan' : 'Pengaturan')
  return <div className="app-shell"><aside className={`sidebar ${mobileMenu ? 'sidebar-open' : ''}`}><div className="brand"><span className="brand-mark">d</span><span>dizy<span className="brand-dot">.</span>id</span></div><div className="workspace-chip"><span className="workspace-avatar">d</span><span><b>dizy.id workshop</b><small>Ruang kerja tim</small></span><ChevronDown size={15} /></div><div className="nav-caption">MENU UTAMA</div><nav>{menu.map(({ to, label, icon: Icon, end }) => <NavLink key={to} to={to} end={end} onClick={() => setMobileMenu(false)} className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`}><Icon size={18} strokeWidth={1.8} /><span>{label}</span>{label === 'WhatsApp' && <span className="nav-count">•</span>}</NavLink>)}</nav><div className="sidebar-bottom"><NavLink to="/settings" className={({ isActive }) => `nav-link ${isActive ? 'active' : ''}`} onClick={() => setMobileMenu(false)}><Settings size={18} /><span>Pengaturan</span></NavLink><div className="sidebar-help"><div className="help-icon"><CircleHelp size={18} /></div><b>Perlu bantuan?</b><p>Panduan singkat untuk tim dizy.id.</p><button onClick={() => window.open('https://supabase.com/docs', '_blank', 'noopener,noreferrer')}>Buka panduan <ArrowUpRight size={13} /></button></div><div className="user-card"><div className="user-avatar">{profile.nama.slice(0, 1).toUpperCase()}</div><span className="user-info"><b>{profile.nama}</b><small>{profile.role === 'admin' ? 'Administrator' : 'Anggota tim'}</small></span><button aria-label="Keluar" className="icon-button" onClick={onLogout}><LogOut size={17} /></button></div></div></aside><main className="main-area"><header className="topbar"><button className="mobile-toggle icon-button" aria-label="Buka menu" onClick={() => setMobileMenu(!mobileMenu)}><Menu size={20} /></button><div className="breadcrumb">Ruang kerja <span>/</span> <b>{title}</b></div><div className="top-actions"><span className="today-label">{new Date().toLocaleDateString('id-ID', { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' })}</span><button className="icon-button notification" aria-label="Notifikasi"><Bell size={18} /><i /></button><div className="top-avatar">{profile.nama.slice(0, 1).toUpperCase()}</div></div></header><div className="page-content"><Routes><Route path="/" element={<Dashboard profile={profile} />} /><Route path="/customers" element={<CustomersPage />} /><Route path="/customers/:id" element={<CustomerDetail />} /><Route path="/workshops" element={<WorkshopsPage profile={profile} />} /><Route path="/import" element={<ImportPage />} /><Route path="/whatsapp" element={<WhatsAppPage profile={profile} />} /><Route path="/settings" element={<SettingsPage profile={profile} />} /></Routes><footer className="page-footer"><span>© {new Date().getFullYear()} dizy.id</span><span>Merangkai pengalaman yang berarti <Sparkles size={13} /></span></footer></div></main>{mobileMenu && <button className="scrim" aria-label="Tutup menu" onClick={() => setMobileMenu(false)} />}</div>
}

function Dashboard({ profile }: { profile: Profile }) {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [workshops, setWorkshops] = useState<Workshop[]>([])
  const [registrations, setRegistrations] = useState<Registration[]>([])
  const [error, setError] = useState('')
  useEffect(() => { let alive = true; const load = async () => { if (!supabase) return; const [c, w, r] = await Promise.all([supabase.from('customers').select('*'), supabase.from('workshops').select('*').order('tanggal', { ascending: false }), supabase.from('registrations').select('id,customer_id,workshop_id,workshops(*)')]); if (!alive) return; if (c.error || w.error || r.error) { setError(c.error?.message ?? w.error?.message ?? r.error?.message ?? 'Gagal memuat data'); return } setCustomers(c.data ?? []); setWorkshops(w.data ?? []); setRegistrations(r.data as unknown as Registration[] ?? []) }; void load(); return () => { alive = false } }, [])
  const participantsByMonth = Array.from({ length: 7 }, (_, index) => { const month = (new Date().getMonth() - 6 + index + 12) % 12; return { bulan: new Date(new Date().getFullYear(), month).toLocaleDateString('id-ID', { month: 'short' }), peserta: registrations.filter((item) => (item.workshops?.tanggal ?? '').slice(5, 7) === String(month + 1).padStart(2, '0')).length } })
  const upcoming = workshops.filter((item) => item.tanggal >= new Date().toISOString().slice(0, 10)).slice(0, 4)
  const consent = customers.filter((customer) => customer.consent_whatsapp).length
  return <><div className="page-heading"><div><span className="eyebrow">SENANG MELIHATMU, {profile.nama.toLocaleUpperCase('id-ID')}</span><h1>Ringkasan <span className="heading-spark">✳</span></h1><p>Pantau pertumbuhan komunitas workshop-mu hari ini.</p></div><NavLink to="/import" className="button primary"><Plus size={17} /> Tambah data</NavLink></div>{error && <div className="alert error">{error}</div>}<div className="metric-grid"><MetricCard icon={<Users />} label="Total pelanggan" value={customers.length.toLocaleString('id-ID')} note="Kontak tersimpan" tone="lavender" /><MetricCard icon={<CalendarDays />} label="Total workshop" value={workshops.length.toLocaleString('id-ID')} note="Semua jadwal workshop" tone="peach" /><MetricCard icon={<Activity />} label="Pendaftaran" value={registrations.length.toLocaleString('id-ID')} note="Sepanjang waktu" tone="mint" /><MetricCard icon={<MessageCircle />} label="Izin WhatsApp" value={`${consent.toLocaleString('id-ID')}`} note="Pelanggan memberi persetujuan" tone="yellow" /></div><div className="dashboard-grid"><section className="panel chart-panel"><div className="panel-head"><div><h2>Aktivitas peserta</h2><p>Jumlah pendaftaran berdasarkan bulan</p></div><button className="select-button">7 bulan terakhir <ChevronDown size={14} /></button></div><div className="chart-wrap"><ResponsiveContainer width="100%" height="100%"><AreaChart data={participantsByMonth} margin={{ top: 10, right: 12, left: -18, bottom: 0 }}><defs><linearGradient id="fillParticipants" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#9275d6" stopOpacity={0.25} /><stop offset="100%" stopColor="#9275d6" stopOpacity={0.01} /></linearGradient></defs><CartesianGrid vertical={false} stroke="#f0edf4" /><XAxis dataKey="bulan" axisLine={false} tickLine={false} tick={{ fill: '#9993a5', fontSize: 12 }} dy={10} /><YAxis axisLine={false} tickLine={false} tick={{ fill: '#9993a5', fontSize: 11 }} allowDecimals={false} /><Tooltip contentStyle={{ borderRadius: 12, border: '1px solid #eee8f5', boxShadow: '0 8px 24px #29143c12' }} /><Area type="monotone" dataKey="peserta" name="Peserta" stroke="#9073cf" strokeWidth={2.5} fill="url(#fillParticipants)" /></AreaChart></ResponsiveContainer></div><div className="chart-legend"><i /> Pendaftaran workshop</div></section><section className="panel workshop-panel"><div className="panel-head"><div><h2>Workshop mendatang</h2><p>Jadwal yang akan berlangsung</p></div><NavLink to="/workshops" className="text-link">Lihat semua <ArrowUpRight size={14} /></NavLink></div>{upcoming.length ? <div className="upcoming-list">{upcoming.map((item) => <div className="upcoming-item" key={item.id}><div className="date-tile"><b>{new Date(`${item.tanggal}T00:00:00`).getDate()}</b><small>{new Date(`${item.tanggal}T00:00:00`).toLocaleDateString('id-ID', { month: 'short' })}</small></div><div className="upcoming-copy"><b>{item.nama}</b><small>{item.lokasi || 'Lokasi belum diatur'}</small></div><button className="icon-button" aria-label="Lihat workshop"><MoreHorizontal size={18} /></button></div>)}</div> : <EmptyState title="Belum ada workshop" detail="Workshop yang akan datang tampil di sini." />}<NavLink to="/workshops" className="button secondary full">Kelola workshop <ArrowUpRight size={15} /></NavLink></section></div><section className="panel location-panel"><div className="panel-head"><div><h2>Ringkasan komunitas</h2><p>Data pelanggan yang tersimpan di ruang kerja</p></div><span className="live-pill"><i /> Terhubung</span></div><div className="community-stats"><div><span className="community-icon lavender"><Users size={18} /></span><span><b>{customers.length}</b><small>Pelanggan terdaftar</small></span></div><div><span className="community-icon peach"><Gift size={18} /></span><span><b>{new Set(registrations.map((row) => row.workshop_id)).size}</b><small>Workshop dengan peserta</small></span></div><div><span className="community-icon mint"><ShieldCheck size={18} /></span><span><b>{customers.length ? Math.round(consent / customers.length * 100) : 0}%</b><small>Persetujuan WhatsApp</small></span></div></div></section></>
}
function MetricCard({ icon, label, value, note, tone }: { icon: React.ReactNode; label: string; value: string; note: string; tone: string }) { return <article className="metric-card"><div className={`metric-icon ${tone}`}>{icon}</div><span className="metric-label">{label}</span><div className="metric-value">{value}</div><div className="metric-note">{note}</div></article> }
function EmptyState({ title, detail }: { title: string; detail: string }) { return <div className="empty-state"><ClipboardList size={23} /><b>{title}</b><span>{detail}</span></div> }
function useCustomers() {
  const [customers, setCustomers] = useState<Customer[]>([])
  const [loading, setLoading] = useState(true)
  const reload = async () => {
    const client = supabase
    if (!client) return
    const { data } = await client.from('customers').select('*').order('created_at', { ascending: false })
    setCustomers(data ?? [])
    setLoading(false)
  }
  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    const load = async () => {
      const { data } = await client.from('customers').select('*').order('created_at', { ascending: false })
      if (active) { setCustomers(data ?? []); setLoading(false) }
    }
    void load()
    return () => { active = false }
  }, [])
  return { customers, loading, reload }
}

function CustomersPage() {
  const { customers, loading, reload } = useCustomers()
  const [query, setQuery] = useState('')
  const [showForm, setShowForm] = useState(false)
  const [editing, setEditing] = useState<Customer | null>(null)
  const [form, setForm] = useState({ nama: '', phone: '', catatan: '', consent: false })
  const [notice, setNotice] = useState('')
  const [busy, setBusy] = useState(false)
  const [statusById, setStatusById] = useState<Record<string, string>>({})
  const [registrations, setRegistrations] = useState<{ customer_id: string; workshop_name: string; location: string }[]>([])
  const [filterStatus, setFilterStatus] = useState('')
  const [filterWorkshop, setFilterWorkshop] = useState('')
  const [filterLocation, setFilterLocation] = useState('')
  useEffect(() => {
    const loadExtra = async () => {
      if (!supabase) return
      const [statusResult, registrationResult] = await Promise.all([
        supabase.from('customer_status').select('id,status'),
        supabase.from('registrations').select('customer_id,workshops(nama,lokasi)'),
      ])
      if (statusResult.data) setStatusById(Object.fromEntries(statusResult.data.map((item) => [item.id, item.status])))
      if (registrationResult.data) setRegistrations(registrationResult.data.map((item) => {
        const workshop = item.workshops as unknown as { nama: string; lokasi: string } | null
        return { customer_id: item.customer_id, workshop_name: workshop?.nama ?? '', location: workshop?.lokasi ?? '' }
      }))
    }
    void loadExtra()
  }, [customers.length])
  const workshopOptions = [...new Set(registrations.map((item) => item.workshop_name).filter(Boolean))].sort()
  const locationOptions = [...new Set(registrations.map((item) => item.location).filter(Boolean))].sort()
  const visible = customers.filter((row) => {
    const matchingRegistrations = registrations.filter((item) => item.customer_id === row.id)
    return `${row.nama} ${row.phone_e164}`.toLowerCase().includes(query.toLowerCase())
      && (!filterStatus || statusById[row.id] === filterStatus)
      && (!filterWorkshop || matchingRegistrations.some((item) => item.workshop_name === filterWorkshop))
      && (!filterLocation || matchingRegistrations.some((item) => item.location === filterLocation))
  })
  const startAdd = () => { setEditing(null); setForm({ nama: '', phone: '', catatan: '', consent: false }); setShowForm(true) }
  const startEdit = (customer: Customer) => { setEditing(customer); setForm({ nama: customer.nama, phone: customer.phone_e164, catatan: customer.catatan, consent: customer.consent_whatsapp }); setShowForm(true) }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    const phone = normalizePhone(form.phone)
    if (!phone) { setNotice('Nomor tidak valid. Gunakan nomor Indonesia yang benar.'); return }
    setBusy(true)
    const payload = { nama: form.nama.trim(), phone_e164: phone, catatan: form.catatan.trim(), consent_whatsapp: form.consent }
    const result = editing
      ? await supabase.from('customers').update(payload).eq('id', editing.id)
      : await supabase.from('customers').insert(payload)
    setBusy(false)
    if (result.error) setNotice(result.error.code === '23505' ? 'Nomor telepon tersebut sudah terdaftar.' : result.error.message)
    else { setNotice(editing ? 'Data pelanggan berhasil diperbarui.' : 'Pelanggan berhasil ditambahkan.'); setShowForm(false); void reload() }
  }
  const remove = async (customer: Customer) => {
    if (!supabase || !window.confirm(`Hapus pelanggan ${customer.nama}?`)) return
    const { error } = await supabase.from('customers').delete().eq('id', customer.id)
    setNotice(error ? 'Penghapusan ditolak. Pastikan Anda memiliki akses admin.' : 'Pelanggan dihapus.')
    void reload()
  }
  const exportCustomers = () => {
    if (!visible.length) {
      setNotice('Tidak ada pelanggan yang cocok untuk diekspor.')
      return
    }
    downloadCustomerExcel(visible.map((row) => ({
      nama: row.nama,
      phone_e164: row.phone_e164,
      status: statusById[row.id] ?? 'Belum pernah',
      consent_whatsapp: row.consent_whatsapp,
      catatan: row.catatan,
      created_at: formatDate(row.created_at.slice(0, 10)),
    })))
    setNotice(`${visible.length} pelanggan berhasil diekspor ke file Excel.`)
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow">HUBUNGAN YANG BERARTI</span><h1>Pelanggan</h1><p>Kenali dan rawat setiap relasi komunitasmu.</p></div><div className="heading-actions"><button className="button secondary" onClick={exportCustomers}><ArrowDownToLine size={15} /> Ekspor Excel</button><button className="button primary" onClick={startAdd}><Plus size={17} /> Tambah pelanggan</button></div></div>
    {notice && <div className="alert info">{notice}<button className="alert-close" onClick={() => setNotice('')}><X size={15} /></button></div>}
    <section className="panel table-panel"><div className="table-toolbar"><div className="search-box"><Search size={16} /><input placeholder="Cari nama atau nomor telepon…" value={query} onChange={(event) => setQuery(event.target.value)} /></div><div className="filter-row"><select aria-label="Filter status" value={filterStatus} onChange={(event) => setFilterStatus(event.target.value)}><option value="">Semua status</option>{['Baru', 'Aktif', 'Lama', 'Belum pernah'].map((status) => <option key={status}>{status}</option>)}</select><select aria-label="Filter workshop" value={filterWorkshop} onChange={(event) => setFilterWorkshop(event.target.value)}><option value="">Semua workshop</option>{workshopOptions.map((item) => <option key={item}>{item}</option>)}</select><select aria-label="Filter lokasi" value={filterLocation} onChange={(event) => setFilterLocation(event.target.value)}><option value="">Semua lokasi</option>{locationOptions.map((item) => <option key={item}>{item}</option>)}</select></div><span className="record-count">{visible.length} pelanggan</span></div>
      {loading ? <div className="loading-state">Memuat data pelanggan…</div> : visible.length ? <div className="table-scroll"><table><thead><tr><th>NAMA PELANGGAN</th><th>NOMOR TELEPON</th><th>STATUS</th><th>IZIN WHATSAPP</th><th>DITAMBAHKAN</th><th>AKSI</th></tr></thead><tbody>{visible.map((row) => <tr key={row.id}><td><NavLink className="customer-cell" to={`/customers/${row.id}`}><span className="table-avatar">{row.nama.slice(0, 1).toUpperCase()}</span><b>{row.nama}</b></NavLink></td><td>+{row.phone_e164}</td><td><span className={`status-pill ${statusById[row.id] === 'Aktif' ? 'status-green' : statusById[row.id] === 'Baru' ? 'status-purple' : statusById[row.id] === 'Lama' ? 'status-gray' : 'status-peach'}`}>{statusById[row.id] ?? 'Belum pernah'}</span></td><td><span className={`status-pill ${row.consent_whatsapp ? 'status-green' : 'status-gray'}`}><i />{row.consent_whatsapp ? 'Disetujui' : 'Belum ada'}</span></td><td>{formatDate(row.created_at.slice(0, 10))}</td><td><div className="row-actions"><button className="text-action" onClick={() => startEdit(row)}>Ubah</button><button className="text-action danger-action" onClick={() => void remove(row)}>Hapus</button></div></td></tr>)}</tbody></table></div> : <EmptyState title="Belum ada pelanggan" detail="Tambahkan pelanggan atau impor data awal untuk memulai." />}
    </section>
    {showForm && <Modal title={editing ? 'Ubah pelanggan' : 'Tambah pelanggan'} onClose={() => setShowForm(false)}><form className="modal-form" onSubmit={(event) => void save(event)}><label>Nama pelanggan<input required maxLength={150} value={form.nama} onChange={(event) => setForm({ ...form, nama: event.target.value })} /></label><label>Nomor telepon<input required inputMode="tel" placeholder="08xx atau 62xx" value={form.phone} onChange={(event) => setForm({ ...form, phone: event.target.value })} /><small>Disimpan dengan format 62… setelah nomor lolos validasi.</small></label><label>Catatan<textarea maxLength={2000} value={form.catatan} onChange={(event) => setForm({ ...form, catatan: event.target.value })} /></label><label className="check-label"><input type="checkbox" checked={form.consent} onChange={(event) => setForm({ ...form, consent: event.target.checked })} /> Pelanggan menyetujui menerima pesan WhatsApp</label>{notice && <div className="alert error">{notice}</div>}<div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShowForm(false)}>Batal</button><button className="button primary" disabled={busy}>{busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Simpan pelanggan'}</button></div></form></Modal>}
  </>
}

function CustomerDetail() { const location = useLocation(); const id = location.pathname.split('/').pop(); const [customer, setCustomer] = useState<Customer | null>(null); const [history, setHistory] = useState<Registration[]>([]); const [messages, setMessages] = useState<{ id: string; waktu: string; status: string; message_templates?: { nama: string } }[]>([]); useEffect(() => { const load = async () => { if (!supabase || !id) return; const [c, r, m] = await Promise.all([supabase.from('customers').select('*').eq('id', id).single(), supabase.from('registrations').select('id,workshops(*)').eq('customer_id', id), supabase.from('message_log').select('id,waktu,status,message_templates(nama)').eq('customer_id', id).order('waktu', { ascending: false })]); setCustomer(c.data); setHistory((r.data ?? []) as unknown as Registration[]); setMessages((m.data ?? []) as unknown as { id: string; waktu: string; status: string; message_templates?: { nama: string } }[]) }; void load() }, [id]); if (!customer) return <div className="loading-state">Memuat profil pelanggan…</div>; return <><div className="page-heading"><div><span className="eyebrow">PROFIL PELANGGAN</span><h1>{customer.nama}</h1><p>+{customer.phone_e164}</p></div><NavLink to="/customers" className="button secondary">Kembali ke pelanggan</NavLink></div><div className="detail-grid"><section className="panel"><h2>Informasi pelanggan</h2><dl className="detail-list"><div><dt>Nomor telepon</dt><dd>+{customer.phone_e164}</dd></div><div><dt>Persetujuan WhatsApp</dt><dd>{customer.consent_whatsapp ? 'Disetujui' : 'Belum ada persetujuan'}</dd></div><div><dt>Catatan</dt><dd>{customer.catatan || 'Belum ada catatan'}</dd></div></dl></section><section className="panel"><h2>Riwayat workshop</h2>{history.length ? history.map((entry) => <div className="history-row" key={entry.id}><CalendarDays size={18} /><span><b>{entry.workshops?.nama ?? 'Workshop'}</b><small>{entry.workshops?.tanggal ? formatDate(entry.workshops.tanggal) : ''}</small></span></div>) : <EmptyState title="Belum ada riwayat" detail="Pendaftaran workshop akan tampil di sini." />}</section><section className="panel"><h2>Riwayat pesan</h2>{messages.length ? messages.map((message) => <div className="history-row" key={message.id}><MessageCircle size={18} /><span><b>{message.message_templates?.nama ?? 'Pesan WhatsApp'}</b><small>{formatDate(message.waktu.slice(0, 10))} · {message.status}</small></span></div>) : <EmptyState title="Belum ada pesan" detail="Pesan yang dicatat akan tampil di sini." />}</section></div></> }

function WorkshopsPage({ profile }: { profile: Profile }) {
  const [workshops, setWorkshops] = useState<Workshop[]>([])
  const [query, setQuery] = useState('')
  const [notice, setNotice] = useState('')
  const [show, setShow] = useState(false)
  const [editing, setEditing] = useState<Workshop | null>(null)
  const [form, setForm] = useState({ nama: '', product: '', tanggal: '', lokasi: '', harga: '' })
  const [busy, setBusy] = useState(false)
  const isAdmin = profile.role === 'admin'
  const reload = async () => {
    if (!supabase) return
    const { data } = await supabase.from('workshops').select('*').order('tanggal', { ascending: false })
    setWorkshops(data ?? [])
  }
  useEffect(() => { void reload() }, [])
  const startAdd = () => { setEditing(null); setForm({ nama: '', product: '', tanggal: '', lokasi: '', harga: '' }); setShow(true) }
  const startEdit = (workshop: Workshop) => {
    setEditing(workshop)
    setForm({ nama: workshop.nama, product: workshop.product, tanggal: workshop.tanggal, lokasi: workshop.lokasi, harga: workshop.harga?.toString() ?? '' })
    setShow(true)
  }
  const save = async (event: FormEvent) => {
    event.preventDefault()
    if (!supabase) return
    setBusy(true)
    const payload = { ...form, harga: form.harga ? Number(form.harga) : null }
    const result = editing
      ? await supabase.from('workshops').update(payload).eq('id', editing.id)
      : await supabase.from('workshops').insert(payload)
    setBusy(false)
    if (result.error) setNotice(result.error.message)
    else { setNotice(editing ? 'Workshop berhasil diperbarui.' : 'Workshop berhasil ditambahkan.'); setShow(false); void reload() }
  }
  const rows = workshops.filter((row) => `${row.nama} ${row.product} ${row.lokasi}`.toLowerCase().includes(query.toLowerCase()))
  return <>
    <div className="page-heading"><div><span className="eyebrow">RUANG UNTUK BERKREASI</span><h1>Workshop</h1><p>Atur jadwal, produk, lokasi, dan biaya workshop.</p></div><button className="button primary" onClick={startAdd}><Plus size={17} /> Tambah workshop</button></div>
    {notice && <div className="alert info">{notice}<button className="alert-close" onClick={() => setNotice('')}><X size={15} /></button></div>}
    <div className="search-box list-search"><Search size={16} /><input placeholder="Cari workshop, produk, lokasi…" value={query} onChange={(e) => setQuery(e.target.value)} /></div>
    <div className="workshop-grid">
      {rows.map((row, index) => <article className="panel workshop-card" key={row.id}><div className={`workshop-art art-${index % 4}`}><span>{['✳', '◉', '✿', '✦'][index % 4]}</span><span className="art-label">WORKSHOP DIZY</span></div><div className="workshop-card-body"><span className="workshop-date"><CalendarDays size={14} /> {formatDate(row.tanggal)}</span><h2>{row.nama}</h2><p>{row.product || 'Produk belum diatur'}</p><div className="workshop-meta"><span>{row.lokasi || 'Lokasi belum diatur'}</span><b>{rupiah(row.harga)}</b></div><div className="workshop-actions"><button className="text-action" onClick={() => startEdit(row)}>Ubah</button>{isAdmin && <button className="text-action danger-action" onClick={async () => { if (!supabase || !window.confirm(`Hapus workshop ${row.nama}?`)) return; const { error } = await supabase.from('workshops').delete().eq('id', row.id); if (error) setNotice(error.message); else { setNotice('Workshop berhasil dihapus.'); void reload() } }}>Hapus</button>}</div></div></article>)}
      {!rows.length && <section className="panel empty-workshops"><EmptyState title="Belum ada workshop" detail="Buat workshop baru untuk mulai mengelola jadwal dan peserta." /></section>}
    </div>
    {show && <Modal title={editing ? 'Ubah workshop' : 'Tambah workshop'} onClose={() => setShow(false)}><form className="modal-form" onSubmit={save}><label>Nama workshop<input required maxLength={150} value={form.nama} onChange={(e) => setForm({ ...form, nama: e.target.value })} /></label><label>Produk workshop<input maxLength={150} value={form.product} onChange={(e) => setForm({ ...form, product: e.target.value })} /></label><label>Tanggal<input type="date" required value={form.tanggal} onChange={(e) => setForm({ ...form, tanggal: e.target.value })} /></label><label>Lokasi<input maxLength={200} value={form.lokasi} onChange={(e) => setForm({ ...form, lokasi: e.target.value })} /></label><label>Harga (opsional)<input type="number" min="0" step="1000" value={form.harga} onChange={(e) => setForm({ ...form, harga: e.target.value })} /></label><div className="modal-actions"><button type="button" className="button secondary" onClick={() => setShow(false)}>Batal</button><button className="button primary" disabled={busy}>{busy ? 'Menyimpan…' : editing ? 'Simpan perubahan' : 'Simpan workshop'}</button></div></form></Modal>}
  </>
}

function ImportPage() {
  const [rows, setRows] = useState<ImportRow[]>([])
  const [headers, setHeaders] = useState<string[]>([])
  const [mapping, setMapping] = useState<Record<string, string>>({})
  const [issues, setIssues] = useState<{ row: number; message: string }[]>([])
  const [validCount, setValidCount] = useState(0)
  const [message, setMessage] = useState('')
  const [busy, setBusy] = useState(false)
  const fields = [
    { key: 'nama', label: 'Nama pelanggan' }, { key: 'telepon', label: 'Nomor telepon' },
    { key: 'workshop', label: 'Nama workshop' }, { key: 'tanggal', label: 'Tanggal workshop' },
    { key: 'lokasi', label: 'Lokasi workshop' }, { key: 'product', label: 'Product workshop' },
    { key: 'harga', label: 'Harga workshop' }, { key: 'catatan', label: 'Catatan' },
    { key: 'status_asal', label: 'Status pelanggan (asal)' },
  ]
  const processFile = async (file?: File) => {
    if (!file) return
    const extension = file.name.split('.').pop()?.toLowerCase()
    let data: ImportRow[]
    if (extension === 'csv') {
      const result = Papa.parse<ImportRow>(await file.text(), { header: true, skipEmptyLines: true, transformHeader: (header: string) => header.trim() })
      data = result.data
    } else if (extension === 'xlsx') {
      try {
        const sheetRows = await readSheet(file)
        const sheetHeaders = sheetRows[0]?.map((value) => String(value ?? '').trim()) ?? []
        data = sheetRows.slice(1).map((cells) => Object.fromEntries(sheetHeaders.map((header, index) => {
          const value = cells[index]
          const text = value instanceof Date
            ? `${value.getFullYear()}-${String(value.getMonth() + 1).padStart(2, '0')}-${String(value.getDate()).padStart(2, '0')}`
            : String(value ?? '')
          return [header, text]
        })))
      } catch {
        setMessage('File Excel tidak dapat dibaca. Pastikan formatnya .xlsx dan lembar pertama berisi tabel.')
        return
      }
    } else {
      setMessage('Format belum didukung. Pilih file .csv atau .xlsx.')
      return
    }
    if (!data[0]) { setMessage('File tidak memiliki baris data.'); return }
    const nextHeaders = Object.keys(data[0])
    setHeaders(nextHeaders)
    setRows(data)
    const nextMapping = suggestMapping(nextHeaders)
    setMapping(nextMapping)
    const check = validateImportRows(data, nextMapping)
    setIssues(check.issues)
    setValidCount(check.valid.length)
    setMessage(`File dibaca: ${data.length} baris. Periksa pemetaan dan laporan sebelum menyimpan.`)
  }
  const updateMap = (key: string, value: string) => {
    const next = { ...mapping, [key]: value }
    setMapping(next)
    const result = validateImportRows(rows, next)
    setIssues(result.issues)
    setValidCount(result.valid.length)
  }
  const save = async () => {
    if (!supabase || !rows.length) return
    setBusy(true)
    const validation = validateImportRows(rows, mapping)
    setIssues(validation.issues)
    let saved = 0
    const failed: typeof issues = [...validation.issues]
    for (const row of validation.valid) {
      const customerResult = await supabase.from('customers').upsert({
        nama: row[mapping.nama].trim(), phone_e164: row.phone_e164,
        catatan: mapping.catatan ? row[mapping.catatan]?.trim() ?? '' : '',
      }, { onConflict: 'phone_e164', ignoreDuplicates: true }).select('id').maybeSingle()
      if (customerResult.error) { failed.push({ row: 0, message: `${row[mapping.nama]}: ${customerResult.error.message}` }); continue }
      const customerId = customerResult.data?.id ?? (await supabase.from('customers').select('id').eq('phone_e164', row.phone_e164).single()).data?.id
      if (!customerId) continue
      let workshopId = (await supabase.from('workshops').select('id').eq('nama', row[mapping.workshop].trim()).eq('tanggal', row.date_iso).maybeSingle()).data?.id
      if (!workshopId) {
        const created = await supabase.from('workshops').insert({
          nama: row[mapping.workshop].trim(), product: mapping.product ? row[mapping.product]?.trim() ?? '' : '',
          tanggal: row.date_iso, lokasi: mapping.lokasi ? row[mapping.lokasi]?.trim() ?? '' : '',
          harga: mapping.harga && row[mapping.harga]?.trim() ? Number(row[mapping.harga].replace(/[^\d,.-]/g, '').replace(',', '.')) : null,
        }).select('id').single()
        if (created.error) { failed.push({ row: 0, message: `Workshop ${row[mapping.workshop]}: ${created.error.message}` }); continue }
        workshopId = created.data.id
      }
      const registration = await supabase.from('registrations').upsert({ customer_id: customerId, workshop_id: workshopId }, { onConflict: 'customer_id,workshop_id', ignoreDuplicates: true })
      if (registration.error) failed.push({ row: 0, message: registration.error.message })
      else saved += 1
    }
    setBusy(false)
    setIssues(failed)
    setMessage(`${saved} pendaftaran berhasil diproses. ${failed.length} baris perlu diperiksa.`)
  }
  return <>
    <div className="page-heading"><div><span className="eyebrow">MULAI DARI DATA YANG SUDAH ADA</span><h1>Impor data</h1><p>Unggah CSV/XLSX, cocokkan kolom, lalu tinjau sebelum disimpan.</p></div></div>
    <section className="panel import-step"><div className="step-heading"><span className="step-number">01</span><div><h2>Unggah file pelanggan</h2><p>Format CSV atau XLSX · Nomor dan tanggal akan divalidasi.</p></div></div><label className="dropzone"><input type="file" accept=".csv,.xlsx" onChange={(event) => void processFile(event.target.files?.[0])} /><span className="upload-icon"><ArrowDownToLine size={21} /></span><b>Pilih file atau jatuhkan di sini</b><small>CSV, XLSX (maksimum 10 MB disarankan)</small></label>{message && <div className="alert info">{message}</div>}</section>
    {rows.length > 0 && <>
      <section className="panel import-step"><div className="step-heading"><span className="step-number">02</span><div><h2>Pemetaan kolom</h2><p>Periksa saran otomatis, termasuk header yang salah ketik.</p></div></div><div className="mapping-grid">{fields.map(({ key, label }) => <label key={key}>{label}<select value={mapping[key] ?? ''} onChange={(event) => updateMap(key, event.target.value)}><option value="">— tidak dipetakan —</option>{headers.map((header) => <option key={header} value={header}>{header}</option>)}</select></label>)}</div></section>
      <section className="panel import-step"><div className="step-heading"><span className="step-number">03</span><div><h2>Pratinjau dan laporan</h2><p><b>{validCount}</b> baris siap · <b>{issues.length}</b> masalah perlu diperiksa</p></div></div>{issues.length > 0 && <div className="issue-list">{issues.slice(0, 30).map((issue, index) => <div key={`${issue.row}-${index}`}><span>Baris {issue.row || '—'}</span>{issue.message}</div>)}</div>}<div className="preview-wrap"><table><thead><tr>{headers.slice(0, 6).map((header) => <th key={header}>{header}</th>)}</tr></thead><tbody>{rows.slice(0, 5).map((row, index) => <tr key={index}>{headers.slice(0, 6).map((header) => <td key={header}>{row[header]}</td>)}</tr>)}</tbody></table></div><button className="button primary" disabled={busy || validCount === 0} onClick={() => void save()}>{busy ? 'Menyimpan data…' : `Simpan ${validCount} baris valid`}<Check size={16} /></button><p className="tiny-note">Nomor telepon yang sama hanya akan tersimpan satu kali. Baris header berulang diabaikan.</p></section>
    </>}
  </>
}

function WhatsAppPage({ profile }: { profile: Profile }) {
  const { customers, loading } = useCustomers()
  const [senderNumber, setSenderNumber] = useState('')
  const [templates, setTemplates] = useState<{ id: string; nama: string; isi: string; poster_url?: string | null }[]>([])
  const [templateId, setTemplateId] = useState('')
  const [templateName, setTemplateName] = useState('')
  const [custom, setCustom] = useState('')
  const [posterFile, setPosterFile] = useState<File | null>(null)
  const [posterPreview, setPosterPreview] = useState('')
  const [queue, setQueue] = useState<Customer[]>([])
  const [sent, setSent] = useState<string[]>([])
  const [notice, setNotice] = useState('')
  const [lastAction, setLastAction] = useState(0)
  const [savingTemplate, setSavingTemplate] = useState(false)
  const selected = templates.find((item) => item.id === templateId)

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    const load = async () => {
      const [templateResult, settingsResult] = await Promise.all([
        client.from('message_templates').select('*').order('nama'),
        client.from('app_settings').select('whatsapp_number').eq('id', true).single(),
      ])
      if (!active) return
      setTemplates(templateResult.data ?? [])
      if (templateResult.data?.length) setTemplateId(templateResult.data[0].id)
      setSenderNumber(settingsResult.data?.whatsapp_number ?? '')
      if (templateResult.error) setNotice(`Template tidak dapat dimuat: ${templateResult.error.message}`)
    }
    void load()
    return () => { active = false }
  }, [])

  useEffect(() => {
    setCustom(selected?.isi ?? '')
    setTemplateName(selected?.nama ?? '')
    setPosterFile(null)
    setNotice('')
  }, [selected])

  useEffect(() => {
    if (!posterFile) { setPosterPreview(''); return }
    const url = URL.createObjectURL(posterFile)
    setPosterPreview(url)
    return () => URL.revokeObjectURL(url)
  }, [posterFile])

  const eligible = customers.filter((customer) => customer.consent_whatsapp)
  const noConsent = customers.length - eligible.length
  const preview = (customer: Customer) => custom
    .replaceAll('{nama}', customer.nama)
    .replaceAll('{workshop}', 'workshop pilihanmu')
    .replaceAll('{tanggal}', 'tanggal workshop')
    .replaceAll('{lokasi}', 'lokasi workshop')

  const buildQueue = () => {
    setQueue(eligible)
    setSent([])
    setNotice(`${eligible.length} pelanggan dengan persetujuan masuk antrean.${noConsent ? ` ${noConsent} pelanggan tanpa persetujuan dikecualikan.` : ''}`)
  }

  const openWhatsApp = async (customer: Customer) => {
    const now = currentTimeMs()
    if (now - lastAction < 3000) { setNotice('Tunggu beberapa detik sebelum membuka pesan berikutnya.'); return }
    setLastAction(now)
    const chatWindow = window.open(`https://wa.me/${customer.phone_e164}?text=${encodeURIComponent(preview(customer))}`, '_blank')
    if (!chatWindow) { setNotice('Browser memblokir jendela WhatsApp. Izinkan pop-up untuk situs ini lalu coba lagi.'); return }
    chatWindow.opener = null
    const posterUrl = posterFile ? posterPreview : selected?.poster_url
    if (!posterUrl) { setNotice(`Chat untuk ${customer.nama} dibuka dengan pesan terisi. Periksa lalu tekan Kirim di WhatsApp.`); return }
    try {
      const response = await fetch(posterUrl)
      if (!response.ok) throw new Error('Poster tidak dapat diunduh.')
      const blob = posterFile ?? await response.blob()
      const downloadUrl = URL.createObjectURL(blob)
      const link = document.createElement('a')
      link.href = downloadUrl
      link.download = 'poster-dizy.png'
      document.body.appendChild(link)
      link.click()
      link.remove()
      window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 1000)
      setNotice(`Chat untuk ${customer.nama} sudah dibuka dan poster diunduh. Lampirkan poster-dizy.png di WhatsApp lalu tekan Kirim.`)
    } catch {
      setNotice('Chat WhatsApp sudah dibuka, tetapi poster gagal diunduh. Coba unduh ulang posternya.')
    }
  }

  const markSent = async (customer: Customer) => {
    if (!supabase) return
    const { error } = await supabase.from('message_log').insert({ customer_id: customer.id, template_id: selected?.id ?? null, dikirim_oleh: profile.id, status: 'terkirim' })
    if (error) setNotice(`Pesan tidak dapat dicatat: ${error.message}`)
    else setSent((previous) => [...previous, customer.id])
  }

  const createTemplate = async () => {
    if (!supabase || !custom.trim()) return
    setSavingTemplate(true)
    let posterUrl: string | null = selected?.poster_url ?? null
    if (posterFile) {
      if (posterFile.type !== 'image/png' || posterFile.size > 5 * 1024 * 1024) {
        setSavingTemplate(false)
        setNotice('Poster harus PNG dan ukurannya maksimal 5 MB.')
        return
      }
      const path = `${crypto.randomUUID()}.png`
      const upload = await supabase.storage.from('whatsapp-posters').upload(path, posterFile, { contentType: 'image/png', upsert: false })
      if (upload.error) { setSavingTemplate(false); setNotice(`Poster gagal diunggah: ${upload.error.message}`); return }
      posterUrl = supabase.storage.from('whatsapp-posters').getPublicUrl(path).data.publicUrl
    }
    const { data, error } = await supabase.from('message_templates').insert({ nama: templateName.trim() || 'Template baru', isi: custom.trim(), poster_url: posterUrl }).select('*').single()
    setSavingTemplate(false)
    if (error) { setNotice(`Template gagal disimpan: ${error.message}`); return }
    setTemplates((previous) => [...previous, data])
    setTemplateId(data.id)
    setNotice(posterUrl ? 'Template dan poster PNG berhasil disimpan.' : 'Template berhasil disimpan.')
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">SAPAAN YANG LEBIH PERSONAL</span><h1>WhatsApp</h1><p>Siapkan pesan, tinjau penerima, dan kirim satu per satu.</p></div><span className="manual-pill"><i /> Pengiriman manual</span></div>
    <section className="panel wa-sender-panel"><div><b>WhatsApp pengirim: {senderNumber ? `+${senderNumber}` : 'belum diatur'}</b><p>Untuk mengirim dari nomor ini, tautkan akun WhatsApp pada perangkat melalui QR.</p></div><button className="button secondary" onClick={() => window.open('https://web.whatsapp.com/', '_blank', 'noopener,noreferrer')}>Buka WhatsApp Web</button><small>Di ponsel: WhatsApp → Perangkat tertaut → Tautkan perangkat → pindai QR.</small></section>
    <div className="whatsapp-layout">
      <section className="panel message-editor">
        <div className="panel-head"><div><h2>Susun pesan</h2><p>Gunakan variabel agar pesan terasa personal.</p></div><span className="step-number"><MessageCircle size={16} /></span></div>
        <label>Template pesan<select value={templateId} onChange={(event) => setTemplateId(event.target.value)}><option value="">Buat template baru</option>{templates.map((item) => <option key={item.id} value={item.id}>{item.nama}</option>)}</select></label>
        <label>Nama template<input maxLength={120} value={templateName} onChange={(event) => setTemplateName(event.target.value)} placeholder="Contoh: Undangan workshop" /></label>
        <label>Isi pesan<textarea maxLength={1200} value={custom} onChange={(event) => setCustom(event.target.value)} placeholder="Halo {nama}, kami ingin mengundangmu…" /></label>
        <label className="poster-upload">Poster PNG (maks. 5 MB)<input type="file" accept="image/png,.png" onChange={(event) => { const file = event.target.files?.[0] ?? null; if (file && (file.type !== 'image/png' || file.size > 5 * 1024 * 1024)) { setNotice('Pilih file PNG maksimal 5 MB.'); event.target.value = ''; return } setPosterFile(file); setNotice(file ? 'Poster siap digunakan. Simpan template untuk menyimpan perubahan.' : '') }} /></label>
        {(posterPreview || selected?.poster_url) && <div className="poster-preview"><img src={posterPreview || selected?.poster_url || ''} alt="Pratinjau poster WhatsApp" /></div>}
        <div className="variable-chips">{['{nama}', '{workshop}', '{tanggal}', '{lokasi}'].map((token) => <button type="button" key={token} onClick={() => setCustom((value) => `${value}${token}`)}>{token}</button>)}</div>
        <button className="button secondary" disabled={!custom.trim() || savingTemplate} onClick={() => void createTemplate()}><Plus size={15} /> {savingTemplate ? 'Menyimpan…' : 'Simpan sebagai template baru'}</button>
        <div className="message-preview"><span className="preview-label">PRATINJAU PESAN</span><div className="preview-bubble">{preview(eligible[0] ?? { nama: 'Nama pelanggan' } as Customer) || 'Pesanmu akan tampil di sini.'}<small>sekarang <Check size={12} /></small></div></div>
      </section>
      <section className="panel recipient-panel">
        <div className="panel-head"><div><h2>Penerima pesan</h2><p>Antrean berdasarkan persetujuan WhatsApp.</p></div><span className="recipient-number">{eligible.length}</span></div>
        <div className="consent-alert"><ShieldCheck size={19} /><span><b>Persetujuan dijaga</b><small>{noConsent} pelanggan tanpa persetujuan tidak akan masuk antrean.</small></span></div>
        <div className="recipient-summary"><span>Pelanggan yang memenuhi syarat</span><b>{eligible.length} orang</b></div>
        <button className="button primary full" onClick={buildQueue} disabled={!eligible.length || !custom.trim()}><MessageCircle size={16} /> Buat antrean kirim</button>
        {notice && <div className="alert info">{notice}</div>}
        {queue.length > 0 && <div className="queue-list">{queue.map((customer) => <div className="queue-row" key={customer.id}><span className="table-avatar">{customer.nama.slice(0, 1)}</span><span className="queue-name"><b>{customer.nama}</b><small>+{customer.phone_e164}</small></span>{sent.includes(customer.id) ? <span className="status-pill status-green"><Check size={12} /> Tercatat</span> : <div className="queue-actions"><button className="button whatsapp-button" onClick={() => void openWhatsApp(customer)}><MessageCircle size={14} /> Kirim</button><button className="icon-button" title="Tandai terkirim" onClick={() => void markSent(customer)}><Check size={17} /></button></div>}</div>)}</div>}
        <p className="tiny-note">WhatsApp terbuka satu per satu. Periksa pesan dan lampirkan poster yang diunduh sebelum mengirim. Pastikan pelanggan menyetujui pesan.</p>
      </section>
    </div>
    {loading && <div className="loading-state">Memuat daftar penerima…</div>}
  </>
}

function SettingsPage({ profile }: { profile: Profile }) {
  const [year, setYear] = useState(new Date().getFullYear())
  const [mode, setMode] = useState<'tahun_kalender' | '12_bulan_terakhir'>('tahun_kalender')
  const [whatsappNumber, setWhatsappNumber] = useState('6285179578373')
  const [notice, setNotice] = useState('')
  const [team, setTeam] = useState<Profile[]>([])
  const isAdmin = profile.role === 'admin'

  useEffect(() => {
    const client = supabase
    if (!client) return
    let active = true
    const load = async () => {
      const [settingResult, profileResult] = await Promise.all([
        client.from('app_settings').select('tahun_status,mode_status,whatsapp_number').eq('id', true).single(),
        client.from('profiles').select('id,nama,role').order('nama'),
      ])
      if (!active) return
      if (settingResult.data) {
        setYear(settingResult.data.tahun_status)
        setMode(settingResult.data.mode_status)
        if (settingResult.data.whatsapp_number) setWhatsappNumber(settingResult.data.whatsapp_number)
      }
      if (profileResult.error) setNotice(`Anggota tim tidak dapat dimuat: ${profileResult.error.message}`)
      setTeam(profileResult.data ?? [])
    }
    void load()
    return () => { active = false }
  }, [])

  const normalizeSenderNumber = () => whatsappNumber.replace(/[^0-9]/g, '').replace(/^0/, '62').replace(/^8/, '628')
  const saveRules = async () => {
    if (!supabase || !isAdmin) return
    const { error } = await supabase.from('app_settings').update({ tahun_status: year, mode_status: mode }).eq('id', true)
    setNotice(error ? `Tidak dapat menyimpan aturan: ${error.message}` : 'Aturan status berhasil disimpan.')
  }
  const saveContactSettings = async () => {
    if (!supabase || !isAdmin) return
    const normalized = normalizeSenderNumber()
    if (normalized.length < 10 || normalized.length > 15) { setNotice('Nomor WhatsApp pengirim tidak valid. Gunakan format 085179578373 atau 6285179578373.'); return }
    const { error } = await supabase.from('app_settings').update({ whatsapp_number: normalized }).eq('id', true)
    if (!error) setWhatsappNumber(normalized)
    setNotice(error ? `Tidak dapat menyimpan nomor: ${error.message}` : 'Nomor WhatsApp pengirim berhasil disimpan.')
  }
  const changeRole = async (member: Profile, role: Profile['role']) => {
    if (!supabase || !isAdmin) return
    const { error } = await supabase.from('profiles').update({ role }).eq('id', member.id)
    if (error) setNotice(`Role tidak dapat diperbarui: ${error.message}`)
    else { setTeam((current) => current.map((row) => row.id === member.id ? { ...row, role } : row)); setNotice('Role anggota berhasil diperbarui.') }
  }

  return <>
    <div className="page-heading"><div><span className="eyebrow">ATUR RUANG KERJA</span><h1>Pengaturan</h1><p>Kelola aturan status pelanggan dan akses anggota tim.</p></div></div>
    {notice && <div className="alert info">{notice}</div>}
    <section className="panel settings-panel">
      <div className="settings-heading"><span className="settings-icon lavender"><Activity size={19} /></span><div><h2>Aturan status pelanggan</h2><p>Status dihitung otomatis dari riwayat pendaftaran workshop.</p></div></div>
      <div className="status-rules"><div><span className="status-pill status-purple">Baru</span><p>Pendaftaran pertama pada periode acuan.</p></div><div><span className="status-pill status-green">Aktif</span><p>Pernah ikut sebelum dan juga pada periode acuan.</p></div><div><span className="status-pill status-gray">Lama</span><p>Pernah ikut sebelumnya, belum pada periode acuan.</p></div><div><span className="status-pill status-peach">Belum pernah</span><p>Belum mempunyai riwayat pendaftaran.</p></div></div>
      <div className="year-setting"><label>Periode perhitungan<select value={mode} disabled={!isAdmin} onChange={(event) => setMode(event.target.value as typeof mode)}><option value="tahun_kalender">Tahun kalender</option><option value="12_bulan_terakhir">12 bulan terakhir</option></select></label>{mode === 'tahun_kalender' && <label>Tahun acuan<input type="number" min="2000" max="2200" value={year} disabled={!isAdmin} onChange={(event) => setYear(Number(event.target.value))} /></label>}<button className="button primary" disabled={!isAdmin} onClick={() => void saveRules()}>Simpan aturan</button></div>
      {!isAdmin && <div className="alert info">Hanya admin yang dapat mengubah aturan status.</div>}
    </section>
    <section className="panel settings-panel">
      <div className="settings-heading"><span className="settings-icon mint"><MessageCircle size={19} /></span><div><h2>Nomor WhatsApp pengirim</h2><p>Nomor akun WhatsApp yang akan dipakai saat membuka chat pelanggan.</p></div></div>
      <div className="year-setting"><label>Nomor WhatsApp<input type="tel" inputMode="tel" value={whatsappNumber} disabled={!isAdmin} onChange={(event) => setWhatsappNumber(event.target.value)} placeholder="085179578373" /></label><button className="button primary" disabled={!isAdmin} onClick={() => void saveContactSettings()}>Simpan nomor</button></div>
      <p className="tiny-note">Menyimpan nomor tidak menautkan akun WhatsApp secara otomatis. Tautkan perangkat melalui QR di WhatsApp Web.</p>
      {!isAdmin && <div className="alert info">Hanya admin yang dapat mengubah nomor WhatsApp pengirim.</div>}
    </section>
    <section className="panel settings-panel">
      <div className="settings-heading"><span className="settings-icon peach"><Users size={19} /></span><div><h2>Anggota tim</h2><p>Undang anggota dari Supabase Dashboard. Akun undangan mendapat role staff.</p></div></div>
      {isAdmin && <div className="invite-note"><b>Undangan anggota</b><p>Supabase → Authentication → Users → Invite user. Pendaftaran publik tetap dimatikan.</p></div>}
      <div className="team-list">{team.map((member) => <div className="team-row" key={member.id}><span className="table-avatar">{member.nama.slice(0, 1).toUpperCase()}</span><span className="queue-name"><b>{member.nama || 'Anggota tim'}</b><small>{member.id === profile.id ? 'Akun kamu' : 'Akun terdaftar'}</small></span><select aria-label={`Peran ${member.nama}`} disabled={!isAdmin || member.id === profile.id} value={member.role} onChange={(event) => void changeRole(member, event.target.value as Profile['role'])}><option value="admin">Admin</option><option value="staff">Staff</option></select></div>)}</div>
    </section>
    <section className="panel settings-panel"><div className="settings-heading"><span className="settings-icon mint"><ShieldCheck size={19} /></span><div><h2>Keamanan data</h2><p>Row Level Security memastikan hanya anggota tim yang terdaftar dapat mengakses data.</p></div></div><div className="security-list"><span><Check size={15} /> RLS aktif di tabel CRM</span><span><Check size={15} /> Pendaftaran publik dinonaktifkan</span><span><Check size={15} /> Hanya admin dapat mengubah role</span></div></section>
  </>
}

function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) onClose() }}><section className="modal" role="dialog" aria-modal="true" aria-label={title}><div className="modal-title"><h2>{title}</h2><button className="icon-button" onClick={onClose} aria-label="Tutup"><X size={19} /></button></div>{children}</section></div>
}

function Root() {
  const [session, setSession] = useState<{ user: { id: string; email?: string } } | null>(null)
  const [authReady, setAuthReady] = useState(false)
  const [passwordRecovery, setPasswordRecovery] = useState(() => window.location.hash.includes('type=recovery'))
  const [profile, setProfile] = useState<Profile | null>(null)
  const [profileLoadedFor, setProfileLoadedFor] = useState('')
  useEffect(() => {
    const client = supabase
    if (!client) { setAuthReady(true); return }
    let active = true
    void client.auth.getSession().then(({ data }) => { if (active) { setSession(data.session); setAuthReady(true) } })
    const { data: listener } = client.auth.onAuthStateChange((event, current) => { setSession(current); if (event === 'PASSWORD_RECOVERY') setPasswordRecovery(true) })
    return () => { active = false; listener.subscription.unsubscribe() }
  }, [])
  useEffect(() => {
    const client = supabase
    if (!client || !session) return
    let active = true
    void client.from('profiles').select('id,nama,role').eq('id', session.user.id).maybeSingle().then(({ data, error }) => {
      if (active) { setProfile(!error && data ? data as Profile : null); setProfileLoadedFor(session.user.id) }
    })
    return () => { active = false }
  }, [session])
  const login = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi. Isi VITE_SUPABASE_URL dan VITE_SUPABASE_ANON_KEY di file .env.')
    const { error } = await supabase.auth.signInWithPassword({ email, password })
    if (error) throw error
  }
  const requestPasswordReset = async (email: string) => {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
    const { error } = await supabase.auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}${window.location.pathname}` })
    if (error) throw error
  }
  const updatePassword = async (password: string) => {
    if (!supabase) throw new Error('Supabase belum dikonfigurasi.')
    const { error } = await supabase.auth.updateUser({ password })
    if (error) throw error
  }
  const completePasswordRecovery = () => { setPasswordRecovery(false); window.history.replaceState({}, document.title, `${window.location.pathname}${window.location.search}`) }
  const logout = async () => { await supabase?.auth.signOut() }
  if (!supabaseConfigured) return <div className="setup-screen"><div className="brand"><span className="brand-mark">d</span><span>dizy<span className="brand-dot">.</span>id</span></div><div className="setup-card"><span className="setup-symbol"><Settings size={25} /></span><span className="eyebrow">LANGKAH PERTAMA</span><h1>Hubungkan ruang kerjamu</h1><p>Aplikasi sudah siap. Buat project Supabase, lalu tambahkan URL dan anon key ke file <b>.env</b> lokal. Panduan lengkap tersedia di README.</p><div className="setup-check"><Check size={16} /> File konfigurasi rahasia diabaikan Git</div><div className="setup-check"><Check size={16} /> Key service_role tidak digunakan frontend</div></div><span className="setup-foot">dizy.id · CRM untuk komunitas kreatif</span></div>
  if (!authReady || (session && !passwordRecovery && profileLoadedFor !== session.user.id)) return <div className="loading-screen">Memuat ruang kerja dizy.id…</div>
  if (passwordRecovery) return <PasswordRecoveryScreen onSave={updatePassword} onComplete={completePasswordRecovery} />
  if (!session) return <LoginScreen onLogin={login} onPasswordReset={requestPasswordReset} />
  if (!profile) return <div className="setup-screen"><div className="setup-card"><span className="setup-symbol"><ShieldCheck size={25} /></span><span className="eyebrow">AKSES BELUM AKTIF</span><h1>Akun belum terdaftar di tim</h1><p>Akun ini belum memiliki profil CRM. Minta admin memeriksa undangan dan profiles di Supabase.</p><button className="button secondary" onClick={() => void logout()}>Keluar</button></div></div>
  return <AppShell profile={profile} onLogout={() => void logout()} />
}

export default function App() { return <HashRouter><Root /></HashRouter> }
