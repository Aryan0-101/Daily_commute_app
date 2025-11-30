import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import Login from './pages/Login'
import Onboarding from './pages/Onboarding'
import DailyCommute from './pages/DailyCommute'
import { Loader2 } from 'lucide-react'

export default function App() {
  const [userId, setUserId] = useState(null)
  const [subscription, setSubscription] = useState(null)
  const [waitlistRoute, setWaitlistRoute] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    if(userId) checkStatus(userId)
  }, [userId])

  const checkStatus = async (uid) => {
    setLoading(true)
    
    // 1. Check for Active Subscription (Assigned to a Bus)
    const { data: sub } = await supabase
      .from('subscriptions')
      .select('*, schedules(*, routes(*, stops(*)))')
      .eq('user_id', uid)
      .eq('status', 'active')
      .maybeSingle()
    
    if (sub) {
      setSubscription(sub)
    } else {
      // 2. If no sub, check if they are on a Waitlist (Preferred Route)
      const { data: user } = await supabase
        .from('users')
        .select('preferred_route_id, routes:preferred_route_id(name)')
        .eq('id', uid)
        .single()
      
      if (user?.preferred_route_id) {
        setWaitlistRoute(user.routes?.name)
      }
    }
    setLoading(false)
  }

  if (!userId) return <Login onLogin={(id) => setUserId(id)} />

  if (loading) return <div className="h-screen bg-black text-white flex items-center justify-center">Loading...</div>

  // CASE 1: Assigned to a Bus -> Show Dashboard
  if (subscription) return <DailyCommute subscription={subscription} />

  // CASE 2: On Waitlist -> Show Waiting Screen
  if (waitlistRoute) return (
    <div className="h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-8 text-center">
      <div className="w-16 h-16 bg-zinc-900 rounded-full flex items-center justify-center mb-6 animate-pulse">
        <Loader2 className="animate-spin text-zinc-500" size={32}/>
      </div>
      <h2 className="text-2xl font-bold mb-2">You are on the list!</h2>
      <p className="text-zinc-500 max-w-xs">
        You have joined <strong>{waitlistRoute}</strong>. 
        <br/><br/>
        Waiting for the agency to assign you a driver. Check back soon.
      </p>
      <button onClick={() => window.location.reload()} className="mt-8 text-sm text-zinc-600 underline">Refresh Status</button>
    </div>
  )

  // CASE 3: New User -> Show Route Selector
return <Onboarding userId={userId} onSubscribe={() => checkStatus(userId)} />}