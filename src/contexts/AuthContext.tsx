import { createContext, useCallback, useContext, useEffect, useState, type ReactNode } from 'react'
import type { Session, User } from '@supabase/supabase-js'
import { isSupabaseConfigured, supabase } from '../lib/supabase'
import { fetchOrCreateProfile, updateProfile } from '../services/cloudApi'
import type { Profile } from '../types/database'

interface AuthContextValue {
  user: User | null
  session: Session | null
  profile: Profile | null
  loading: boolean
  signIn: (email: string, password: string) => Promise<void>
  signUp: (email: string, password: string) => Promise<{ needsEmailConfirm: boolean }>
  signOut: () => Promise<void>
  refreshProfile: () => Promise<void>
  patchProfile: (
    patch: Partial<
      Pick<
        Profile,
        | 'display_name'
        | 'unit_pref'
        | 'default_rest_seconds'
        | 'rest_sound_enabled'
        | 'rest_vibrate_enabled'
        | 'split_start_date'
        | 'training_block_name'
        | 'height_cm'
        | 'daily_calories_target'
        | 'daily_protein_target_g'
        | 'daily_carbs_target_g'
        | 'daily_fats_target_g'
      >
    >
  ) => Promise<void>
}

const AuthContext = createContext<AuthContextValue | null>(null)

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null)
  const [user, setUser] = useState<User | null>(null)
  const [profile, setProfile] = useState<Profile | null>(null)
  const [loading, setLoading] = useState<boolean>(isSupabaseConfigured)

  const loadProfileForUser = useCallback(async (u: User | null) => {
    if (!u) {
      setProfile(null)
      return
    }
    try {
      const p = await fetchOrCreateProfile(u.id, u.email ?? null)
      setProfile(p)
    } catch {
      // If schema hasn't been applied yet, keep profile fallback in memory
      setProfile({
        id: u.id,
        email: u.email ?? null,
        display_name: u.email ? u.email.split('@')[0] : 'Athlete',
        unit_pref: 'kg',
        default_rest_seconds: 120,
        rest_sound_enabled: true,
        rest_vibrate_enabled: true,
        created_at: new Date().toISOString(),
        updated_at: new Date().toISOString(),
      })
    }
  }, [])

  useEffect(() => {
    if (!supabase) {
      setLoading(false)
      return
    }

    let active = true
    supabase.auth.getSession().then(({ data }) => {
      if (!active) return
      setSession(data.session)
      setUser(data.session?.user ?? null)
      loadProfileForUser(data.session?.user ?? null).finally(() => {
        if (active) setLoading(false)
      })
    })

    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_event, nextSession) => {
      setSession(nextSession)
      setUser(nextSession?.user ?? null)
      void loadProfileForUser(nextSession?.user ?? null)
    })

    return () => {
      active = false
      subscription.unsubscribe()
    }
  }, [loadProfileForUser])

  const signIn = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { error } = await supabase.auth.signInWithPassword({ email: email.trim(), password })
    if (error) throw error
  }

  const signUp = async (email: string, password: string) => {
    if (!supabase) throw new Error('Supabase is not configured.')
    const { data, error } = await supabase.auth.signUp({
      email: email.trim(),
      password,
    })
    if (error) throw error
    return { needsEmailConfirm: !data.session }
  }

  const signOut = async () => {
    if (!supabase) return
    const { error } = await supabase.auth.signOut()
    if (error) throw error
    setProfile(null)
  }

  const refreshProfile = async () => {
    await loadProfileForUser(user)
  }

  const patchProfile: AuthContextValue['patchProfile'] = async (patch) => {
    if (!user) return
    const updated = await updateProfile(user.id, patch)
    setProfile(updated)
  }

  return (
    <AuthContext.Provider
      value={{
        user,
        session,
        profile,
        loading,
        signIn,
        signUp,
        signOut,
        refreshProfile,
        patchProfile,
      }}
    >
      {children}
    </AuthContext.Provider>
  )
}

export function useAuth(): AuthContextValue {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth must be used inside AuthProvider')
  return ctx
}
