import { useState, useEffect } from 'react'
import { supabase } from '../src/supabaseClient'
import Login from './pages/Login'
import Dashboard from './pages/Dashboard'
import CreateAgency from './pages/CreateAgency'

function App() {
  // 1. Init state from LocalStorage so refresh doesn't kill session
  const [userId, setUserId] = useState(() => localStorage.getItem('trawell_agency_user_id'))
  const [userEmail, setUserEmail] = useState('')
  const [agency, setAgency] = useState(null)
  const [loading, setLoading] = useState(false)

  // 2. Save to LocalStorage whenever userId changes
  useEffect(() => {
    if (userId) localStorage.setItem('trawell_agency_user_id', userId)
    else localStorage.removeItem('trawell_agency_user_id')
  }, [userId])

  useEffect(() => {
    if (userId) fetchUserData(userId)
  }, [userId])

  const fetchUserData = async (uid) => {
    setLoading(true)
    
    // 3. Fetch User Email (Using maybeSingle to prevent 406 Error)
    const { data: userData, error: userError } = await supabase
      .from('users')
      .select('email')
      .eq('id', uid)
      .maybeSingle() // <--- Fixes 406
    
    if (userData) setUserEmail(userData.email)
    else console.warn("User row missing for ID:", uid)

    // 4. Fetch Agency
    const { data: agencyData } = await supabase
      .from('agencies')
      .select('*')
      .eq('owner_id', uid)
      .maybeSingle()
    
    if (agencyData) setAgency(agencyData)
    
    setLoading(false)
  }

  const handleLogin = (id) => {
    setUserId(id)
  }

  // If not logged in, show Login
  if (!userId) {
    return <Login onLogin={handleLogin} />
  }

  if (loading) return <div className="h-screen w-screen flex items-center justify-center bg-zinc-50">Loading System...</div>

  // Logged in, but no Agency -> Create Agency Screen
  if (!agency) {
    return <CreateAgency onCreated={(newAgency) => setAgency(newAgency)} userId={userId} userEmail={userEmail} /> 
  }

  // Fully Logged In -> Dashboard
  return <Dashboard agency={agency} />
}
 
export default App