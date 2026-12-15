import { Routes, Route, Link, NavLink, Navigate } from 'react-router-dom'
import { Bike, Search as Find, PlusCircle, LayoutDashboard, LogOut } from 'lucide-react'
import Home from './Home'
import { Search, Details } from './Rides'
import { Auth, Publish, Dashboard } from './Account'
import { useStore } from './store'

const item = ({ isActive }) => 'flex items-center gap-2 rounded-lg px-2 py-2 ' + (isActive ? 'bg-white font-bold' : 'hover:bg-white/70')
const Group = ({ title, children }) => (
  <div className="border-b border-stone-300 pb-3 mb-3">
    <p className="text-xs font-extrabold uppercase text-gold px-2 mb-1">{title}</p>
    {children}
  </div>
)

export default function App() {
  const { user, signIn } = useStore()
  const guard = page => user ? page : <Navigate to="/login"/>
  return <div className="flex flex-col md:flex-row min-h-screen">
    {user ? <aside className="md:w-60 bg-stone-100 p-5 text-sm">
      <Link to="/" className="flex items-center gap-2 font-head text-xl font-extrabold mb-5"><Bike className="text-gold"/>BikeBuddy</Link>
      <div className="text-center mb-5">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-full border-2 border-gold bg-white text-xl font-extrabold">{user.name[0]}</div>
        <p className="mt-2 font-bold">Hello {user.name.split(' ')[0]}</p>
      </div>
      <Group title="Passenger"><NavLink className={item} to="/search"><Find size={16}/>Find a Ride</NavLink></Group>
      <Group title="Rider"><NavLink className={item} to="/publish"><PlusCircle size={16}/>Publish a Ride</NavLink></Group>
      <NavLink className={item} to="/dashboard"><LayoutDashboard size={16}/>Dashboard</NavLink>
      <button className="flex items-center gap-2 px-2 py-2" onClick={() => signIn(null)}><LogOut size={16}/>Sign Out</button>
    </aside> : <nav className="md:hidden" />}
    <div className="flex-1 flex flex-col">
      {!user && <nav className="bg-navy text-white flex flex-wrap items-center gap-5 px-5 py-4">
        <Link to="/" className="font-head text-xl font-extrabold flex gap-2 mr-auto"><Bike className="text-orange"/>BikeBuddy</Link>
        <Link to="/search">Find a ride</Link><Link to="/publish">Publish</Link><Link className="btn !py-1" to="/login">Log in</Link>
      </nav>}
      <main className="w-full max-w-5xl mx-auto p-5 flex-1">
        <Routes>
          <Route path="/" element={<Home/>}/><Route path="/search" element={<Search/>}/>
          <Route path="/ride/:id" element={<Details/>}/><Route path="/login" element={<Auth/>}/>
          <Route path="/publish" element={guard(<Publish/>)}/><Route path="/dashboard" element={guard(<Dashboard/>)}/>
          <Route path="*" element={<p>Page not found. <Link to="/">Go home</Link></p>}/>
        </Routes>
      </main>
      <footer className="bg-navy text-stone-300 p-6 text-sm">Wear an approved helmet and follow all traffic laws. BikeBuddy is for sharing travel costs, not a commercial bike taxi service.</footer>
    </div>
  </div>
}