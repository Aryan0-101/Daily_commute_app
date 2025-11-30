import { useState, useEffect } from 'react'
import { supabase } from './supabaseClient'
import { Navigation, MapPin, Radio } from 'lucide-react'
import { MapContainer, TileLayer, Marker, Popup, useMap } from 'react-leaflet'
import { motion } from 'framer-motion'
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// Import the new Login Page
import Login from './pages/Login'

// --- LEAFLET ICON FIX ---
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({ iconUrl: icon, shadowUrl: iconShadow, iconSize: [25, 41], iconAnchor: [12, 41] });
L.Marker.prototype.options.icon = DefaultIcon;

// Helper: Recenter Map
function RecenterMap({ lat, lng }) {
  const map = useMap();
  useEffect(() => { if(lat && lng) map.setView([lat, lng], 15); }, [lat, lng, map]);
  return null;
}

export default function App() {
  const [session, setSession] = useState(null)
  
  // State for "Mock" login (Direct Entry)
  const [userId, setUserId] = useState(null)

  useEffect(() => {
    // Check for real Supabase session (Optional, if you go back to real auth later)
    supabase.auth.getSession().then(({ data: { session } }) => {
      if(session) setUserId(session.user.id)
    })
  }, [])

  // If we don't have a User ID yet, show the Login Screen
  if (!userId) {
    return <Login onLogin={(id) => setUserId(id)} />
  }

  // If we DO have an ID, show the Dashboard
  return <DriverDashboard userId={userId} onLogout={() => setUserId(null)} />
}

// --- THE DASHBOARD COMPONENT (Moved here for cleanliness) ---
function DriverDashboard({ userId, onLogout }) {
  const [isLive, setIsLive] = useState(false)
  const [trip, setTrip] = useState(null)
  const [location, setLocation] = useState({ lat: 28.6692, lng: 77.4538 })
  
  useEffect(() => {
    const fetchTrip = async () => {
      const { data } = await supabase
        .from('trips')
        .select(`*, routes(name, stops(name))`) // Fetch route name
        .eq('driver_id', userId) // Find trip for THIS driver
        .eq('status', 'scheduled')
        .maybeSingle()
      
      if (data) {
        setTrip(data)
        if(data.current_lat) setLocation({ lat: data.current_lat, lng: data.current_lng })
      }
    }
    fetchTrip()
  }, [userId])

  // Simulation Logic
  useEffect(() => {
    let interval;
    if (isLive && trip) {
      let currentLat = location.lat; let currentLng = location.lng
      interval = setInterval(async () => {
        currentLat -= 0.0001; currentLng -= 0.0001
        setLocation({ lat: currentLat, lng: currentLng })
        
        await supabase.from('trips').update({ 
          current_lat: currentLat, current_lng: currentLng, status: 'started', last_updated: new Date()
        }).eq('id', trip.id)
      }, 3000)
    }
    return () => clearInterval(interval)
  }, [isLive, trip])

  return (
    <div className="h-screen flex flex-col bg-white font-sans text-black">
      
      {/* HEADER */}
      <div className="p-6 border-b border-zinc-100 flex justify-between items-end bg-white z-10">
        <div>
          <p className="text-xs font-bold text-zinc-400 uppercase tracking-wider mb-1">Current Route</p>
          <h1 className="text-2xl font-black tracking-tight leading-none">
            {trip?.routes?.name || 'No Shift Assigned'}
          </h1>
        </div>
        <button onClick={onLogout} className="text-xs font-bold text-zinc-400 underline">Logout</button>
      </div>

      {/* MAP */}
      <div className="flex-1 relative bg-zinc-100">
        <MapContainer center={[location.lat, location.lng]} zoom={15} style={{ height: '100%', width: '100%' }} zoomControl={false}>
          <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />
          <Marker position={[location.lat, location.lng]}><Popup>You</Popup></Marker>
          {isLive && <RecenterMap lat={location.lat} lng={location.lng} />}
        </MapContainer>
        
        {trip && (
          <div className="absolute top-4 left-4 bg-black text-white px-6 py-4 rounded-xl shadow-xl z-[1000]">
            <p className="text-zinc-500 text-xs font-bold uppercase mb-1">Next Stop</p>
            <p className="text-xl font-bold">{trip.routes?.stops?.[0]?.name || 'Start Point'}</p>
          </div>
        )}
      </div>

      {/* CONTROLS */}
      <div className="p-6 pb-10 bg-white border-t border-zinc-100 shadow-[0_-10px_40px_rgba(0,0,0,0.05)] z-20">
        {trip ? (
          <motion.button 
            whileTap={{ scale: 0.95 }}
            onClick={() => setIsLive(!isLive)}
            className={`w-full py-6 rounded-2xl text-2xl font-black tracking-wide shadow-xl flex items-center justify-center gap-4 transition-all ${
              isLive 
              ? 'bg-red-600 text-white hover:bg-red-700' 
              : 'bg-black text-white hover:bg-zinc-800'
            }`}
          >
            {isLive ? ( <> <MapPin size={32}/> STOP </> ) : ( <> <Navigation size={32}/> START </> )}
          </motion.button>
        ) : (
          <div className="text-center text-zinc-400 font-bold py-4">Waiting for Agency to assign route...</div>
        )}
      </div>
    </div>
  )
}