import { createClient } from '@supabase/supabase-js'

const url = import.meta.env.VITE_SUPABASE_URL as string | undefined
const anonKey = import.meta.env.VITE_SUPABASE_ANON_KEY as string | undefined

export const supabaseConfigured = Boolean(url && anonKey)
export const supabase = supabaseConfigured ? createClient(url!, anonKey!) : null

export type Customer = {
  id: string
  nama: string
  phone_e164: string
  catatan: string
  consent_whatsapp: boolean
  created_at: string
}

export type Workshop = {
  id: string
  nama: string
  product: string
  tanggal: string
  lokasi: string
  harga: number | null
}
