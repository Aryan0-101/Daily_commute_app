import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { motion, AnimatePresence } from 'framer-motion'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import { ArrowRight, MapPin, Check, Lock } from 'lucide-react'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Fix Icons
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({ iconUrl: icon, shadowUrl: iconShadow, iconSize: [25, 41], iconAnchor: [12, 41] });
L.Marker.prototype.options.icon = DefaultIcon;

export default function Login({ onLogin }) {
  const [step, setStep] = useState('email') 
  const [loading, setLoading] = useState(false)
  
  // Form Data
  const [email, setEmail] = useState('')
  const [homeLoc, setHomeLoc] = useState(null)
  const [timings, setTimings] = useState({ arrival: '09:00', departure: '17:00' })
  const [days, setDays] = useState([1,2,3,4,5])
  const [availableRoutes, setAvailableRoutes] = useState([])

  // Map Clicker Component
  function LocationPicker() {
    useMapEvents({ click(e) { setHomeLoc(e.latlng) } })
    return null
  }

  // 1. Check Email
  const checkEmail = async (e) => {
    e.preventDefault()
    setLoading(true)
    
    // Check DB
    const { data: user } = await supabase.from('users').select('id, email').eq('email', email).maybeSingle()
    
    setTimeout(() => {
       if (user) {
         // ✅ User Exists -> Direct Login
         alert("✅ Welcome back!")
         onLogin(user.id)
       } else {
         // ❌ User New -> Go to Setup Wizard
         setStep('setup_loc')
       }
       setLoading(false)
    }, 800)
  }

  // 2. Fetch Routes after location is set
  const handleLocationNext = async () => {
    setLoading(true)
    // For MVP, just fetch all routes to show selection. 
    // In real app, we would geospatial filter by homeLoc
    const { data } = await supabase.from('routes').select('*, stops(*)')
    setAvailableRoutes(data || [])
    setStep('setup_route')
    setLoading(false)
  }

  // 3. Complete Signup (INSERT new user -> Login)
  const completeSignup = async (routeId) => {
    setLoading(true)
    const newId = crypto.randomUUID()
    
    // Insert User with Preferences
    const { error } = await supabase.from('users').insert([{
      id: newId,
      email: email,
      role: 'traveler',
      full_name: email.split('@')[0], // Generate name from email
      home_lat: homeLoc.lat,
      home_lng: homeLoc.lng,
      arrival_time: timings.arrival,
      departure_time: timings.departure,
      working_days: days
    }])

    if(error) {
        alert("Error: " + error.message)
    } else {
        // Create Subscription immediately since they selected a route
        // We need to find the active schedule for this route first
        const { data: sched } = await supabase.from('schedules').select('id').eq('route_id', routeId).eq('is_active', true).limit(1).maybeSingle()
        
        if(sched) {
            await supabase.from('subscriptions').insert([{
                user_id: newId,
                schedule_id: sched.id,
                status: 'active',
                user_days: days
            }])
        }

        alert("✅ Account Created! Logging in...")
        onLogin(newId)
    }
    setLoading(false)
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 font-sans">
      <div className="w-full max-w-md">
        <div className="mb-10 text-center">
          <h1 className="text-4xl font-black tracking-tighter mb-2">TRAWELL</h1>
          <p className="text-zinc-500">The Modern Commute.</p>
        </div>

        <AnimatePresence mode="wait">
          
          {/* STEP 1: EMAIL */}
          {step === 'email' && (
            <motion.form key="email" initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} onSubmit={checkEmail} className="space-y-4">
              <div>
                <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest">Email Address</label>
                <input type="email" required autoFocus className="w-full bg-zinc-900 border border-zinc-800 p-4 rounded-xl text-lg focus:border-white outline-none transition-colors" placeholder="you@company.com" value={email} onChange={e => setEmail(e.target.value)}/>
              </div>
              <button disabled={loading} className="w-full bg-white text-black font-bold py-4 rounded-xl text-lg hover:bg-zinc-200 transition">
                {loading ? 'Checking...' : 'Continue'}
              </button>
            </motion.form>
          )}

          {/* STEP 2: SETUP LOCATION */}
          {step === 'setup_loc' && (
            <motion.div key="loc" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="space-y-4">
              <h2 className="text-2xl font-bold">Where do you live?</h2>
              <div className="h-64 bg-zinc-900 rounded-2xl overflow-hidden border border-zinc-800 relative">
                 <MapContainer center={[28.6692, 77.4538]} zoom={11} style={{height:'100%', width:'100%'}}>
                   <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
                   <LocationPicker />
                   {homeLoc && <Marker position={homeLoc} />}
                 </MapContainer>
                 {homeLoc && <div className="absolute bottom-2 left-2 bg-black px-3 py-1 rounded text-xs font-bold text-green-500 border border-green-900">Home Set</div>}
              </div>
              <button onClick={() => setStep('setup_time')} disabled={!homeLoc} className="w-full bg-white text-black font-bold py-4 rounded-xl disabled:opacity-50">Next</button>
            </motion.div>
          )}

          {/* STEP 3: SETUP TIME */}
          {step === 'setup_time' && (
            <motion.div key="time" initial={{ x: 20, opacity: 0 }} animate={{ x: 0, opacity: 1 }} className="space-y-6">
              <h2 className="text-2xl font-bold">Your Routine</h2>
              <div className="grid grid-cols-2 gap-4">
                <div>
                   <label className="text-xs font-bold text-zinc-500 uppercase">Reach By</label>
                   <input type="time" className="w-full bg-zinc-900 border border-zinc-800 p-3 rounded-xl mt-2 outline-none" value={timings.arrival} onChange={e => setTimings({...timings, arrival: e.target.value})} />
                </div>
                <div>
                   <label className="text-xs font-bold text-zinc-500 uppercase">Leave By</label>
                   <input type="time" className="w-full bg-zinc-900 border border-zinc-800 p-3 rounded-xl mt-2 outline-none" value={timings.departure} onChange={e => setTimings({...timings, departure: e.target.value})} />
                </div>
              </div>
              <button onClick={handleLocationNext} className="w-full bg-white text-black font-bold py-4 rounded-xl">Find Routes</button>
            </motion.div>
          )}

          {/* STEP 4: ROUTE SELECTION */}
          {step === 'setup_route' && (
            <motion.div key="route" initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
               <h2 className="text-2xl font-bold">Select Route</h2>
               <div className="h-[400px] overflow-y-auto space-y-3 pr-2">
                 {availableRoutes.map(route => (
                   <div key={route.id} className="bg-zinc-900 p-4 rounded-xl border border-zinc-800 hover:border-zinc-600 cursor-pointer" onClick={() => completeSignup(route.id)}>
                      <h3 className="font-bold text-lg">{route.name}</h3>
                      <p className="text-xs text-zinc-500 mt-1"> Tap to Join </p>
                   </div>
                 ))}
               </div>
            </motion.div>
          )}

        </AnimatePresence>
      </div>
    </div>
  )
}