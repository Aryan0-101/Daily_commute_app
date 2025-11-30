import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { motion } from 'framer-motion'
import { ArrowRight, Lock } from 'lucide-react'

export default function Login({ onLogin }) {
  const [email, setEmail] = useState('')
  const [loading, setLoading] = useState(false)

  const handleDirectLogin = async (e) => {
    e.preventDefault()
    setLoading(true)

    // 1. Check if user exists
    const { data: user, error: fetchError } = await supabase
      .from('users')
      .select('id, email')
      .eq('email', email)
      .maybeSingle() // Use maybeSingle to avoid 406 if not found

    if (fetchError) {
      alert("Database Error: " + fetchError.message)
      setLoading(false)
      return
    }

    if (user) {
      // ✅ User Exists -> Log in
      setTimeout(() => {
        alert("✅ Welcome back!")
        onLogin(user.id) // Pass ID to App
      }, 500)
    } else {
      // ❌ User New -> Create Admin
      if(confirm("User not found. Create new Admin Account?")) {
        const newId = crypto.randomUUID()
        
        const { error: insertError } = await supabase.from('users').insert([{
          id: newId,
          email: email,
          role: 'agency_admin',
          full_name: 'Agency Admin', // Default name
          // phone_number is omitted, so DB must allow NULL
        }])

        if (insertError) {
          console.error(insertError)
          alert("❌ Failed to create user: " + insertError.message)
          setLoading(false)
        } else {
          alert("✅ Admin Account Created!")
          onLogin(newId) // Pass new ID to App
        }
      } else {
        setLoading(false)
      }
    }
  }

  return (
    <div className="h-screen w-screen flex bg-zinc-50 overflow-hidden font-sans">
      <div className="w-1/2 bg-black text-white p-20 flex flex-col justify-between hidden md:flex">
         <div className="z-10">
           <div className="w-12 h-12 bg-white rounded-xl mb-6"></div>
           <h1 className="text-6xl font-black tracking-tighter mb-4">TRAWELL<br/>ADMIN.</h1>
           <p className="text-zinc-500 text-xl max-w-sm">Manage routes, fleets, and schedules.</p>
         </div>
         <div className="text-zinc-800 font-mono text-xs z-10">v2.1.0 // NO-AUTH MODE</div>
      </div>

      <div className="flex-1 flex items-center justify-center p-10">
        <div className="w-full max-w-md space-y-8">
           <div>
             <h2 className="text-3xl font-bold text-black mb-2">Agency Portal</h2>
             <p className="text-zinc-500">Enter your email to access the dashboard.</p>
           </div>

           <motion.form initial={{opacity:0}} animate={{opacity:1}} onSubmit={handleDirectLogin} className="space-y-4">
             <div>
               <label className="block text-xs font-bold text-zinc-400 uppercase mb-2">Email Address</label>
               <input autoFocus required type="email" value={email} onChange={e=>setEmail(e.target.value)} 
                 className="w-full p-4 bg-white border-2 border-zinc-100 rounded-xl text-lg outline-none focus:border-black transition-colors" 
                 placeholder="admin@agency.com"
               />
             </div>
             <div>
               <label className="block text-xs font-bold text-zinc-400 uppercase mb-2">Password</label>
               <div className="relative">
                 <input disabled type="password" value="password123" 
                   className="w-full p-4 bg-zinc-50 border-2 border-zinc-100 rounded-xl text-lg text-zinc-400 cursor-not-allowed" 
                 />
                 <div className="absolute right-4 top-4 text-green-600 text-xs font-bold flex items-center gap-1">
                   <Lock size={12}/> SKIPPED
                 </div>
               </div>
             </div>
             <button disabled={loading} className="w-full bg-black text-white font-bold py-4 rounded-xl text-lg hover:bg-zinc-800 transition">
               {loading ? 'Verifying...' : 'Enter Dashboard'} 
             </button>
           </motion.form>
        </div>
      </div>
    </div>
  )
}