import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { ChevronRight } from 'lucide-react'

export default function Login({ onLogin }) { // <--- Receives onLogin from App.jsx
  const [mode, setMode] = useState('login')
  const [loading, setLoading] = useState(false)
  const [plate, setPlate] = useState('')
  
  // Signup State
  const [agencies, setAgencies] = useState([])
  const [availableVehicles, setAvailableVehicles] = useState([])
  const [signupData, setSignupData] = useState({ name: '', license: '', agencyId: '', vehicleId: '' })

  useEffect(() => {
    supabase.from('agencies').select('id, name').then(({data}) => setAgencies(data || []))
  }, [])

  const handleAgencySelect = async (id) => {
    setSignupData({ ...signupData, agencyId: id })
    const { data } = await supabase.from('vehicles').select('*').eq('agency_id', id)
    setAvailableVehicles(data || [])
  }

  // --- THE NEW "DIRECT ENTRY" LOGIC ---
  const handlePlateLogin = async (e) => {
    e.preventDefault()
    setLoading(true)
    
    // 1. Find Vehicle by Plate Number (Case insensitive)
    const { data: vehicle } = await supabase
      .from('vehicles')
      .select('id, plate_number')
      .ilike('plate_number', plate) // 'ilike' ignores case (UP-14 vs up-14)
      .maybeSingle()
    
    if (!vehicle) {
      alert("Vehicle not found! Is the plate number correct?")
      setLoading(false)
      return
    }

    // 2. Find the Driver linked to this Vehicle
    const { data: driver } = await supabase
      .from('drivers')
      .select('user_id')
      .eq('vehicle_id', vehicle.id)
      .maybeSingle()
    
    if (driver) {
       // ✅ SUCCESS: Driver found. 
       // Skip email magic link. Log them in directly.
       alert("✅ Verified! Starting Shift...")
       onLogin(driver.user_id) 
    } else {
       alert("Vehicle exists, but no driver is assigned to it yet.")
       setMode('signup')
    }
    setLoading(false)
  }

  const handleSignup = async (e) => {
    e.preventDefault()
    alert("Application sent to Agency Admin! (Ask admin to add you in Fleet Manager)")
    setMode('login')
  }

  return (
    <div className="min-h-screen bg-white text-black flex flex-col items-center justify-center p-6 font-sans">
      <div className="w-full max-w-md">
        
        <h1 className="text-5xl font-black mb-2 tracking-tighter">FLEET.</h1>
        <p className="text-zinc-400 mb-10 text-lg font-medium">Driver Companion App</p>

        {mode === 'login' ? (
          <form onSubmit={handlePlateLogin} className="space-y-6">
            <div className="relative">
              <div className="absolute inset-y-0 left-0 pl-4 flex items-center pointer-events-none">
                 <div className="bg-black text-white text-xs font-bold px-1 rounded">IND</div>
              </div>
              <input 
                className="w-full bg-zinc-100 border-2 border-zinc-200 p-5 pl-14 rounded-2xl text-2xl font-mono uppercase tracking-widest focus:border-black outline-none transition-colors placeholder:text-zinc-300"
                placeholder="UP14XX0000"
                value={plate} onChange={e => setPlate(e.target.value)}
              />
              <p className="text-xs text-zinc-400 mt-2 ml-2">Enter Vehicle Plate Number</p>
            </div>

            <button disabled={loading} className="w-full bg-black text-white font-bold py-5 rounded-2xl text-xl hover:scale-[1.02] transition-transform flex items-center justify-center gap-2">
              {loading ? 'Verifying...' : 'Start Shift'} <ChevronRight />
            </button>

            <button type="button" onClick={() => setMode('signup')} className="w-full py-4 text-zinc-400 font-bold hover:text-black">
              New Driver? Register here
            </button>
          </form>
        ) : (
          <form onSubmit={handleSignup} className="space-y-4">
             {/* Signup Form (Same as before) */}
             <div className="p-4 bg-zinc-50 border border-zinc-200 rounded-xl mb-4">
                <h3 className="font-bold">New Registration</h3>
                <p className="text-xs text-zinc-500">Ask your Agency Admin to add you.</p>
             </div>
             
             <select className="w-full p-4 bg-zinc-100 rounded-xl outline-none" onChange={e => handleAgencySelect(e.target.value)}>
               <option>Select Agency</option>
               {agencies.map(a => <option key={a.id} value={a.id}>{a.name}</option>)}
             </select>

             <select className="w-full p-4 bg-zinc-100 rounded-xl outline-none" disabled={!availableVehicles.length}>
               <option>Select Vehicle</option>
               {availableVehicles.map(v => <option key={v.id} value={v.id}>{v.model} - {v.plate_number}</option>)}
             </select>

             <button className="w-full bg-black text-white font-bold py-4 rounded-xl">Request Access</button>
             <button type="button" onClick={() => setMode('login')} className="w-full py-2 text-zinc-400">Back to Login</button>
          </form>
        )}

      </div>
    </div>
  )
}