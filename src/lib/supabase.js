import { createClient } from '@supabase/supabase-js'

// Public browser configuration. Publishable keys are designed for frontend use;
// Row Level Security remains the actual data-access boundary.
const url = import.meta.env.VITE_SUPABASE_URL || 'https://hdaptjzsraxanmdzxfyy.supabase.co'
const publishableKey = import.meta.env.VITE_SUPABASE_ANON_KEY || 'sb_publishable_EYEdleCaSlLgiBxnXKKBGg_3FVRWQan'

export const supabase = createClient(url, publishableKey, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
    detectSessionInUrl: true,
  },
})

export const backendConfigured = true
