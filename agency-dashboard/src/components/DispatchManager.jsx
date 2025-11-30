import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { MapContainer, TileLayer, CircleMarker, Popup } from 'react-leaflet'
import { Car, User, Check, Save } from 'lucide-react'
import 'leaflet/dist/leaflet.css'

export default function DispatchManager({ agencyId }) {
  const [users, setUsers] = useState([])
  const [drivers, setDrivers] = useState([]) 
  const [selectedDriver, setSelectedDriver] = useState(null)
  
  const [assignments, setAssignments] = useState({})
  const [loading, setLoading] = useState(true)

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    // 1. Fetch Users
    const { data: uData } = await supabase
      .from('users')
      .select('id, full_name, home_lat, home_lng, avatar_url')
      .not('home_lat', 'is', null)
    
    // 2. Fetch Drivers + JOIN Vehicles (The Robust Way)
    // We can now trust 'vehicles' to return an object because of the Foreign Key
    const { data: dData, error } = await supabase
      .from('drivers')
      .select(`
        *,
        vehicles (
          id, model, capacity, plate_number
        )
      `)
      .eq('agency_id', agencyId)

    if (error) {
      console.error("Driver Fetch Error:", error.message)
      alert("Database Error: " + error.message)
    }

    setUsers(uData || [])
    setDrivers(dData || [])
    setLoading(false)
  }

  // --- ACTIONS ---

  const toggleAssignment = (userId) => {
    if (!selectedDriver) return alert("Select a Driver from the bottom bar first!")
    const driverId = selectedDriver.user_id
    const currentList = assignments[driverId] || []

    if (currentList.includes(userId)) {
      setAssignments({ ...assignments, [driverId]: currentList.filter(id => id !== userId) })
    } else {
      const cleanAssignments = { ...assignments }
      Object.keys(cleanAssignments).forEach(dId => {
        cleanAssignments[dId] = cleanAssignments[dId].filter(id => id !== userId)
      })
      setAssignments({ ...cleanAssignments, [driverId]: [...(cleanAssignments[driverId] || []), userId] })
    }
  }

  const saveManifests = async () => {
    setLoading(true)
    try {
      for (const driverId of Object.keys(assignments)) {
        const assignedUserIds = assignments[driverId]
        if (assignedUserIds.length === 0) continue

        const { data: route } = await supabase
          .from('routes')
          .insert([{ agency_id: agencyId, name: `Cluster Route - ${new Date().toLocaleDateString()}` }])
          .select().single()

        const { data: sched } = await supabase
          .from('schedules')
          .insert([{
            agency_id: agencyId,
            route_id: route.id,
            driver_id: driverId,
            start_time: '08:00:00',
            is_active: true
          }])
          .select().single()

        const subInserts = assignedUserIds.map(uid => ({
          user_id: uid,
          schedule_id: sched.id,
          status: 'active'
        }))
        await supabase.from('subscriptions').insert(subInserts)
      }
      alert("✅ Routes Published!")
      setAssignments({})
    } catch (err) {
      alert("Error: " + err.message)
    }
    setLoading(false)
  }

  const getAssignedDriverId = (userId) => {
    return Object.keys(assignments).find(dId => assignments[dId].includes(userId))
  }

  if (loading) return <div className="p-10 text-black">Loading Dispatcher...</div>

  return (
    <div className="h-full flex flex-col bg-zinc-900 text-white relative overflow-hidden rounded-3xl">
      
      {/* MAP AREA */}
      <div className="flex-1 relative z-0">
        <MapContainer center={[28.6692, 77.4538]} zoom={13} style={{ height: '100%', width: '100%' }} zoomControl={false}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
          
          {users.map(u => {
            const assignedToId = getAssignedDriverId(u.id)
            const color = assignedToId 
                ? (assignedToId === selectedDriver?.user_id ? '#10b981' : '#3b82f6') 
                : '#52525b' 

            return (
              <CircleMarker 
                key={u.id} 
                center={[u.home_lat, u.home_lng]} 
                radius={6}
                pathOptions={{ color: 'white', weight: 1, fillColor: color, fillOpacity: 1 }}
                eventHandlers={{ click: () => toggleAssignment(u.id) }}
              >
                <Popup><strong>{u.full_name}</strong></Popup>
              </CircleMarker>
            )
          })}
        </MapContainer>

        <div className="absolute top-4 left-4 z-[1000] bg-black/80 backdrop-blur p-4 rounded-xl border border-zinc-800 pointer-events-none">
           <h1 className="text-xl font-bold text-white">Dispatcher Mode</h1>
           <p className="text-xs text-zinc-400">Select a Driver below ➡️ Click Users to fill seats.</p>
        </div>
        
        <button 
           onClick={saveManifests}
           disabled={Object.keys(assignments).length === 0}
           className="absolute top-4 right-4 z-[1000] bg-white text-black px-6 py-3 rounded-full font-bold shadow-xl flex items-center gap-2 disabled:opacity-50 hover:scale-105 transition"
        >
           <Save size={18}/> Publish Routes
        </button>
      </div>

      {/* DRIVER SELECTOR (Robust Join) */}
      <div className="h-48 bg-black border-t border-zinc-800 flex flex-col z-10">
        <div className="px-6 py-2 text-xs font-bold text-zinc-500 uppercase tracking-widest">
           Available Fleet
        </div>
        
        <div className="flex-1 flex overflow-x-auto px-6 pb-6 gap-4 items-center">
          {drivers.map(d => {
            const isSelected = selectedDriver?.user_id === d.user_id
            const count = (assignments[d.user_id] || []).length
            // NATIVE JOIN DATA ACCESS 👇
            const capacity = d.vehicles?.capacity || 4 
            const model = d.vehicles?.model || 'Unassigned Car'

            return (
              <button 
                key={d.user_id}
                onClick={() => setSelectedDriver(d)}
                className={`flex-shrink-0 w-64 p-4 rounded-xl border transition-all text-left relative group ${
                  isSelected 
                  ? 'bg-zinc-800 border-white ring-1 ring-white' 
                  : 'bg-zinc-900 border-zinc-700 hover:border-zinc-500'
                }`}
              >
                <div className="absolute top-4 right-4 text-xs font-bold">
                  <span className={count > capacity ? 'text-red-500' : 'text-zinc-400'}>
                    {count} / {capacity}
                  </span>
                </div>

                <div className="flex items-center gap-3 mb-2">
                   <div className={`w-10 h-10 rounded-full flex items-center justify-center ${isSelected ? 'bg-white text-black' : 'bg-zinc-800 text-zinc-400'}`}>
                     <Car size={20} />
                   </div>
                   <div>
                     <p className="font-bold text-sm text-white">{model}</p>
                     <p className="text-xs text-zinc-500 font-mono">{d.license_number}</p>
                   </div>
                </div>
                
                <div className="w-full h-1.5 bg-zinc-800 rounded-full overflow-hidden mt-2">
                   <div 
                     className="h-full bg-green-500 transition-all duration-300" 
                     style={{ width: `${Math.min((count/capacity)*100, 100)}%` }}
                   ></div>
                </div>
              </button>
            )
          })}
        </div>
      </div>
    </div>
  )
}