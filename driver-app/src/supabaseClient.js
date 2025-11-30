import { createClient } from '@supabase/supabase-js'

const supabaseUrl = 'https://oorhvmiofihsjjmgtrri.supabase.co'
const supabaseKey = "eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6Im9vcmh2bWlvZmloc2pqbWd0cnJpIiwicm9sZSI6ImFub24iLCJpYXQiOjE3NjQwMzUwNDMsImV4cCI6MjA3OTYxMTA0M30.jP0cEHfFx3VYjkbKzJW87pRHgkA-Cun6KtUh5WJ0L1E"
export const supabase = createClient(supabaseUrl, supabaseKey)