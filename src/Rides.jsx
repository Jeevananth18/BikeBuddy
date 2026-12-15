import { useState } from 'react'
import { Link, useParams, useSearchParams } from 'react-router-dom'
import { useStore, useLoad, useAction, api, Status } from './store'
import { SearchForm } from './Home'
export function Search() {
  const [params, setParams] = useSearchParams()
  const [sort, setSort] = useState('price')
  const [helmet, setHelmet] = useState(false)
  const found = useLoad('/rides?' + params)
  const list = found.data.filter(r => !helmet || r.helmet)
    .sort((a, b) => sort === 'price' ? a.price - b.price : (a.date + a.time).localeCompare(b.date + b.time))
  return <div className="space-y-4">
    <SearchForm key={params.toString()} values={Object.fromEntries(params)} onSearch={setParams}/>
    <div className="flex gap-4 items-center">
      <select className="input !w-auto" value={sort} onChange={e => setSort(e.target.value)}><option value="price">Lowest price</option><option value="time">Earliest departure</option></select>
      <label><input type="checkbox" checked={helmet} onChange={e => setHelmet(e.target.checked)}/> Helmet provided</label>
    </div>
    <Status {...found}/>
    {!found.loading && !found.error && !list.length && <p className="card">No rides match. Clear the date or try another route.</p>}
    {list.map(r => <article key={r.id} className="card flex flex-wrap justify-between gap-3">
      <div><h3 className="text-2xl">{r.from} to {r.to}</h3><p>{r.date} at {r.time}, about {r.hours} h</p><p>{r.rider} (rating {r.rating}), {r.bike}</p><p>{r.helmet ? 'Helmet provided' : 'Bring your own helmet'}, {r.seats} seat</p></div>
      <div className="text-right"><p className="font-head text-3xl">₹{r.price}</p><Link className="btn inline-block" to={'/ride/' + r.id}>View and request</Link></div>
    </article>)}
  </div>
}
export function Details() {
  const { id } = useParams()
  const { user } = useStore()
  const [pickup, setPickup] = useState('')
  const [ok, setOk] = useState(false)
  const [state, run] = useAction()
  const found = useLoad('/rides/' + id)
  const r = found.data
  if (found.loading || found.error) return <Status {...found}/>
  return <div className="card space-y-3">
    <h1 className="text-4xl">{r.from} to {r.to}</h1>
    <p>{r.date} at {r.time}. Pickup: {r.pickup}. Drop: {r.drop}.</p>
    <p>Rider: {r.rider}, rating {r.rating}. Bike: {r.bike}.</p>
    <p>Total cost share: <b>₹{r.price}</b>. {r.helmet ? 'Helmet provided.' : 'Bring your own helmet.'}</p>
    {r.notes && <p>{r.notes}</p>}
    {r.rider_id === user?.id ? <p>This is your ride. Manage it in your <Link className="text-blue" to="/dashboard">dashboard</Link>.</p>
    : !user ? <Link className="btn inline-block" to="/login">Log in to request</Link>
    : <form className="space-y-3" onSubmit={e => { e.preventDefault(); run(() => api('/bookings', 'POST', { ride_id: r.id, pickup, helmet: ok }), 'Request sent. Track it in your dashboard.') }}>
        <input className="input" required placeholder="Your pickup point" value={pickup} onChange={e => setPickup(e.target.value)}/>
        <label className="block"><input type="checkbox" checked={ok} onChange={e => setOk(e.target.checked)}/> I will wear an approved helmet</label>
        <Status {...state}/>
        <button className="btn" disabled={!ok || state.loading || state.success || r.seats < 1}>Request Seat</button>
      </form>}
  </div>
}
