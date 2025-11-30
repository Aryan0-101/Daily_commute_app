import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { MapContainer, TileLayer, Marker, Popup, CircleMarker, useMap } from 'react-leaflet'
import { Phone, MessageSquare, Wallet, LogOut, X, Menu, GripHorizontal } from 'lucide-react'
import { motion, AnimatePresence } from 'framer-motion'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// --- CUSTOM MARKERS ---
const createCustomIcon = (color) => L.divIcon({
  className: 'custom-icon',
  html: `<div style="background-color: ${color}; width: 16px; height: 16px; border: 3px solid white; border-radius: 50%; box-shadow: 0 4px 6px rgba(0,0,0,0.3);"></div>`,
  iconSize: [16, 16],
  iconAnchor: [8, 8]
});

// Helper: Recenter Map
function RecenterMap({ lat, lng }) {
  const map = useMap();
  useEffect(() => { 
    // CRITICAL FIX: Only recenter if we have VALID numbers (not null/undefined)
    if(typeof lat === 'number' && typeof lng === 'number') {
        map.setView([lat, lng], 14); 
    }
  }, [lat, lng, map]);
  return null;
}

const parsePoint = (wkt) => {
  if (!wkt) return null;
  const match = wkt.match(/\(([^ ]+) ([^ ]+)\)/)
  if (!match) return null;
  // Leaflet expects [Lat, Lng], PostGIS gives (Lng Lat)
  return [parseFloat(match[2]), parseFloat(match[1])]
}

