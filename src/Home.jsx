import { Link, useNavigate } from 'react-router-dom'
export function SearchForm({ values = {}, onSearch }) {
  const nav = useNavigate()
  const submit = e => {
    e.preventDefault()
    const q = new URLSearchParams(new FormData(e.target))
    onSearch ? onSearch(q) : nav('/search?' + q)
  }
  return <form onSubmit={submit} className="card grid gap-3 md:grid-cols-5 text-navy">
    <input className="input" name="from" placeholder="From" defaultValue={values.from}/>
    <input className="input" name="to" placeholder="To" defaultValue={values.to}/>
    <input className="input" name="date" type="date" aria-label="Travel date" defaultValue={values.date}/>
    <select className="input" name="passengers" aria-label="Passengers"><option value="1">1 passenger</option></select>
    <button className="btn">Find a Bike Ride</button>
  </form>
}
export default function Home() {
  return <div className="space-y-10">
    <section className="bg-navy text-white rounded-3xl p-6 md:p-10 space-y-5">
      <h1 className="text-5xl md:text-7xl max-w-2xl">Your Bike. Your Route. One More Seat.</h1>
      <p className="max-w-xl text-lg">Find people travelling your way. Share your ride, split your travel costs and make every journey easier.</p>
      <div className="border-t-4 border-dashed border-orange"/>
      <SearchForm/>
      <Link to="/publish" className="btn inline-block">Publish Your Ride</Link>
    </section>
    <section><h2 className="text-3xl mb-3">Popular routes</h2><div className="flex flex-wrap gap-3">
      {[['Namakkal','Erode'],['Coimbatore','Salem'],['Erode','Coimbatore']].map(([f,t]) => <Link key={f} className="alt" to={`/search?from=${f}&to=${t}`}>{f} to {t}</Link>)}
    </div></section>
    <section><h2 className="text-3xl mb-3">How BikeBuddy works</h2><ol className="grid gap-3 md:grid-cols-3 list-decimal list-inside">
      <li className="card">Search your route or publish your own.</li><li className="card">Send a seat request. The rider accepts or rejects it.</li><li className="card">Meet, wear your helmet and share the cost.</li>
    </ol></section>
  </div>
}
