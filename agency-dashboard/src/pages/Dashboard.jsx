import { useState } from 'react'
import { supabase } from '../supabaseClient'
import { Map, Users, LayoutGrid, LogOut, Menu, X } from 'lucide-react'
import SimpleRouteBuilder from '../components/SimpleRouteBuilder'
import DragDispatch from '../components/DragDispatch'
import RosterManager from '../components/RosterManager'
import FleetManager from '../components/FleetManager'

export default function Dashboard({ agency }) {
  const [activeTab, setActiveTab] = useState('dispatch') 
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false)

  const handleLogout = async () => { 
    await supabase.auth.signOut(); 
    window.location.reload(); 
  }

  const NavItem = ({ id, icon: Icon, label }) => (
    <button 
      onClick={() => { setActiveTab(id); setIsMobileMenuOpen(false) }}
      className={`w-full flex items-center gap-3 px-4 py-3 rounded-xl transition-all font-medium mb-1 ${
        activeTab === id ? 'bg-white text-black shadow-lg' : 'text-zinc-400 hover:text-white hover:bg-zinc-800'
      }`}
    >
      <Icon size={20} /> {label}
    </button>
  )

  return (
    <div className="flex h-screen w-screen bg-zinc-50 font-sans text-zinc-900 overflow-hidden">
      
      {/* MOBILE HEADER */}
      <div className="md:hidden fixed top-0 left-0 right-0 h-16 bg-black text-white flex items-center justify-between px-4 z-50">
        <span className="font-bold text-lg">Trawell Admin</span>
        <button onClick={() => setIsMobileMenuOpen(!isMobileMenuOpen)}>
          {isMobileMenuOpen ? <X /> : <Menu />}
        </button>
      </div>

      {/* SIDEBAR */}
      <aside className={`
        fixed inset-y-0 left-0 z-40 w-72 bg-black text-white p-6 transform transition-transform duration-300 ease-in-out
        md:relative md:translate-x-0 md:flex md:flex-col
        ${isMobileMenuOpen ? 'translate-x-0' : '-translate-x-full'}
        mt-16 md:mt-0
      `}>
        <div className="hidden md:flex mb-10 items-center gap-3 px-2">
          <div className="w-8 h-8 bg-white rounded-lg flex items-center justify-center">
            <span className="text-black font-bold text-lg">T</span>
          </div>
          <span className="font-bold text-xl tracking-tight">Trawell Admin</span>
        </div>

        <nav className="flex-1 space-y-1">
          <div className="text-xs font-bold text-zinc-600 uppercase tracking-widest px-4 mb-2 mt-4">Operations</div>
          <NavItem id="dispatch" icon={LayoutGrid} label="Dispatcher" />
          <NavItem id="routes" icon={Map} label="Route Creator" />
          <NavItem id="roster" icon={Users} label="Active Roster" />
          
          <div className="text-xs font-bold text-zinc-600 uppercase tracking-widest px-4 mb-2 mt-8">Resources</div>
          <NavItem id="fleet" icon={LayoutGrid} label="Fleet Manager" />
        </nav>

        <div className="pt-6 border-t border-zinc-800">
           <button onClick={handleLogout} className="flex items-center gap-3 text-zinc-500 hover:text-red-500 transition px-4 w-full">
             <LogOut size={18} /> Sign Out
           </button>
        </div>
      </aside>

      {/* MAIN CONTENT */}
      <main className="flex-1 h-full overflow-y-auto bg-zinc-50 p-4 md:p-8 pt-20 md:pt-8">
        
        {/* HEADER AREA (Text Only!) */}
        <header className="flex flex-col md:flex-row md:justify-between md:items-center mb-8 gap-4">
          <div>
            <h1 className="text-3xl font-bold text-black capitalize">
              {activeTab === 'dispatch' ? 'Route Dispatcher' : activeTab === 'roster' ? 'Passenger Roster' : activeTab === 'routes' ? 'Route Creator' : 'Fleet Manager'}
            </h1>
            {/* 👇 THIS <p> WAS THE PROBLEM. IT MUST ONLY CONTAIN TEXT 👇 */}
            <p className="text-zinc-500">
              {activeTab === 'dispatch' && 'Cluster users and assign drivers.'}
              {activeTab === 'routes' && 'Define pickup/drop destinations.'}
              {activeTab === 'roster' && 'Manage active trips and move passengers.'}
              {activeTab === 'fleet' && 'Add vehicles and drivers to your system.'}
            </p>
          </div>
          <div className="self-start md:self-auto flex items-center gap-3 bg-white px-4 py-2 rounded-full border border-zinc-200 shadow-sm">
            <span className="w-2 h-2 rounded-full bg-green-500"></span>
            <span className="text-sm font-bold">{agency.name}</span>
          </div>
        </header>

        {/* COMPONENT AREA (Outside the Header) */}
        <div className="bg-white rounded-3xl shadow-sm border border-zinc-200 overflow-hidden min-h-[80vh] relative">
          {activeTab === 'dispatch' && <DragDispatch agencyId={agency.id} />}
          {activeTab === 'routes' && <SimpleRouteBuilder agencyId={agency.id} />}
          {activeTab === 'roster' && <RosterManager agencyId={agency.id} />}
          {activeTab === 'fleet' && <FleetManager agencyId={agency.id} />}
        </div>

      </main>

      {isMobileMenuOpen && <div className="fixed inset-0 bg-black/50 z-30 md:hidden" onClick={() => setIsMobileMenuOpen(false)}></div>}

    </div>
  )
}