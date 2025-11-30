import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { Car, User, Plus, Trash2, LayoutGrid, AlertCircle, Link as LinkIcon } from 'lucide-react'

export default function FleetManager({ agencyId }) {
  const [activeTab, setActiveTab] = useState('drivers')
  const [drivers, setDrivers] = useState([])
  const [vehicles, setVehicles] = useState([])
  const [loading, setLoading] = useState(true)

  // Forms
  // NEW: Changed 'assignDriverLicense' to 'assignDriverId'
  const [newVehicle, setNewVehicle] = useState({ model: '', plate: '', capacity: 4, assignDriverId: '' })
  const [newDriver, setNewDriver] = useState({ name: '', phone: '', license: '', vehicleId: '' })

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    setLoading(true)
    // 1. Fetch Vehicles
    const { data: vData } = await supabase.from('vehicles').select('*').eq('agency_id', agencyId)
    setVehicles(vData || [])

    // 2. Fetch Drivers
    const { data: dData } = await supabase
      .from('drivers')
      .select(`
        user_id, license_number, is_active, vehicle_id,
        vehicles (model, plate_number)
      `)
      .eq('agency_id', agencyId)
    
    if (dData && dData.length > 0) {
       const ids = dData.map(d => d.user_id)
       const { data: uData } = await supabase.from('users').select('*').in('id', ids)
       
       const merged = dData.map(d => ({
         ...d,
         user: uData?.find(u => u.id === d.user_id) || { full_name: 'Unknown', phone_number: 'N/A' }
       }))
       setDrivers(merged)
    } else {
       setDrivers([])
    }
    setLoading(false)
  }

  // Helper: Filter for drivers who DON'T have a vehicle yet
  const unassignedDrivers = drivers.filter(d => !d.vehicle_id)

  // --- ACTIONS ---

  const addVehicle = async (e) => {
    e.preventDefault()
    
    // 1. Create the Vehicle
    const { data: vehicleData, error: vError } = await supabase.from('vehicles').insert([{
      agency_id: agencyId,
      model: newVehicle.model,
      plate_number: newVehicle.plate,
      capacity: newVehicle.capacity
    }])
    .select()
    .single()

    if(vError) return alert(vError.message)

    // 2. If a Driver was selected from Dropdown, link them
    if (newVehicle.assignDriverId) {
        const { error: updateError } = await supabase
            .from('drivers')
            .update({ vehicle_id: vehicleData.id })
            .eq('user_id', newVehicle.assignDriverId) // Use ID directly
        
        if (updateError) {
            alert("Vehicle created, but failed to link driver: " + updateError.message)
        } else {
            alert("✅ Vehicle Added & Driver Assigned!")
        }
    } else {
        alert("✅ Vehicle Added (Unassigned)")
    }

    setNewVehicle({ model: '', plate: '', capacity: 4, assignDriverId: '' })
    fetchData()
  }

  const addDriver = async (e) => {
    e.preventDefault()
    
    // 1. Create Placeholder User
    const fakeId = crypto.randomUUID()
    const { error: uError } = await supabase.from('users').insert([{
      id: fakeId,
      full_name: newDriver.name,
      phone_number: newDriver.phone,
      role: 'driver',
      avatar_url: `https://ui-avatars.com/api/?name=${newDriver.name}&background=random`
    }])

    if (uError) return alert("User creation failed: " + uError.message)

    // 2. Create Driver Entry
    const { error: dError } = await supabase.from('drivers').insert([{
      user_id: fakeId,
      agency_id: agencyId,
      license_number: newDriver.license,
      vehicle_id: newDriver.vehicleId || null 
    }])

    if (dError) alert("Driver add failed: " + dError.message)
    else {
      setNewDriver({ name: '', phone: '', license: '', vehicleId: '' })
      fetchData()
    }
  }

  const deleteItem = async (table, idColumn, id) => {
    if(!confirm("Delete this item?")) return
    await supabase.from(table).delete().eq(idColumn, id)
    fetchData()
  }

  const getDriverForVehicle = (vehicleId) => {
      const driver = drivers.find(d => d.vehicle_id === vehicleId)
      return driver ? driver.user.full_name : 'Unassigned'
  }

  if (loading) return <div className="p-10">Loading Fleet...</div>

  return (
    <div className="p-6 h-full flex flex-col bg-zinc-50">
      
      {/* Header & Tabs */}
      <div className="flex justify-between items-center mb-8">
        <h2 className="text-2xl font-bold flex items-center gap-2">
          <LayoutGrid className="text-blue-600"/> Fleet Manager
        </h2>
        <div className="bg-white p-1 rounded-lg border flex shadow-sm">
          <button onClick={() => setActiveTab('drivers')} className={`px-4 py-2 rounded-md font-bold text-sm transition-all ${activeTab === 'drivers' ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
            Drivers ({drivers.length})
          </button>
          <button onClick={() => setActiveTab('vehicles')} className={`px-4 py-2 rounded-md font-bold text-sm transition-all ${activeTab === 'vehicles' ? 'bg-black text-white' : 'text-gray-500 hover:bg-gray-100'}`}>
            Vehicles ({vehicles.length})
          </button>
        </div>
      </div>

      <div className="flex gap-8 items-start">
        
        {/* LEFT: LIST */}
        <div className="flex-1 grid grid-cols-1 md:grid-cols-2 gap-4">
          
          {activeTab === 'drivers' && drivers.map(d => (
            <div key={d.user_id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex justify-between items-center group">
               <div className="flex items-center gap-3">
                 <img src={d.user.avatar_url} className="w-12 h-12 rounded-full bg-gray-100 object-cover"/>
                 <div>
                   <p className="font-bold text-gray-800">{d.user.full_name}</p>
                   <p className="text-xs text-blue-600 font-bold flex items-center gap-1">
                     <Car size={10}/> {d.vehicles?.model || 'Unassigned'}
                   </p>
                   <p className="text-[10px] text-gray-400 font-mono mt-0.5">{d.license_number}</p>
                 </div>
               </div>
               <button onClick={() => deleteItem('drivers', 'user_id', d.user_id)} className="p-2 text-gray-300 hover:text-red-500 hover:bg-red-50 rounded-full transition"><Trash2 size={16} /></button>
            </div>
          ))}

          {activeTab === 'vehicles' && vehicles.map(v => (
            <div key={v.id} className="bg-white p-4 rounded-xl shadow-sm border border-gray-100 flex justify-between items-center">
               <div className="flex items-center gap-3">
                 <div className="w-12 h-12 bg-blue-50 text-blue-600 rounded-xl flex items-center justify-center">
                   <Car size={24} />
                 </div>
                 <div>
                   <p className="font-bold text-gray-800">{v.model}</p>
                   <p className="text-xs text-gray-500 font-mono bg-gray-100 px-1 rounded inline-block mb-1">{v.plate_number}</p>
                   <p className="text-[10px] text-gray-400 flex items-center gap-1">
                       <User size={10}/> Assigned: {getDriverForVehicle(v.id)}
                   </p>
                 </div>
               </div>
               <div className="text-right">
                 <span className="text-xs font-bold text-gray-400 uppercase block">Seats</span>
                 <span className="font-bold text-lg">{v.capacity}</span>
               </div>
            </div>
          ))}
        </div>

        {/* RIGHT: ADD FORM */}
        <div className="w-80 bg-white p-6 rounded-xl shadow-lg border border-gray-200 sticky top-0">
          <h3 className="font-bold text-lg mb-4 flex items-center gap-2">
            <Plus size={18} className="text-green-600"/> Add {activeTab === 'drivers' ? 'Driver' : 'Vehicle'}
          </h3>

          {activeTab === 'drivers' ? (
            <form onSubmit={addDriver} className="space-y-4">
              <div><label className="text-xs font-bold text-gray-400 uppercase">Full Name</label><input required className="w-full border p-2 rounded mt-1" value={newDriver.name} onChange={e => setNewDriver({...newDriver, name: e.target.value})}/></div>
              <div><label className="text-xs font-bold text-gray-400 uppercase">Phone Number</label><input required className="w-full border p-2 rounded mt-1" value={newDriver.phone} onChange={e => setNewDriver({...newDriver, phone: e.target.value})}/></div>
              <div><label className="text-xs font-bold text-gray-400 uppercase">License Number</label><input required className="w-full border p-2 rounded mt-1" value={newDriver.license} onChange={e => setNewDriver({...newDriver, license: e.target.value})}/></div>
              
              {/* Assign Vehicle Dropdown */}
              <div>
                <label className="text-xs font-bold text-gray-400 uppercase">Assign Existing Vehicle</label>
                <select className="w-full border p-2 rounded mt-1" value={newDriver.vehicleId} onChange={e => setNewDriver({...newDriver, vehicleId: e.target.value})}>
                  <option value="">-- No Vehicle --</option>
                  {vehicles.map(v => ( <option key={v.id} value={v.id}>{v.model} ({v.plate_number})</option> ))}
                </select>
              </div>

              <button className="w-full bg-black text-white font-bold py-3 rounded-lg hover:bg-gray-800">Add Driver</button>
            </form>
          ) : (
            <form onSubmit={addVehicle} className="space-y-4">
              <div><label className="text-xs font-bold text-gray-400 uppercase">Vehicle Model</label><input required className="w-full border p-2 rounded mt-1" value={newVehicle.model} onChange={e => setNewVehicle({...newVehicle, model: e.target.value})}/></div>
              <div><label className="text-xs font-bold text-gray-400 uppercase">Plate Number</label><input required className="w-full border p-2 rounded mt-1" value={newVehicle.plate} onChange={e => setNewVehicle({...newVehicle, plate: e.target.value})}/></div>
              <div><label className="text-xs font-bold text-gray-400 uppercase">Seat Capacity</label><input type="number" className="w-full border p-2 rounded mt-1" value={newVehicle.capacity} onChange={e => setNewVehicle({...newVehicle, capacity: e.target.value})}/></div>
              
              {/* NEW: DROPDOWN FOR DRIVERS */}
              <div className="p-3 bg-zinc-50 border border-zinc-200 rounded-lg">
                 <label className="text-xs font-bold text-blue-600 uppercase flex items-center gap-1"><LinkIcon size={12}/> Link Driver (Optional)</label>
                 
                 <select 
                   className="w-full border p-2 rounded mt-1 text-sm bg-white"
                   value={newVehicle.assignDriverId} 
                   onChange={e => setNewVehicle({...newVehicle, assignDriverId: e.target.value})}
                 >
                   <option value="">-- Select Unassigned Driver --</option>
                   {unassignedDrivers.map(d => (
                     <option key={d.user_id} value={d.user_id}>
                       {d.user.full_name} ({d.license_number})
                     </option>
                   ))}
                 </select>
                 
                 {unassignedDrivers.length === 0 && <p className="text-[10px] text-gray-400 mt-1">All drivers currently have cars.</p>}
              </div>

              <button className="w-full bg-black text-white font-bold py-3 rounded-lg hover:bg-gray-800">Add Vehicle</button>
            </form>
          )}
        </div>

      </div>
    </div>
  )
}