import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { motion, AnimatePresence } from 'framer-motion'
import { User, Car, Plus, Save, Trash, GripVertical } from 'lucide-react'

export default function DragDispatch({ agencyId }) {
  const [selectedRouteId, setSelectedRouteId] = useState('')
  const [routes, setRoutes] = useState([])
  
  // Resources
  const [poolUsers, setPoolUsers] = useState([])
  const [poolDrivers, setPoolDrivers] = useState([])
  
  // The Canvas (Active Trips)
  const [trips, setTrips] = useState([]) // Array of { id: tempId, driver: obj, users: [obj] }

  useEffect(() => {
    loadRoutes()
  }, [])

  useEffect(() => {
    if(selectedRouteId) loadResources()
  }, [selectedRouteId])

  const loadRoutes = async () => {
    const { data } = await supabase.from('routes').select('*').eq('agency_id', agencyId)
    setRoutes(data || [])
  }

  const loadResources = async () => {
    // 1. Get Users who want this SPECIFIC route (The Waitlist)
    const { data: users } = await supabase
      .from('users')
      .select('*')
      .eq('role', 'traveler')
      .eq('preferred_route_id', selectedRouteId)
    // 2. Get Drivers
    const { data: drivers } = await supabase.from('drivers').select('*, vehicles(*)').eq('agency_id', agencyId)
    
    setPoolUsers(users || [])
    setPoolDrivers(drivers || [])
    setTrips([]) // Clear canvas on route change
  }

  // --- DRAG HANDLERS ---
  const handleDragStart = (e, type, data, sourceId) => {
    e.dataTransfer.setData("type", type)
    e.dataTransfer.setData("data", JSON.stringify(data))
    e.dataTransfer.setData("sourceId", sourceId) // 'pool' or tripId
  }

  const handleDropOnTrip = (e, tripId) => {
    e.preventDefault()
    const type = e.dataTransfer.getData("type")
    const data = JSON.parse(e.dataTransfer.getData("data"))
    const sourceId = e.dataTransfer.getData("sourceId")

    if (type === 'driver') {
      // Assign Driver to Trip
      setTrips(trips.map(t => t.id === tripId ? { ...t, driver: data } : t))
      if (sourceId === 'pool') setPoolDrivers(poolDrivers.filter(d => d.user_id !== data.user_id))
    } 
    else if (type === 'user') {
      // Add User to Trip
      const targetTrip = trips.find(t => t.id === tripId)
      if (targetTrip.users.find(u => u.id === data.id)) return // Already in this trip

      setTrips(trips.map(t => t.id === tripId ? { ...t, users: [...t.users, data] } : t))
      if (sourceId === 'pool') setPoolUsers(poolUsers.filter(u => u.id !== data.id))
    }
  }

  const handleDropOnPool = (e, type) => {
    e.preventDefault()
    const itemType = e.dataTransfer.getData("type")
    if (itemType !== type) return // Can't drop user in driver pool
    
    const data = JSON.parse(e.dataTransfer.getData("data"))
    const sourceId = e.dataTransfer.getData("sourceId")
    if (sourceId === 'pool') return // Dropped on self

    // Remove from Trip and add back to Pool
    setTrips(trips.map(t => t.id === sourceId ? {
      ...t, 
      driver: itemType === 'driver' ? null : t.driver,
      users: itemType === 'user' ? t.users.filter(u => u.id !== data.id) : t.users
    } : t))

    if (itemType === 'driver') setPoolDrivers([...poolDrivers, data])
    if (itemType === 'user') setPoolUsers([...poolUsers, data])
  }

  const addNewTripCard = () => {
    setTrips([...trips, { id: crypto.randomUUID(), driver: null, users: [] }])
  }

  const publishManifests = async () => {
    if(!confirm("Publish these trips? This will notify drivers.")) return
    
    for (const trip of trips) {
      if(!trip.driver) continue
      
      // 1. Create Schedule Entry
      const { data: sched } = await supabase.from('schedules').insert([{
        agency_id: agencyId,
        route_id: selectedRouteId,
        driver_id: trip.driver.user_id,
        start_time: '08:00:00',
        is_active: true
      }]).select().single()

      // 2. Create Subscriptions
      const subs = trip.users.map(u => ({
        user_id: u.id,
        schedule_id: sched.id,
        status: 'active'
      }))
      await supabase.from('subscriptions').insert(subs)
    }
    alert("✅ Published!")
    setTrips([])
    loadResources()
  }

  return (
    <div className="h-full bg-zinc-900 text-white flex flex-col font-sans overflow-hidden">
      
      {/* HEADER: SELECT ROUTE */}
      <div className="p-4 border-b border-zinc-800 flex justify-between items-center bg-black">
        <div className="flex items-center gap-4">
          <h2 className="text-lg font-bold text-zinc-400 uppercase tracking-widest">Dispatcher</h2>
          <select 
            className="bg-zinc-800 border border-zinc-700 text-white px-4 py-2 rounded-lg outline-none font-bold"
            value={selectedRouteId}
            onChange={e => setSelectedRouteId(e.target.value)}
          >
            <option value="">-- Select Route to Plan --</option>
            {routes.map(r => <option key={r.id} value={r.id}>{r.name}</option>)}
          </select>
        </div>
        <button 
          onClick={publishManifests}
          disabled={trips.length === 0}
          className="bg-white text-black px-6 py-2 rounded-full font-bold shadow-lg shadow-zinc-800 hover:scale-105 transition disabled:opacity-50"
        >
          <Save size={18} className="inline mr-2"/> Publish All
        </button>
      </div>

      {!selectedRouteId ? (
        <div className="flex-1 flex items-center justify-center text-zinc-600">Select a route to begin dispatching</div>
      ) : (
        <div className="flex-1 flex flex-col overflow-hidden">
          
          {/* ZONE 1: USER POOL (Top) */}
          <div 
            className="h-32 bg-zinc-900 border-b border-zinc-800 p-4 flex gap-3 overflow-x-auto items-center"
            onDragOver={e => e.preventDefault()}
            onDrop={e => handleDropOnPool(e, 'user')}
          >
            <div className="min-w-[100px] text-xs font-bold text-zinc-600 uppercase">Waitlist ({poolUsers.length})</div>
            {poolUsers.map(u => (
              <div 
                key={u.id} 
                draggable 
                onDragStart={e => handleDragStart(e, 'user', u, 'pool')}
                className="min-w-[140px] p-2 bg-zinc-800 rounded-lg border border-zinc-700 cursor-grab active:cursor-grabbing hover:border-zinc-500 transition"
              >
                <div className="flex items-center gap-2">
                  <div className="w-6 h-6 rounded-full bg-zinc-700 overflow-hidden"><img src={u.avatar_url}/></div>
                  <div className="truncate text-sm font-medium">{u.full_name}</div>
                </div>
              </div>
            ))}
          </div>

          {/* ZONE 2: ACTIVE TRIPS (Center Canvas) */}
          <div className="flex-1 bg-black p-8 overflow-x-auto flex gap-6 items-start">
            
            {trips.map(trip => (
              <div 
                key={trip.id}
                onDragOver={e => e.preventDefault()}
                onDrop={e => handleDropOnTrip(e, trip.id)}
                className="min-w-[300px] bg-zinc-900 rounded-2xl border-2 border-dashed border-zinc-800 flex flex-col transition-colors hover:border-zinc-600"
              >
                {/* Header: Driver Slot */}
                <div className={`p-4 border-b border-zinc-800 rounded-t-2xl ${trip.driver ? 'bg-zinc-800' : 'bg-zinc-900/50'}`}>
                  {trip.driver ? (
                    <div 
                      draggable 
                      onDragStart={e => handleDragStart(e, 'driver', trip.driver, trip.id)}
                      className="flex items-center justify-between cursor-grab"
                    >
                      <div>
                        <p className="font-bold text-white">{trip.driver.user?.full_name || 'Driver'}</p>
                        <p className="text-xs text-zinc-400 font-mono">{trip.driver.vehicles?.model} • {trip.driver.license_number}</p>
                      </div>
                      <Car size={20} className="text-green-500"/>
                    </div>
                  ) : (
                    <div className="text-center text-zinc-600 text-sm py-2">Drop Driver Here</div>
                  )}
                </div>

                {/* Body: User Slots */}
                <div className="p-4 space-y-2 min-h-[150px]">
                  {trip.users.map(u => (
                    <div 
                      key={u.id}
                      draggable
                      onDragStart={e => handleDragStart(e, 'user', u, trip.id)}
                      className="flex items-center gap-3 p-2 bg-zinc-800/50 rounded-lg border border-zinc-700/50 cursor-grab"
                    >
                      <img src={u.avatar_url} className="w-6 h-6 rounded-full"/>
                      <span className="text-sm text-zinc-300">{u.full_name}</span>
                    </div>
                  ))}
                  {trip.users.length === 0 && <div className="text-center text-zinc-700 text-xs py-4">Drop Passengers Here</div>}
                </div>

                <div className="p-2 border-t border-zinc-800 text-center">
                   <span className="text-xs font-bold text-zinc-500">{trip.users.length} Seats Filled</span>
                </div>
              </div>
            ))}

            {/* Add New Trip Button */}
            <button 
              onClick={addNewTripCard}
              className="min-w-[60px] h-[300px] rounded-2xl border-2 border-dashed border-zinc-800 flex items-center justify-center text-zinc-600 hover:text-white hover:border-white transition"
            >
              <Plus size={32} />
            </button>

          </div>

          {/* ZONE 3: DRIVER GARAGE (Bottom) */}
          <div 
            className="h-32 bg-zinc-900 border-t border-zinc-800 p-4 flex gap-3 overflow-x-auto items-center"
            onDragOver={e => e.preventDefault()}
            onDrop={e => handleDropOnPool(e, 'driver')}
          >
            <div className="min-w-[100px] text-xs font-bold text-zinc-600 uppercase">Garage ({poolDrivers.length})</div>
            {poolDrivers.map(d => (
              <div 
                key={d.user_id} 
                draggable 
                onDragStart={e => handleDragStart(e, 'driver', d, 'pool')}
                className="min-w-[160px] p-3 bg-zinc-800 rounded-lg border border-zinc-700 cursor-grab active:cursor-grabbing hover:border-zinc-500 hover:bg-zinc-750 transition"
              >
                <div className="flex items-center gap-2 mb-1">
                  <Car size={16} className="text-zinc-400"/>
                  <span className="font-bold text-sm truncate">{d.vehicles?.model || 'No Car'}</span>
                </div>
                <div className="text-xs text-zinc-500 font-mono">{d.license_number}</div>
              </div>
            ))}
          </div>

        </div>
      )}
    </div>
  )
}