import { Link, useNavigate } from 'react-router-dom'
import { Search } from 'lucide-react'

const Box = ({ label, children }) => <label className="block rounded-lg border border-stone-200 px-3 py-1 text-xs font-semibold text-gold">{label}{children}</label>
const field = 'block w-full bg-transparent text-sm font-semibold text-navy outline-none'

export function SearchForm({ values = {}, onSearch }) {
  const nav = useNavigate()
  const submit = e => {
    e.preventDefault()
    const q = new URLSearchParams(new FormData(e.target))
    onSearch ? onSearch(q) : nav('/search?' + q)
  }
  return <form onSubmit={submit} className="grid gap-2 rounded-2xl bg-white p-3 shadow-xl border border-stone-100 md:grid-cols-[1fr_1fr_auto_auto_auto]">
    <Box label="From"><input className={field} name="from" placeholder="City" defaultValue={values.from}/></Box>
    <Box label="To"><input className={field} name="to" placeholder="City" defaultValue={values.to}/></Box>
    <Box label="Travel date"><input className={field} name="date" type="date" defaultValue={values.date}/></Box>
    <Box label="Passengers"><select className={field} name="passengers"><option value="1">1 passenger</option></select></Box>
    <button className="grid place-items-center gap-1 rounded-xl bg-orange px-5 py-3" aria-label="Find a Bike Ride">
      <Search/><span className="md:hidden font-semibold">Find a Bike Ride</span>
    </button>
  </form>
}

export default function Home() {
  return <div className="space-y-8">
    <section className="relative flex min-h-[26rem] items-end justify-center overflow-hidden rounded-3xl bg-gradient-to-b from-black via-neutral-800 to-black p-6 pb-16 text-center text-white">
      <div className="absolute inset-x-0 bottom-0 h-1/2 bg-neutral-700 [clip-path:polygon(42%_0,58%_0,100%_100%,0_100%)]"/>
      <div className="relative space-y-2">
        <h1 className="text-3xl uppercase md:text-5xl">Your Bike. Your Route. One More Seat.</h1>
        <p className="mx-auto max-w-xl">Find people travelling your way. Share your ride, split your travel costs and make every journey easier.</p>
      </div>
    </section>
    <div className="relative -mt-20 px-2 md:px-10"><SearchForm/></div>
    <div className="text-center"><Link to="/publish" className="btn inline-block">Publish Your Ride</Link></div>
    <section><h2 className="mb-3 text-xl">Popular routes</h2><div className="flex flex-wrap gap-3">
      {[['Namakkal','Erode'],['Coimbatore','Salem'],['Erode','Coimbatore']].map(([f,t]) => <Link key={f} className="alt" to={`/search?from=${f}&to=${t}`}>{f} to {t}</Link>)}
    </div></section>
    <section><h2 className="mb-3 text-xl">How BikeBuddy works</h2><ol className="grid list-inside list-decimal gap-3 md:grid-cols-3">
      <li className="card">Search your route or publish your own.</li>
      <li className="card">Send a seat request. The rider accepts or rejects it.</li>
      <li className="card">Meet, wear your helmet and share the cost.</li>
    </ol></section>
  </div>
}