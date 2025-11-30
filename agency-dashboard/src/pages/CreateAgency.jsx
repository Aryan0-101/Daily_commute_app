import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { motion } from 'framer-motion'
import { Building2, ArrowRight, Phone, Mail, User } from 'lucide-react'

// Receive userEmail prop 👇
export default function CreateAgency({ onCreated, userId, userEmail }) {
  const [formData, setFormData] = useState({ name: '', phone: '' })
  const [loading, setLoading] = useState(false)

  const handleCreate = async (e) => {
    e.preventDefault()
    if (!formData.name) return alert("Please enter an agency name.")
    
    setLoading(true)

    const { data, error } = await supabase
      .from('agencies')
      .insert([{
        owner_id: userId,
        name: formData.name,
        support_phone: formData.phone || 'N/A'
      }])
      .select()
      .single()

    if (error) {
      alert("Error: " + error.message)
      setLoading(false)
    } else {
      setTimeout(() => {
        alert("✅ Agency Registered!")
        onCreated(data)
      }, 500)
    }
  }

  return (
    <div className="min-h-screen bg-zinc-950 text-white flex flex-col items-center justify-center p-6 font-sans">
      
      <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-zinc-800 to-white"></div>

      <div className="w-full max-w-lg">
        <motion.div 
          initial={{ opacity: 0, y: 20 }} 
          animate={{ opacity: 1, y: 0 }} 
          className="text-center mb-10"
        >
          {/* USER CONFIRMATION PILL */}
          <div className="inline-flex items-center gap-2 bg-zinc-900 border border-zinc-800 px-4 py-2 rounded-full mb-6">
             <User size={14} className="text-zinc-400" />
             <span className="text-xs text-zinc-400">Logged in as:</span>
             <span className="text-xs font-bold text-white">{userEmail || 'Loading...'}</span>
          </div>

          <div className="w-16 h-16 bg-white text-black rounded-2xl mx-auto flex items-center justify-center mb-6 shadow-lg shadow-zinc-800">
            <Building2 size={32} strokeWidth={2.5} />
          </div>
          <h1 className="text-4xl font-black tracking-tighter mb-2">SETUP AGENCY.</h1>
          <p className="text-zinc-500 text-lg">Register your transport business to begin.</p>
        </motion.div>

        <motion.form 
          initial={{ opacity: 0 }} 
          animate={{ opacity: 1 }} 
          transition={{ delay: 0.1 }}
          onSubmit={handleCreate} 
          className="space-y-6"
        >
          <div className="space-y-2">
            <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest ml-1">Agency Name</label>
            <input 
              autoFocus required type="text" 
              className="w-full bg-zinc-900 border border-zinc-800 p-5 rounded-2xl text-xl font-bold focus:border-white outline-none transition-colors placeholder:text-zinc-700"
              placeholder="e.g. University Cabs"
              value={formData.name}
              onChange={e => setFormData({ ...formData, name: e.target.value })}
            />
          </div>

          <div className="space-y-2">
            <label className="text-xs font-bold text-zinc-500 uppercase tracking-widest ml-1">Support Phone</label>
            <div className="relative">
              <input 
                type="tel" 
                className="w-full bg-zinc-900 border border-zinc-800 p-5 pl-12 rounded-2xl text-xl font-mono focus:border-white outline-none transition-colors placeholder:text-zinc-700"
                placeholder="+91..."
                value={formData.phone}
                onChange={e => setFormData({ ...formData, phone: e.target.value })}
              />
              <Phone className="absolute left-4 top-5 text-zinc-500" size={20} />
            </div>
          </div>

          <button disabled={loading} className="w-full bg-white text-black font-black py-5 rounded-2xl text-xl hover:scale-[1.02] active:scale-95 transition-all flex items-center justify-center gap-3 group mt-4 shadow-xl shadow-zinc-900/50">
            {loading ? 'Registering...' : 'Launch Dashboard'} 
            {!loading && <ArrowRight className="group-hover:translate-x-1 transition-transform" strokeWidth={3} />}
          </button>
        </motion.form>
      </div>
    </div>
  )
}