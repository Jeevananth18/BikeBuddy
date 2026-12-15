import { Routes, Route, Link, Navigate } from 'react-router-dom'
import { Bike } from 'lucide-react'
import Home from './Home'
import { Search, Details } from './Rides'
import { Auth, Publish, Dashboard } from './Account'
import { useStore } from './store'
export default function App() {
  const { user } = useStore()
  return <>
    <nav className="bg-navy text-white flex flex-wrap items-center gap-5 px-5 py-4">
      <Link to="/" className="font-head text-2xl flex gap-2 mr-auto"><Bike className="text-orange"/>BikeBuddy</Link>
      <Link to="/search">Find a ride</Link><Link to="/publish">Publish</Link><Link to="/dashboard">Dashboard</Link>
      <Link to="/login">{user?.name || 'Log in'}</Link>
    </nav>
    <main className="max-w-5xl mx-auto p-5 min-h-screen">
      <Routes>
        <Route path="/" element={<Home/>}/><Route path="/search" element={<Search/>}/>
        <Route path="/ride/:id" element={<Details/>}/><Route path="/login" element={<Auth/>}/>
        <Route path="/publish" element={user ? <Publish/> : <Navigate to="/login"/>}/><Route path="/dashboard" element={user ? <Dashboard/> : <Navigate to="/login"/>}/>
        <Route path="*" element={<p>Page not found. <Link to="/">Go home</Link></p>}/>
      </Routes>
    </main>
    <footer className="bg-navy text-slate-300 p-6 text-sm">Wear an approved helmet and follow all traffic laws. BikeBuddy is for sharing travel costs, not a commercial bike taxi service.</footer>
  </>
}
