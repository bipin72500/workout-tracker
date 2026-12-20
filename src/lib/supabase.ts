import { createClient, type SupabaseClient } from '@supabase/supabase-js'

const supabaseUrl = (import.meta.env.VITE_SUPABASE_URL ?? '').trim()
const supabaseAnonKey = (import.meta.env.VITE_SUPABASE_ANON_KEY ?? '').trim()

const looksValidUrl =
  supabaseUrl.startsWith('https://') || supabaseUrl.startsWith('http://localhost')

const looksConfigured =
  looksValidUrl &&
  supabaseAnonKey.length > 20 &&
  !supabaseUrl.includes('YOUR_PROJECT_ID') &&
  !supabaseAnonKey.includes('YOUR_SUPABASE')

export const isSupabaseConfigured: boolean = looksConfigured

export const supabase: SupabaseClient | null = looksConfigured
  ? createClient(supabaseUrl, supabaseAnonKey, {
      auth: {
        persistSession: true,
        autoRefreshToken: true,
        detectSessionInUrl: true,
      },
    })
  : null