export default function DailyCommute({ subscription }) {
  const [trip, setTrip] = useState(null)
  const [coTravelers, setCoTravelers] = useState([])
  const [stops, setStops] = useState([])
  const [showMenu, setShowMenu] = useState(false)
  
  useEffect(() => {
    // 1. Process Stops (CRITICAL FIX HERE)
    if(subscription.schedules?.routes?.stops) {
      const parsed = subscription.schedules.routes.stops
        .sort((a,b) => a.sequence_order - b.sequence_order)
        .map(s => ({...s, coords: parsePoint(s.location)}))
        .filter(s => s.coords !== null && s.coords[0] && s.coords[1]) // <--- REMOVES NULLS
      
      setStops(parsed)
    }
    
    fetchData()
    const interval = setInterval(fetchData, 5000)
    return () => clearInterval(interval)
  }, [])

  const fetchData = async () => {
    const todayStr = new Date().toLocaleDateString('en-CA')
    
    // Get Live Trip
    const { data: tripData } = await supabase
      .from('trips')
      .select('*, vehicles(model, plate_number)') // Fetch vehicle details too
      .eq('schedule_id', subscription.schedule_id)
      .gte('start_time', `${todayStr}T00:00:00`)
      .maybeSingle()
    
    if(tripData) setTrip(tripData)

    // Get Co-Travelers
    const { data: subs } = await supabase.from('subscriptions').select('user_id').eq('schedule_id', subscription.schedule_id).neq('user_id', subscription.user_id)
    if(subs?.length > 0) {
       const { data: users } = await supabase.from('users').select('id, full_name, phone_number, avatar_url').in('id', subs.map(s => s.user_id))
       setCoTravelers(users || [])
    }
  }

  // Map Center Logic (With Fallbacks)
  // If trip is live, use trip location. Else use first stop. Else use Default.
  const centerLat = (trip?.current_lat) ? trip.current_lat : (stops[0]?.coords?.[0] || 28.6692)
  const centerLng = (trip?.current_lng) ? trip.current_lng : (stops[0]?.coords?.[1] || 77.4538)

  return (
    <div className="h-screen flex flex-col bg-zinc-950 font-sans text-zinc-900 relative overflow-hidden">
      
      {/* 1. IMMERSIVE MAP */}
      <div className="absolute inset-0 z-0 opacity-80">
        <MapContainer 
            center={[centerLat, centerLng]} 
            zoom={13} 
            style={{ height: '100%', width: '100%' }} 
            zoomControl={false}
        >
          <TileLayer url="https://{s}.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}{r}.png" />
          
          {/* Render Stops (Safe now because we filtered nulls) */}
          {stops.map((s, i) => (
             <CircleMarker key={i} center={s.coords} radius={4} pathOptions={{ color: '#555', fillColor: 'white', fillOpacity: 1 }} />
          ))}

          {/* Render Live Driver */}
          {trip?.current_lat && trip?.current_lng && (
             <Marker position={[trip.current_lat, trip.current_lng]} icon={createCustomIcon('black')}>
               <Popup>Driver</Popup>
             </Marker>
          )}

          <RecenterMap lat={trip?.current_lat} lng={trip?.current_lng} />
        </MapContainer>
      </div>

      {/* 2. FLOATING HEADER */}
      <div className="absolute top-0 left-0 right-0 p-6 z-10 flex justify-between items-start bg-gradient-to-b from-black/80 to-transparent">
        <div>
          <h1 className="text-white text-2xl font-bold tracking-tight shadow-black drop-shadow-md">{subscription.schedules.routes.name}</h1>
          <div className="flex items-center gap-2 mt-1">
             <span className={`w-2 h-2 rounded-full ${trip?.status === 'started' ? 'bg-emerald-500 animate-pulse' : 'bg-yellow-500'}`}></span>
             <p className="text-zinc-300 text-sm font-medium">
               {trip?.status === 'started' ? 'Live' : 'Waiting for Driver'}
             </p>
          </div>
        </div>
        <button onClick={() => setShowMenu(true)} className="bg-white/10 backdrop-blur-md p-3 rounded-full text-white hover:bg-white hover:text-black transition-all">
          <Menu size={20} />
        </button>
      </div>

      {/* 3. BOTTOM SHEET */}
      <motion.div 
        initial={{ y: "80%" }}
        animate={{ y: "10%" }}
        drag="y"
        dragConstraints={{ top: 0, bottom: 500 }}
        className="absolute bottom-0 left-0 right-0 bg-white rounded-t-[2.5rem] z-20 shadow-[0_-10px_40px_rgba(0,0,0,0.5)] h-[90vh] flex flex-col"
      >
        <div className="w-full flex justify-center pt-4 pb-2 cursor-grab active:cursor-grabbing">
          <div className="w-12 h-1.5 bg-zinc-200 rounded-full"></div>
        </div>

        <div className="px-8 pt-4 pb-20 overflow-y-auto">
          {/* Driver Card */}
          <div className="flex items-center justify-between mb-8 pb-8 border-b border-zinc-100">
            <div>
              <p className="text-xs font-bold text-zinc-400 uppercase tracking-widest mb-1">Vehicle</p>
              <h3 className="text-2xl font-bold text-black">{trip?.vehicles?.model || 'Black Sedan'}</h3>
              <p className="text-zinc-500 font-mono">{trip?.vehicles?.plate_number || 'DL-XX-0000'}</p>
            </div>
            <div className="w-16 h-16 bg-zinc-100 rounded-2xl flex items-center justify-center border border-zinc-200 text-3xl">
               🚖
            </div>
          </div>

          {/* Manifest */}
          <h4 className="text-lg font-bold mb-4 flex items-center justify-between">
            <span>Co-Travelers</span>
            <span className="text-xs bg-zinc-100 px-2 py-1 rounded-full text-zinc-500">{coTravelers.length + 1} Onboard</span>
          </h4>

          <div className="space-y-4">
             <div className="flex items-center gap-4 group cursor-pointer">
                <div className="w-12 h-12 bg-black rounded-full text-white flex items-center justify-center font-bold shadow-lg shadow-zinc-200">Me</div>
                <div className="flex-1">
                  <p className="font-bold text-zinc-900">You</p>
                  <p className="text-xs text-zinc-400">Seat 1 • Confirmed</p>
                </div>
             </div>

             {coTravelers.map((user) => (
                <div key={user.id} className="flex items-center gap-4">
                  <img src={user.avatar_url} className="w-12 h-12 rounded-full grayscale hover:grayscale-0 transition-all border border-zinc-100 object-cover" />
                  <div className="flex-1">
                    <p className="font-bold text-zinc-900">{user.full_name}</p>
                    <p className="text-xs text-zinc-400">Passenger</p>
                  </div>
                  <div className="flex gap-2 opacity-50 hover:opacity-100 transition-opacity">
                    <a href={`tel:${user.phone_number}`} className="p-2 bg-zinc-100 rounded-full hover:bg-black hover:text-white transition"><Phone size={16}/></a>
                    <button className="p-2 bg-zinc-100 rounded-full hover:bg-black hover:text-white transition"><MessageSquare size={16}/></button>
                  </div>
                </div>
             ))}
          </div>
        </div>
      </motion.div>

      {/* 4. MENU MODAL */}
      <AnimatePresence>
      {showMenu && (
        <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} className="absolute inset-0 z-50 bg-black/90 backdrop-blur-xl flex flex-col p-8 text-white">
           <div className="flex justify-end">
             <button onClick={() => setShowMenu(false)} className="p-2 bg-white/10 rounded-full hover:bg-white hover:text-black transition"><X/></button>
           </div>
           
           <div className="mt-10 space-y-8">
             <div>
               <p className="text-zinc-500 text-sm uppercase tracking-widest mb-2">Subscription</p>
               <h2 className="text-4xl font-bold">29 Days</h2>
               <p className="text-zinc-400">Remaining in plan</p>
             </div>
             
             <div className="space-y-3">
               <button className="w-full py-4 bg-white text-black font-bold rounded-xl hover:scale-[1.02] transition-transform flex items-center justify-center gap-2">
                 <Wallet size={20}/> Recharge Wallet
               </button>
               <button onClick={() => { if(confirm('Logout?')) window.location.reload() }} className="w-full py-4 border border-zinc-800 text-zinc-400 font-bold rounded-xl hover:bg-zinc-900 hover:text-white transition flex items-center justify-center gap-2">
                 <LogOut size={20}/> Sign Out
               </button>
             </div>
           </div>
        </motion.div>
      )}
      </AnimatePresence>
    </div>
  )
}