import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { MapContainer, TileLayer, Marker, useMapEvents } from 'react-leaflet'
import { MapPin, Trash2, Save } from 'lucide-react' // Added Save icon
import L from 'leaflet'
import 'leaflet/dist/leaflet.css'

// --- FIX ICONS ---
import icon from 'leaflet/dist/images/marker-icon.png';
import iconShadow from 'leaflet/dist/images/marker-shadow.png';
let DefaultIcon = L.icon({
    iconUrl: icon, shadowUrl: iconShadow,
    iconSize: [25, 41], iconAnchor: [12, 41]
});
L.Marker.prototype.options.icon = DefaultIcon;

export default function SimpleRouteBuilder({ agencyId }) {
  const [routes, setRoutes] = useState([])
  const [name, setName] = useState('')
  const [dropLocation, setDropLocation] = useState(null)
  const [loading, setLoading] = useState(false)

  useEffect(() => { fetchRoutes() }, [])

  const fetchRoutes = async () => {
    const { data } = await supabase.from('routes').select('*').eq('agency_id', agencyId)
    setRoutes(data || [])
  }

  function LocationMarker() {
    useMapEvents({ click(e) { setDropLocation(e.latlng) } })
    return dropLocation ? <Marker position={dropLocation}></Marker> : null
  }

  const createRoute = async () => {
    if (!name || !dropLocation) return alert("Enter name and select drop location")
    setLoading(true)
    
    // 1. Create Route Header
    const { data: route, error } = await supabase.from('routes').insert([{
      agency_id: agencyId,
      name: name
    }]).select().single()

    if (error) {
      alert(error.message)
    } else {
      // 2. Create the "Drop Point" automatically
      await supabase.from('stops').insert([{
        route_id: route.id,
        name: `${name} Drop Point`,
        sequence_order: 1,
        stop_type: 'drop',
        location: `POINT(${dropLocation.lng} ${dropLocation.lat})`
      }])
      fetchRoutes()
      setName('')
      setDropLocation(null)
    }
    setLoading(false)
  }

  const deleteRoute = async (id) => {
    if(!confirm("Delete Route?")) return
    await supabase.from('routes').delete().eq('id', id)
    fetchRoutes()
  }

  return (
    // FIX: Changed 'h-full' to 'h-[80vh]' to force a real height
    <div className="flex h-[80vh] bg-zinc-50 font-sans border border-zinc-200 rounded-2xl overflow-hidden">
      
      {/* Sidebar Form */}
      <div className="w-80 bg-white border-r border-zinc-200 p-6 flex flex-col shadow-xl z-10">
        <h2 className="text-xl font-bold mb-6 flex items-center gap-2">
          <MapPin className="text-black"/> Routes
        </h2>

        <div className="space-y-4 mb-8">
          <div>
            <label className="text-xs font-bold text-zinc-400 uppercase">Route Name</label>
            <input className="w-full border-b-2 border-zinc-200 py-2 outline-none font-bold focus:border-black transition-colors" 
              placeholder="e.g. Bennett Morning" value={name} onChange={e => setName(e.target.value)} />
          </div>
          <div className={`text-xs p-2 rounded border ${dropLocation ? 'bg-green-50 border-green-200 text-green-700' : 'bg-zinc-100 border-zinc-200 text-zinc-500'}`}>
            {dropLocation ? "✅ Drop Location Set" : "👇 Click map to set Drop point"}
          </div>
          <button onClick={createRoute} disabled={loading} className="w-full bg-black text-white py-3 rounded-xl font-bold hover:scale-105 transition-transform flex items-center justify-center gap-2">
            {loading ? 'Saving...' : <><Save size={16}/> Create Route</>}
          </button>
        </div>

        <div className="flex-1 overflow-y-auto space-y-2 pr-1">
          {routes.length === 0 && <p className="text-xs text-zinc-400 text-center mt-10">No routes yet.</p>}
          {routes.map(r => (
            <div key={r.id} className="flex justify-between items-center p-3 bg-zinc-50 rounded-lg border border-zinc-100 group hover:border-zinc-300 transition-colors">
              <span className="font-medium text-sm truncate">{r.name}</span>
              <button onClick={() => deleteRoute(r.id)} className="text-zinc-300 hover:text-red-500 transition-colors"><Trash2 size={16}/></button>
            </div>
          ))}
        </div>
      </div>

      {/* Map Area */}
      <div className="flex-1 relative z-0">
        <MapContainer 
            center={[28.5355, 77.3910]} // Default: Noida/Ghaziabad
            zoom={11} 
            style={{ height: '100%', width: '100%' }}
        >
          {/* Light Mode Tiles for clean look */}
          <TileLayer url="https://{s}.basemaps.cartocdn.com/rastertiles/voyager/{z}/{x}/{y}{r}.png" />
          <LocationMarker />
        </MapContainer>
        
        {!dropLocation && (
            <div className="absolute top-4 right-4 bg-white/90 backdrop-blur px-4 py-2 rounded-lg shadow-lg z-[1000] text-xs font-bold text-zinc-600">
                Click map to set the University/Office location
            </div>
        )}
      </div>
    </div>
  )
}