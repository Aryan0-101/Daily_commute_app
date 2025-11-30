import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { MapPin, ArrowRight, CheckCircle } from 'lucide-react'

// FIX: Accept 'userId' prop
export default function Onboarding({ onSubscribe, userId }) {
  const [routes, setRoutes] = useState([])
  const [selectedRoute, setSelectedRoute] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => {
    const fetchRoutes = async () => {
      const { data } = await supabase
        .from('routes')
        .select('*, stops(*)')
      setRoutes(data || [])
    }
    fetchRoutes()
  }, [])

  const joinWaitlist = async (routeId) => {
    setLoading(true)
    
    // FIX: Use the 'userId' prop directly (No more supabase.auth.getUser())
    const { error } = await supabase
      .from('users')
      .update({ preferred_route_id: routeId })
      .eq('id', userId) // <--- Uses the prop now

    if (error) {
      alert(error.message)
      setLoading(false)
    } else {
      alert("✅ You've joined the route waitlist! The agency will assign your driver shortly.")
      onSubscribe() 
    }
  }

  return (
    <div className="p-6 h-screen flex flex-col bg-zinc-950 text-white font-sans">
      <div className="mb-8">
        <h1 className="text-3xl font-black mb-2 tracking-tighter">Select Route</h1>
        <p className="text-zinc-500">Choose your daily commute path.</p>
      </div>

      <div className="flex-1 overflow-y-auto space-y-4 pr-1">
        {routes.length === 0 && (
          <div className="text-center text-zinc-500 py-10 border border-zinc-800 rounded-xl">
            No routes available yet.<br/>Please contact your agency.
          </div>
        )}

        {routes.map(route => (
          <div 
            key={route.id} 
            onClick={() => setSelectedRoute(route.id)}
            className={`p-5 rounded-2xl border-2 transition-all cursor-pointer relative overflow-hidden group ${
              selectedRoute === route.id 
              ? 'bg-zinc-900 border-white' 
              : 'bg-zinc-900 border-zinc-800 hover:border-zinc-600'
            }`}
          >
            <div className="flex justify-between items-start mb-2">
              <h3 className="font-bold text-lg">{route.name}</h3>
              {selectedRoute === route.id && <CheckCircle className="text-green-500" size={20}/>}
            </div>
            
            <div className="flex items-center gap-2 text-zinc-500 text-sm">
              <MapPin size={14}/>
              <span>{route.stops?.find(s => s.stop_type === 'pickup')?.name || 'Start'}</span>
              <ArrowRight size={14}/>
              <span>{route.stops?.find(s => s.stop_type === 'drop')?.name || 'End'}</span>
            </div>
          </div>
        ))}
      </div>

      <button 
        onClick={() => joinWaitlist(selectedRoute)}
        disabled={!selectedRoute || loading}
        className="w-full bg-white text-black font-bold py-4 rounded-xl text-lg hover:scale-[1.02] disabled:opacity-50 disabled:scale-100 transition-all mt-4"
      >
        {loading ? 'Joining...' : 'Confirm Route'}
      </button>
    </div>
  )
}