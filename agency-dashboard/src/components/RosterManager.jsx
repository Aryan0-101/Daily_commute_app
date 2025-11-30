import { useState, useEffect } from 'react'
import { supabase } from '../supabaseClient'
import { Users, Bus, ArrowRightLeft, UserCircle, X, Clock } from 'lucide-react'

export default function RosterManager({ agencyId }) {
  const [groupedSchedules, setGroupedSchedules] = useState({})
  const [subscriptions, setSubscriptions] = useState([])
  const [loading, setLoading] = useState(true)

  // Modal State
  const [moveModal, setMoveModal] = useState(null)
  const [targetSchedule, setTargetSchedule] = useState('')

  useEffect(() => {
    fetchData()
  }, [])

  const fetchData = async () => {
    // 1. Get ALL Schedules (Route + Driver combos)
    const { data: schedData } = await supabase
      .from('schedules')
      .select(`
        id, start_time,
        routes (id, name),
        drivers (license_number)
      `)
      .eq('agency_id', agencyId)
      .eq('is_active', true)
      .order('start_time')
    
    // 2. Group Schedules by Route Name
    // Structure: { "Route A": [Sched1, Sched2], "Route B": [Sched3] }
    const grouped = {}
    schedData?.forEach(s => {
      const routeName = s.routes?.name || 'Unknown Route'
      if (!grouped[routeName]) grouped[routeName] = []
      grouped[routeName].push(s)
    })
    setGroupedSchedules(grouped)

    // 3. Get Subscriptions
    const { data: rawSubs } = await supabase
      .from('subscriptions')
      .select('id, schedule_id, status, user_id')
      .eq('status', 'active')

    if (rawSubs && rawSubs.length > 0) {
      const userIds = rawSubs.map(s => s.user_id)
      const { data: users } = await supabase.from('users').select('id, full_name, phone_number, avatar_url').in('id', userIds)
      
      const mergedSubs = rawSubs.map(sub => {
        const userDetail = users?.find(u => u.id === sub.user_id)
        return { ...sub, users: userDetail || { full_name: 'Unknown', phone_number: 'N/A' } }
      })
      setSubscriptions(mergedSubs)
    } else {
      setSubscriptions([])
    }
    
    setLoading(false)
  }

  // --- HELPER: Open Modal ---
  const openMoveModal = (sub, currentDetails) => {
    setTargetSchedule('')
    setMoveModal({
      subscriptionId: sub.id,
      userName: sub.users?.full_name || 'Unknown',
      currentDetails: currentDetails // e.g. "08:00 - Bus A"
    })
  }

  const handleConfirmMove = async () => {
    if (!targetSchedule) return alert("Please select a specific bus/driver.")
    
    const { error } = await supabase
      .from('subscriptions')
      .update({ schedule_id: targetSchedule })
      .eq('id', moveModal.subscriptionId)

    if (error) alert(error.message)
    else {
      setMoveModal(null)
      fetchData()
    }
  }

  if (loading) return <div className="p-10 text-gray-800">Loading System...</div>

  return (
    <div className="relative min-h-full">
      
      {/* --- MODAL (Select Specific Driver) --- */}
      {moveModal && (
        <div 
          className="fixed inset-0 z-[99999] flex items-center justify-center bg-black/80 backdrop-blur-sm"
          style={{ position: 'fixed', left: 0, top: 0, width: '100vw', height: '100vh' }}
        >
          <div className="bg-white p-6 rounded-xl w-96 shadow-2xl relative animate-in zoom-in-95">
            <button onClick={() => setMoveModal(null)} className="absolute top-4 right-4 text-gray-400 hover:text-red-500"><X size={20} /></button>

            <h3 className="text-xl font-bold mb-4">Reassign Passenger</h3>
            <p className="mb-6 text-sm text-gray-600">
              Move <strong>{moveModal.userName}</strong> from <br/>
              <span className="line-through text-red-400">{moveModal.currentDetails}</span>
            </p>

            <label className="text-xs font-bold text-gray-400 uppercase">Select New Shift/Driver</label>
            <div className="mt-2 max-h-60 overflow-y-auto space-y-2">
              {Object.keys(groupedSchedules).map(routeName => (
                <div key={routeName} className="mb-2">
                  <p className="text-xs font-bold text-gray-800 mb-1 bg-gray-100 p-1 rounded">{routeName}</p>
                  {groupedSchedules[routeName].map(s => (
                    <button
                      key={s.id}
                      onClick={() => setTargetSchedule(s.id)}
                      className={`w-full text-left p-3 rounded-lg border text-sm flex justify-between items-center transition ${
                        targetSchedule === s.id 
                        ? 'bg-black text-white border-black' 
                        : 'bg-white hover:bg-gray-50'
                      }`}
                    >
                      <div className="flex items-center gap-2">
                         <Clock size={14}/> {s.start_time.slice(0,5)}
                      </div>
                      <div className="flex items-center gap-2">
                         <Bus size={14}/> {s.drivers?.license_number}
                      </div>
                    </button>
                  ))}
                </div>
              ))}
            </div>

            <button 
              onClick={handleConfirmMove}
              className="w-full mt-4 bg-blue-600 text-white font-bold py-3 rounded-lg hover:bg-blue-700 disabled:opacity-50"
              disabled={!targetSchedule}
            >
              Confirm Move
            </button>
          </div>
        </div>
      )}

      {/* --- MAIN GRID --- */}
      <div className="p-6 bg-gray-100 min-h-screen">
        <h2 className="text-2xl font-bold mb-6 flex items-center gap-2">
          <Users className="text-blue-600"/> Passenger Roster
        </h2>

        {/* Iterate over Routes first */}
        <div className="space-y-8">
          {Object.keys(groupedSchedules).map(routeName => (
            <div key={routeName}>
              <h3 className="text-lg font-bold text-gray-400 uppercase tracking-widest mb-3 border-b pb-1">{routeName}</h3>
              
              {/* Grid of Drivers/Shifts for this Route */}
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
                {groupedSchedules[routeName].map(sched => {
                  const passengers = subscriptions.filter(sub => sub.schedule_id === sched.id)

                  return (
                    <div key={sched.id} className="bg-white rounded-xl shadow border border-gray-200 flex flex-col">
                      <div className="p-3 border-b bg-gray-50 flex justify-between items-center">
                        <div>
                           <div className="font-bold text-xl text-black">{sched.start_time.slice(0,5)}</div>
                           <div className="text-xs text-gray-500">Shift ID: {sched.id.slice(0,4)}</div>
                        </div>
                        <div className="text-right">
                           <div className="text-xs font-bold text-gray-400 uppercase">Driver</div>
                           <div className="font-mono text-sm font-bold bg-gray-200 px-2 py-1 rounded">{sched.drivers?.license_number}</div>
                        </div>
                      </div>

                      <div className="p-3 flex-1 space-y-2">
                        {passengers.length === 0 && <div className="text-gray-300 text-center text-sm py-4 italic">Empty Bus</div>}
                        
                        {passengers.map(sub => (
                          <div key={sub.id} className="flex items-center justify-between p-2 bg-white border rounded-lg hover:border-blue-300 group">
                            <div className="flex items-center gap-2">
                              <div className="w-8 h-8 rounded-full bg-gray-200 overflow-hidden">
                                 <img src={sub.users?.avatar_url || `https://ui-avatars.com/api/?name=${sub.users?.full_name}`} />
                              </div>
                              <div className="text-sm">
                                <p className="font-bold leading-none">{sub.users?.full_name}</p>
                              </div>
                            </div>

                            <button 
                              onClick={() => openMoveModal(sub, `${sched.start_time.slice(0,5)} • ${sched.drivers?.license_number}`)}
                              className="p-2 bg-blue-50 text-blue-600 rounded hover:bg-blue-600 hover:text-white transition"
                              title="Reassign Driver"
                            >
                              <ArrowRightLeft size={16} />
                            </button>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}